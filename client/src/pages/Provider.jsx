// Admin screens for managing providers
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import api, { useGet } from '../api';
import { Badge, Empty, ErrorNote, Field, Loading, Table, Tabs, formData, money, timeLabel, useAction } from '../ui';
import { DAYS } from './Providers';

export function ProviderList() {
  const { data, error, reload } = useGet('/admin/providers');
  const action = useAction();
  const notice = useLocation().state?.notice;
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const send = (request) => action.run(async () => {
    await request();
    await reload();
  });
  const setApproval = (u, next) => send(() => api.patch(`/admin/providers/${u._id}/status`, { status: next }));
  const block = (u) => window.confirm(`${u.blocked ? 'Unblock' : 'Block'} ${u.name}?`)
    && send(() => api.patch(`/admin/users/${u._id}/blocked`, { blocked: !u.blocked }));
  const remove = (u) => window.confirm(`Remove ${u.name} for good?`) && send(() => api.delete(`/admin/providers/${u._id}`));

  if (!data) return <Loading error={error} />;
  const words = q.trim().toLowerCase();
  const list = data.filter((u) => (!status || u.profile.status === status)
    && [u.name, u.city, u.phone, ...u.profile.services.map((s) => s.category?.name)].join(' ').toLowerCase().includes(words));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Providers</h1>
        <Link to="/admin/providers/new" className="btn">Add provider</Link>
      </div>
      {notice && <p role="status" className="rounded-2xl bg-brand/10 px-4 py-3">{notice}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" className="field mt-0 sm:max-w-xs" aria-label="Search providers" placeholder="Search name, city or service"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <Tabs value={status} onChange={setStatus} options={[['', 'All'], ['approved', 'Approved'], ['pending', 'Pending'], ['rejected', 'Rejected']]} />
      </div>
      <ErrorNote>{action.error}</ErrorNote>
      {!list.length ? <Empty>No providers match.</Empty> : (
        <Table head={['Provider', 'Contact', 'Services', 'Work done', 'Status', 'Actions']}>
          {list.map((u) => (
            <tr key={u._id}>
              <td><b>{u.name}</b><p className="text-muted">{u.city}, {u.profile.experience} yrs</p></td>
              <td>{u.phone}<br /><span className="break-all text-muted">{u.email}</span></td>
              <td>{u.profile.services.map((s) => `${s.category?.name} ${money(s.price)}`).join(', ') || 'None'}</td>
              <td>{u.jobsDone} {u.jobsDone === 1 ? 'job' : 'jobs'}<br />{money(u.earned)}</td>
              <td>
                <Badge status={u.blocked ? 'blocked' : u.profile.status} />
                {u.profile.status !== 'approved' && u.unmet.length > 0 && (
                  <p className="mt-1 max-w-56 text-xs text-muted">Missing: {u.unmet.join(', ')}</p>
                )}
              </td>
              <td>
                <div className="flex flex-wrap gap-1">
                  <Link to={`/admin/providers/${u._id}`} className="btn btn-plain py-1">Edit</Link>
                  {u.profile.status !== 'approved' && !u.unmet.length && (
                    <button className="btn py-1" disabled={action.busy} onClick={() => setApproval(u, 'approved')}>Approve</button>
                  )}
                  {u.profile.status !== 'rejected' && (
                    <button className="btn btn-plain py-1" disabled={action.busy} onClick={() => setApproval(u, 'rejected')}>Reject</button>
                  )}
                  <button className="btn btn-bad py-1" disabled={action.busy} onClick={() => block(u)}>{u.blocked ? 'Unblock' : 'Block'}</button>
                  <button className="btn btn-bad py-1" disabled={action.busy} onClick={() => remove(u)}>Remove</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

const BLANK = {
  profile: { bio: '', experience: '', services: [], days: [1, 2, 3, 4, 5, 6], startHour: 9, endHour: 18, available: true, idChecked: false },
};

export const NewProvider = () => <ProviderForm provider={BLANK} />;

export function EditProvider() {
  const { id } = useParams();
  const { data, error } = useGet(`/admin/providers/${id}`);
  if (!data) return <Loading error={error} />;
  return <ProviderForm key={id} provider={data} />;
}

function ProviderForm({ provider }) {
  const { data: categories, error: loadError } = useGet('/categories');
  if (!categories) return <Loading error={loadError} />;
  return <Fields provider={provider} categories={categories} />;
}

function Fields({ provider, categories }) {
  const { profile } = provider;
  const navigate = useNavigate();
  const { busy, error, run } = useAction();
  const [days, setDays] = useState(profile.days);
  const [prices, setPrices] = useState(() => Object.fromEntries(
    profile.services.filter((s) => categories.some((c) => c._id === s.category)).map((s) => [s.category, s.price]),
  ));

  const toggleService = (id, on) => setPrices((p) => {
    const next = { ...p };
    if (on) next[id] = '';
    else delete next[id];
    return next;
  });

  const save = (e) => {
    const body = {
      ...formData(e),
      days,
      services: Object.entries(prices).map(([category, price]) => ({ category, price })),
    };
    body.available = body.available === 'on';
    body.idChecked = body.idChecked === 'on';
    run(async () => {
      const url = '/admin/providers';
      const { data } = provider._id ? await api.put(`${url}/${provider._id}`, body) : await api.post(url, body);
      const notice = data.status === 'approved'
        ? `${body.name} is approved and can be booked.`
        : `${body.name} is saved as pending. Missing: ${data.unmet.join(', ')}.`;
      navigate(url, { state: { notice } });
    });
  };

  const hours = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

  return (
    <form onSubmit={save} className="mx-auto max-w-2xl space-y-4">
      <Link to="/admin/providers" className="text-sm font-semibold text-brand underline">Back to providers</Link>
      <h1>{provider._id ? `Edit ${provider.name}` : 'Add provider'}</h1>
      <p className="rounded-2xl bg-brand/10 px-4 py-3 text-sm">
        Approval is automatic once all of these are met: a 10-digit mobile number, a city, 2 or more years of experience,
        a description of 30 characters or more, services priced ₹99 to ₹50,000, 3 or more working days, 4 or more hours a day,
        and a checked ID proof.
      </p>

      <section className="panel grid gap-3 sm:grid-cols-2">
        <h2 className="sm:col-span-2">Details</h2>
        <Field label="Full name" name="name" maxLength={60} defaultValue={provider.name} required />
        <Field label="Mobile number" name="phone" type="tel" maxLength={20} defaultValue={provider.phone} required />
        <Field label="Email" name="email" type="email" defaultValue={provider.email} required />
        <Field label="City" name="city" maxLength={60} defaultValue={provider.city} required />
        <div className="sm:col-span-2">
          <Field label="Description of their work" as="textarea" name="bio" rows={3} maxLength={600} defaultValue={profile.bio} required />
        </div>
        <Field label="Years of experience" name="experience" type="number" min="0" max="60" defaultValue={profile.experience} required />
      </section>

      <fieldset className="panel space-y-2">
        <legend className="sr-only">Services and pricing</legend>
        <h2>Services and pricing</h2>
        {categories.map((c) => (
          <div key={c._id} className="flex min-h-11 items-center justify-between gap-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={c._id in prices} onChange={(e) => toggleService(c._id, e.target.checked)} />
              {c.name}
            </label>
            {c._id in prices && (
              <label className="flex items-center gap-1">
                ₹
                <input type="number" className="field mt-0 w-28" min="1" max="1000000" required aria-label={`Price for ${c.name}`}
                  value={prices[c._id]} onChange={(e) => setPrices({ ...prices, [c._id]: e.target.value })} />
              </label>
            )}
          </div>
        ))}
      </fieldset>

      <section className="panel space-y-3">
        <h2>Availability</h2>
        <div className="flex flex-wrap gap-1">
          {DAYS.map((d, i) => (
            <button key={d} type="button" aria-pressed={days.includes(i)}
              onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}
              className={`rounded-md border px-3 py-2 text-sm font-semibold ${days.includes(i) ? 'border-deep bg-deep text-white' : 'border-line'}`}>
              {d}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From" as="select" name="startHour" defaultValue={profile.startHour}>
            {hours(0, 23).map((h) => <option key={h} value={h}>{timeLabel(h)}</option>)}
          </Field>
          <Field label="To" as="select" name="endHour" defaultValue={profile.endHour}>
            {hours(1, 24).map((h) => <option key={h} value={h}>{h === 24 ? 'Midnight' : timeLabel(h)}</option>)}
          </Field>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="available" defaultChecked={profile.available} />
          Taking new bookings
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="idChecked" defaultChecked={profile.idChecked} />
          I have checked their ID proof
        </label>
      </section>

      <ErrorNote>{error}</ErrorNote>
      <button className="btn w-full sm:w-auto" disabled={busy}>Save provider</button>
    </form>
  );
}
