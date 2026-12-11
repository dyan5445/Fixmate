import { useState } from 'react';
import { Link } from 'react-router';
import api, { useGet } from '../api';
import { Swatch } from '../services';
import { Badge, Empty, ErrorNote, Field, Loading, STATUS, Table, Tabs, dateLabel, formData, money, timeLabel, useAction } from '../ui';
import { Card, Figure, Hero, Ranked, Trend } from '../dash';

const STATUS_COLOR = {
  pending: '#f5b942', accepted: '#8ea2ff', in_progress: '#5470ff',
  completed: '#3fcf8e', rejected: '#ff7d6e', cancelled: '#5b5e6b',
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function Dashboard() {
  const { data: s, error } = useGet('/admin/stats', 15000);
  const { data: recent } = useGet('/admin/bookings', 15000);
  if (!s) return <Loading error={error} />;
  const statuses = Object.keys(STATUS_COLOR).filter((k) => s.byStatus[k]);
  const todo = [
    s.pendingProviders && `${plural(s.pendingProviders, 'provider is', 'providers are')} waiting for approval`,
    s.openComplaints && `${plural(s.openComplaints, 'complaint is', 'complaints are')} open`,
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <Hero title={`${plural(s.bookings, 'job', 'jobs')} booked.`} sub={todo.length ? `${todo.join(', ')}.` : 'Nothing needs your attention.'}>
        <Link to="/admin/providers" className="btn">Manage providers</Link>
        <Link to="/admin/complaints" className="btn btn-plain">Open complaints</Link>
      </Hero>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Figure label="Customers" value={s.customers} delay={60} />
        <Figure label="Approved providers" value={s.providers} delay={120} />
        <Figure label="Waiting for approval" value={s.pendingProviders} delay={180} />
        <Figure label="Open complaints" value={s.openComplaints} delay={240} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Completed job value" className="lg:col-span-2" delay={300}
          action={<b className="font-display text-2xl tabular-nums">{money(s.completedValue)}</b>}>
          <Trend rows={s.monthly} label="Completed job value by month" />
        </Card>
        <Card title="Bookings by service" delay={360}>
          {s.byCategory.length ? <Ranked items={s.byCategory} /> : <p className="text-sm text-muted">No bookings yet.</p>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Bookings by status" delay={420}>
          {!statuses.length ? <p className="text-sm text-muted">No bookings yet.</p> : (
            <>
              <div className="grow-x flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                {statuses.map((k) => <span key={k} style={{ flexGrow: s.byStatus[k], background: STATUS_COLOR[k] }} />)}
              </div>
              <ul className="mt-5 space-y-3 text-sm">
                {statuses.map((k) => (
                  <li key={k} className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ background: STATUS_COLOR[k] }} />
                    <span className="flex-1">{STATUS[k][0]}</span>
                    <b className="tabular-nums">{s.byStatus[k]}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        <Card title="Latest bookings" className="lg:col-span-2" delay={480}
          action={<Link to="/admin/bookings" className="text-sm text-brand underline">See all</Link>}>
          {!recent?.length ? <p className="text-sm text-muted">New bookings show up here.</p> : (
            <ul className="divide-y divide-line">
              {recent.slice(0, 5).map((b) => (
                <li key={b._id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <Swatch name={b.category?.name} className="size-10" />
                  <p className="min-w-40 flex-1">
                    <Link to={`/bookings/${b._id}`} className="font-bold hover:text-brand">{b.category?.name}</Link>
                    <span className="block text-sm text-muted">{b.customer?.name} with {b.provider?.name}, {dateLabel(b.date)}</span>
                  </p>
                  <span className="tabular-nums">{money(b.price)}</span>
                  <Badge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export function Customers() {
  const { data, error, reload } = useGet('/admin/users');
  const action = useAction();
  const toggle = (u) => window.confirm(`${u.blocked ? 'Unblock' : 'Block'} ${u.name}?`) && action.run(async () => {
    await api.patch(`/admin/users/${u._id}/blocked`, { blocked: !u.blocked });
    await reload();
  });

  return (
    <div className="space-y-4">
      <h1>Customers</h1>
      <ErrorNote>{action.error}</ErrorNote>
      {!data ? <Loading error={error} /> : !data.length ? <Empty>Nobody has signed up here yet.</Empty> : (
        <Table head={['Name', 'Contact', 'City', 'Status', 'Actions']}>
          {data.map((u) => (
            <tr key={u._id}>
              <td><b>{u.name}</b></td>
              <td>{u.email}<br />{u.phone}</td>
              <td>{u.city}</td>
              <td><Badge status={u.blocked ? 'blocked' : 'approved'} /></td>
              <td>
                <button className="btn btn-bad py-1" disabled={action.busy} onClick={() => toggle(u)}>{u.blocked ? 'Unblock' : 'Block'}</button>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

export function Categories() {
  const { data, error, reload } = useGet('/admin/categories');
  const action = useAction();
  const [editing, setEditing] = useState(null);

  const save = (e) => {
    const form = e.currentTarget;
    const body = formData(e);
    action.run(async () => {
      if (editing) await api.put(`/admin/categories/${editing._id}`, { ...body, active: editing.active });
      else await api.post('/admin/categories', body);
      form.reset();
      setEditing(null);
      await reload();
    });
  };
  const toggle = (c) => action.run(async () => {
    await api.put(`/admin/categories/${c._id}`, { ...c, active: !c.active });
    await reload();
  });

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[20rem_1fr]">
      <form key={editing?._id || 'new'} onSubmit={save} className="panel h-fit space-y-3">
        <h2>{editing ? 'Edit category' : 'Add category'}</h2>
        <Field label="Name" name="name" maxLength={40} defaultValue={editing?.name} required />
        <Field label="Description" name="description" maxLength={200} defaultValue={editing?.description} />
        <ErrorNote>{action.error}</ErrorNote>
        <button className="btn" disabled={action.busy}>{editing ? 'Save changes' : 'Add category'}</button>
        {editing && <button type="button" className="btn btn-plain ml-2" onClick={() => setEditing(null)}>Cancel</button>}
      </form>
      <div className="space-y-3">
        <h1>Service categories</h1>
        {!data ? <Loading error={error} /> : (
          <Table head={['Name', 'Description', 'Visible', 'Actions']}>
            {data.map((c) => (
              <tr key={c._id}>
                <td><b>{c.name}</b></td>
                <td>{c.description}</td>
                <td>{c.active ? 'Yes' : 'Hidden'}</td>
                <td className="whitespace-nowrap">
                  <button className="btn btn-plain mr-1 py-1" onClick={() => setEditing(c)}>Edit</button>
                  <button className="btn btn-plain py-1" disabled={action.busy} onClick={() => toggle(c)}>{c.active ? 'Hide' : 'Show'}</button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

export function AllBookings() {
  const [status, setStatus] = useState('');
  const { data, error } = useGet(`/admin/bookings?status=${status}`, 15000);
  const options = [['', 'All'], ...['accepted', 'in_progress', 'completed', 'cancelled'].map((s) => [s, STATUS[s][0]])];
  return (
    <div className="space-y-4">
      <h1>Bookings</h1>
      <Tabs value={status} onChange={setStatus} options={options} />
      {!data ? <Loading error={error} /> : !data.length ? <Empty>No bookings with this status.</Empty> : (
        <Table head={['When', 'Service', 'Customer', 'Address', 'Provider', 'Price', 'Status']}>
          {data.map((b) => (
            <tr key={b._id}>
              <td><Link to={`/bookings/${b._id}`} className="text-brand underline">{dateLabel(b.date)}, {timeLabel(b.hour)}</Link></td>
              <td>{b.category?.name}</td>
              <td>{b.customer?.name}<br />{b.customer?.phone}</td>
              <td>{b.address}</td>
              <td>{b.provider?.name}</td>
              <td>{money(b.price)}</td>
              <td><Badge status={b.status} /></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function ComplaintCard({ complaint: c, onDone }) {
  const { busy, error, run } = useAction();
  const resolve = (e) => {
    const body = formData(e);
    run(async () => {
      await api.patch(`/admin/complaints/${c._id}`, body);
      await onDone();
    });
  };
  const b = c.booking;
  return (
    <article className="panel space-y-2">
      <p className="flex justify-between gap-3"><b>{c.subject}</b><Badge status={c.status} /></p>
      <p>{c.message}</p>
      <p className="text-sm text-muted">
        From {c.by?.name} ({c.by?.role}, {c.by?.email})
        {b && `. ${b.category?.name} on ${dateLabel(b.date)}: ${b.customer?.name} with ${b.provider?.name}, ${STATUS[b.status][0].toLowerCase()}`}
      </p>
      {c.status === 'resolved' ? <p className="rounded-md bg-paper p-2 text-sm"><b>Reply:</b> {c.response}</p> : (
        <form onSubmit={resolve} className="space-y-2">
          <Field label="Reply to the user" as="textarea" name="response" rows={2} maxLength={1000} required />
          <ErrorNote>{error}</ErrorNote>
          <button className="btn" disabled={busy}>Reply and resolve</button>
        </form>
      )}
    </article>
  );
}

export function Complaints() {
  const { data, error, reload } = useGet('/admin/complaints');
  if (!data) return <Loading error={error} />;
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h1>Complaints</h1>
      {!data.length && <Empty>No complaints have been filed.</Empty>}
      {data.map((c) => <ComplaintCard key={c._id} complaint={c} onDone={reload} />)}
    </div>
  );
}
