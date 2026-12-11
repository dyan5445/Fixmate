// Building blocks for the dashboards
import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from './ui';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function CountUp({ value, format = (n) => n.toLocaleString('en-IN') }) {
  const [shown, setShown] = useState(() => (calm() ? value : 0));
  useEffect(() => {
    if (calm()) {
      setShown(value);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 900);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <><span aria-hidden="true">{format(shown)}</span><span className="sr-only">{format(value)}</span></>;
}

export const Hero = ({ title, sub, children }) => (
  <section className="hero rise rounded-3xl border border-line px-6 py-10 sm:px-10 sm:py-14">
    <h1 className="max-w-3xl text-4xl leading-[1.05] sm:text-5xl">
      {title} <span className="block text-muted">{sub}</span>
    </h1>
    {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
  </section>
);

export const Card = ({ title, action, className = '', delay = 0, children }) => (
  <section className={`panel rise ${className}`} style={{ animationDelay: `${delay}ms` }}>
    {title && (
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const Figure = ({ label, value, format, delay }) => (
  <Card delay={delay}>
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-2 font-display text-4xl font-semibold tabular-nums"><CountUp value={value} format={format} /></p>
  </Card>
);

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Six months with empty ones shown as zero. Ends later than today if a job was completed ahead of its date.
export function lastSixMonths(rows, now = new Date()) {
  const byMonth = Object.fromEntries(rows.map((r) => [r.month, r.value]));
  const [year, month] = [monthKey(now), ...Object.keys(byMonth)].sort().at(-1).split('-').map(Number);
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(year, month - 6 + i, 1);
    const key = monthKey(d);
    return { month: d.toLocaleDateString('en-IN', { month: 'short' }), value: byMonth[key] || 0 };
  });
}

export function Trend({ rows, label }) {
  const data = lastSixMonths(rows);
  const tick = { fill: 'var(--color-muted)', fontSize: 12 };
  return (
    <div className="h-64" role="img" aria-label={`${label}: ${data.map((d) => `${d.month} ${money(d.value)}`).join(', ')}`}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5470ff" stopOpacity="0.45" />
              <stop offset="1" stopColor="#5470ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="month" tick={tick} axisLine={false} tickLine={false} />
          <YAxis width={64} tick={tick} axisLine={false} tickLine={false} tickFormatter={money} allowDecimals={false} />
          <Tooltip formatter={(v) => [money(v), 'Amount']} cursor={{ stroke: 'var(--color-muted)' }}
            contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-line)', borderRadius: 12 }} />
          <Area type="monotone" dataKey="value" stroke="#7d93ff" strokeWidth={2.5} fill="url(#trend)" dot={{ r: 3, fill: '#7d93ff' }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Ranked list with thin bars
export function Ranked({ items }) {
  const top = Math.max(...items.map((i) => i.total), 1);
  return (
    <ul className="space-y-4">
      {items.map((i) => (
        <li key={i.name}>
          <p className="flex justify-between text-sm"><span>{i.name}</span><b className="tabular-nums">{i.total}</b></p>
          <div className="mt-1.5 h-1.5 rounded-full bg-ink/10">
            <div className="grow-x h-full rounded-full bg-brand" style={{ width: `${(i.total / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
