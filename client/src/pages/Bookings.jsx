import { useState } from 'react';
import { Link, useParams } from 'react-router';
import api, { useGet } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, ErrorNote, Field, Loading, Stars, Tabs, Track, dateLabel, formData, money, timeLabel, today, useAction } from '../ui';
import { SlotPicker } from './Providers';
import { Swatch } from '../services';

const ACTIVE = ['pending', 'accepted', 'in_progress'];

export function Bookings() {
  const { data, error } = useGet('/bookings', 10000);
  const [tab, setTab] = useState('active');
  if (!data) return <Loading error={error} />;
  const list = data.filter((b) => ACTIVE.includes(b.status) === (tab === 'active'));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1>My bookings</h1>
      <Tabs value={tab} onChange={setTab} options={[['active', 'Active'], ['past', 'History']]} />
      <ErrorNote>{error}</ErrorNote>
      {!list.length && (tab === 'past' ? <Empty>Finished and cancelled jobs show up here.</Empty>
        : <Empty to="/providers" action="Find a provider">You have no active bookings.</Empty>)}
      {list.map((b) => (
        <Link key={b._id} to={`/bookings/${b._id}`} className="panel lift block space-y-5">
          <div className="flex items-start gap-4">
            <Swatch name={b.category?.name} />
            <div className="flex-1">
              <h2>{b.category?.name} with {b.provider?.name}</h2>
              <p className="text-muted">{dateLabel(b.date)} at {timeLabel(b.hour)}</p>
            </div>
            <b className="font-display text-xl">{money(b.price)}</b>
          </div>
          <Track status={b.status} />
        </Link>
      ))}
    </div>
  );
}

