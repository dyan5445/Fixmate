import { Children, cloneElement, useState } from 'react';
import { Link } from 'react-router';

export const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const timeLabel = (h) => `${h % 12 || 12}:00 ${h < 12 || h === 24 ? 'am' : 'pm'}`;
export const dateLabel = (d) =>
  new Date(`${d}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const STATUS = {
  pending: ['Pending', 'bg-signal/25 text-ink'],
  accepted: ['Booked', 'bg-brand/10 text-brand'],
  in_progress: ['In progress', 'bg-deep text-white'],
  completed: ['Completed', 'bg-ok/10 text-ok'],
  rejected: ['Declined', 'bg-bad/10 text-bad'],
  cancelled: ['Cancelled', 'bg-line text-muted'],
  approved: ['Approved', 'bg-ok/10 text-ok'],
  open: ['Open', 'bg-signal/30 text-ink'],
  resolved: ['Resolved', 'bg-ok/10 text-ok'],
  blocked: ['Blocked', 'bg-bad/10 text-bad'],
};

export function Badge({ status }) {
  const [label, style] = STATUS[status] || [status, 'bg-line'];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold ${style}`}>{label}</span>;
}

const STEPS = ['accepted', 'in_progress', 'completed'];

// The progress track shown on every job
export function Track({ status }) {
  const at = STEPS.indexOf(status);
  if (at < 0) return <Badge status={status} />;
  const fill = status === 'completed' ? 'bg-ok' : 'bg-brand';
  return (
    <ol className="grid grid-cols-3" aria-label="Job progress">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === at ? 'step' : undefined}>
          <div className="flex items-center">
            <span className={`size-3 shrink-0 rounded-full ${i <= at ? fill : 'border-2 border-line bg-surface'} ${i === at ? 'ring-4 ring-brand/15' : ''}`} />
            {i < STEPS.length - 1 && <span className={`mx-2 h-0.5 flex-1 rounded-full ${i < at ? fill : 'bg-line'}`} />}
          </div>
          <span className={`mt-2 block text-xs ${i === at ? 'font-semibold' : 'text-muted'}`}>{STATUS[step][0]}</span>
        </li>
      ))}
    </ol>
  );
}

export function Stars({ rating, count }) {
  if (!count && count !== undefined) return <span className="text-sm text-muted">No reviews yet</span>;
  return (
    <span className="text-sm">
      <span aria-hidden="true" className="text-signal">★ </span>
      <b>{Number(rating).toFixed(1)}</b>
      <span className="sr-only"> out of 5</span>
      {count !== undefined && <span className="text-muted"> ({count} {count === 1 ? 'review' : 'reviews'})</span>}
    </span>
  );
}

export const ErrorNote = ({ children }) =>
  children ? <p role="alert" className="rounded-md bg-bad/10 px-3 py-2 text-sm font-semibold text-bad">{children}</p> : null;

export function Loading({ error }) {
  return error ? <ErrorNote>{error}</ErrorNote> : <p className="text-muted">Loading…</p>;
}

export const Empty = ({ children, to, action }) => (
  <div className="rounded-2xl border border-line bg-surface p-10 text-center text-muted">
    <p>{children}</p>
    {to && <Link to={to} className="btn mt-3">{action}</Link>}
  </div>
);

export function Field({ label, as: Tag = 'input', children, ...props }) {
  return (
    <label className="label">
      {label}
      <Tag className="field" {...props}>{children}</Tag>
    </label>
  );
}

export const Stat = ({ label, value }) => (
  <div className="panel">
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{value}</p>
  </div>
);

// On phones each row becomes a card, with the column name above each value
export const Table = ({ head, children }) => (
  <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-soft">
    <table className="stack w-full text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
      <thead>
        <tr>{head.map((h) => <th key={h} scope="col" className="font-semibold text-muted">{h}</th>)}</tr>
      </thead>
      <tbody>
        {Children.map(children, (row) => cloneElement(row, {},
          Children.map(row.props.children, (cell, i) => cell && cloneElement(cell, { 'data-label': head[i] }))))}
      </tbody>
    </table>
  </div>
);

export const Tabs = ({ options, value, onChange }) => (
  <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-ink/5 p-1" role="group">
    {options.map(([key, label]) => (
      <button
        key={key}
        type="button"
        aria-pressed={value === key}
        onClick={() => onChange(key)}
        className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${value === key ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'}`}
      >
        {label}
      </button>
    ))}
  </div>
);

// Runs an async action while tracking busy and error state
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

// Form values as a plain object
export const formData = (event) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget));
};