function Actions({ booking, onChange }) {
  const { user } = useAuth();
  const { busy, error, run } = useAction();
  const [rescheduling, setRescheduling] = useState(false);
  const [date, setDate] = useState(today());
  const [hour, setHour] = useState(null);
  const { status, _id } = booking;

  const patch = (path, body) => run(async () => {
    onChange((await api.patch(`/bookings/${_id}/${path}`, body)).data);
    setRescheduling(false);
  });
  const move = (next) => patch('status', { status: next });
  const cancel = <button key="x" className="btn btn-bad" disabled={busy} onClick={() => window.confirm('Cancel this booking?') && patch('cancel')}>Cancel booking</button>;

  const buttons = [];
  if (user.role === 'admin') {
    if (status === 'accepted') buttons.push(<button key="s" className="btn" disabled={busy} onClick={() => move('in_progress')}>Start job</button>, cancel);
    if (status === 'in_progress') buttons.push(<button key="c" className="btn" disabled={busy} onClick={() => move('completed')}>Mark completed</button>);
  } else if (status === 'accepted') {
    buttons.push(<button key="m" className="btn btn-plain" disabled={busy} onClick={() => setRescheduling(!rescheduling)}>Reschedule</button>, cancel);
  }
  if (!buttons.length) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">{buttons}</div>
      {rescheduling && booking.provider && (
        <div className="panel max-w-sm space-y-3">
          <SlotPicker providerId={booking.provider._id} date={date} setDate={setDate} hour={hour} setHour={setHour} />
          <button className="btn" disabled={busy || hour === null} onClick={() => patch('reschedule', { date, hour })}>Change time</button>
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

function Chat({ booking, onChange }) {
  const { user } = useAuth();
  const { busy, error, run } = useAction();
  const other = user.role === 'admin' ? booking.customer?.name : 'FixMate';
  // Bookings made before providers stopped logging in can hold their messages
  const nameOf = (sender) => (sender === booking.provider?._id ? booking.provider.name : other);
  const send = (e) => {
    const form = e.currentTarget;
    const body = formData(e);
    run(async () => {
      onChange((await api.post(`/bookings/${booking._id}/messages`, body)).data);
      form.reset();
    });
  };
  return (
    <section className="panel space-y-3">
      <h2>Messages with {other}</h2>
      <ul className="max-h-72 space-y-2 overflow-y-auto" aria-live="polite">
        {!booking.messages.length && <li className="text-sm text-muted">No messages yet. Ask about timing, parts or directions.</li>}
        {booking.messages.map((m) => {
          const me = m.sender === user.id;
          return (
            <li key={m._id} className={`w-fit max-w-[85%] rounded-2xl px-4 py-2 ${me ? 'ml-auto bg-deep text-white' : 'bg-paper'}`}>
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              <p className="text-xs opacity-70">{me ? 'You' : nameOf(m.sender)}, {new Date(m.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            </li>
          );
        })}
      </ul>
      <form onSubmit={send} className="flex gap-2">
        <input name="text" className="field mt-0" aria-label="Message" placeholder="Write a message" maxLength={1000} required />
        <button className="btn" disabled={busy}>Send</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}

function Review({ booking, onChange }) {
  const { user } = useAuth();
  const { busy, error, run } = useAction();
  if (booking.review?.rating) {
    return (
      <section className="panel">
        <h2>{user.role === 'customer' ? 'Your review' : 'Customer review'}</h2>
        <Stars rating={booking.review.rating} />
        <p>{booking.review.comment}</p>
      </section>
    );
  }
  if (user.role !== 'customer' || booking.status !== 'completed') return null;
  const submit = (e) => {
    const body = formData(e);
    run(async () => onChange((await api.post(`/bookings/${booking._id}/review`, body)).data));
  };
  return (
    <form onSubmit={submit} className="panel space-y-3">
      <h2>Rate this job</h2>
      <Field label="Rating" as="select" name="rating" required defaultValue="">
        <option value="" disabled>Choose a rating</option>
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n} of 5)</option>)}
      </Field>
      <Field label="Review (optional)" as="textarea" name="comment" rows={3} maxLength={500} />
      <ErrorNote>{error}</ErrorNote>
      <button className="btn" disabled={busy}>Post review</button>
    </form>
  );
}

function Complaint({ bookingId }) {
  const { data, reload } = useGet(`/bookings/${bookingId}/complaints`);
  const { busy, error, run } = useAction();
  const submit = (e) => {
    const form = e.currentTarget;
    const body = formData(e);
    run(async () => {
      await api.post(`/bookings/${bookingId}/complaints`, body);
      form.reset();
      await reload();
    });
  };
  return (
    <section className="space-y-2">
      {data?.map((c) => (
        <div key={c._id} className="panel">
          <p className="flex justify-between gap-2"><b>Complaint: {c.subject}</b><Badge status={c.status} /></p>
          <p className="text-sm">{c.message}</p>
          {c.response && <p className="mt-2 rounded-md bg-paper p-2 text-sm"><b>FixMate:</b> {c.response}</p>}
        </div>
      ))}
      <details className="panel">
        <summary className="cursor-pointer font-semibold">Report a problem with this booking</summary>
        <form onSubmit={submit} className="mt-3 space-y-3">
          <Field label="Subject" name="subject" maxLength={100} required />
          <Field label="What happened?" as="textarea" name="message" rows={3} maxLength={1000} required />
          <ErrorNote>{error}</ErrorNote>
          <button className="btn" disabled={busy}>Send complaint</button>
        </form>
      </details>
    </section>
  );
}

export function BookingPage() {
  const { id } = useParams();
  const { user } = useAuth();
  // shortcut: polling for status and chat, switch to WebSockets if instant delivery matters
  const { data: b, error, setData } = useGet(`/bookings/${id}`, 5000);
  if (!b) return <Loading error={error} />;
  const isAdmin = user.role === 'admin';
  const person = (p) => [p?.name, p?.phone].filter(Boolean).join(', ');

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to={isAdmin ? '/admin/bookings' : '/bookings'} className="text-sm font-semibold text-brand underline">Back to all bookings</Link>
      <div className="panel overflow-hidden p-0 sm:p-0">
        <div className="p-6">
          <div className="flex items-center gap-4">
            <Swatch name={b.category?.name} className="size-14" />
            <h1 className="flex-1">{b.category?.name}</h1>
            <b className="text-xl">{money(b.price)}</b>
          </div>
          <p>{dateLabel(b.date)} at {timeLabel(b.hour)}</p>
          <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[6rem_1fr]">
            {isAdmin && <><dt className="text-muted">Customer</dt><dd>{person(b.customer)}</dd></>}
            <dt className="text-muted">Provider</dt><dd>{person(b.provider)}</dd>
            <dt className="text-muted">Address</dt><dd>{b.address}</dd>
            {b.notes && <><dt className="text-muted">Notes</dt><dd>{b.notes}</dd></>}
          </dl>
        </div>
        <div className="border-t border-line bg-paper/60 p-6"><Track status={b.status} /></div>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <Actions booking={b} onChange={setData} />
      <Review booking={b} onChange={setData} />
      <Chat booking={b} onChange={setData} />
      {!isAdmin && <Complaint bookingId={b._id} />}
    </div>
  );
}
