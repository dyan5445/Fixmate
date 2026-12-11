import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import api, { useGet } from '../api';
import { useAuth } from '../auth';
import { Swatch } from '../services';
import { Empty, ErrorNote, Field, Loading, Stars, dateLabel, formData, money, timeLabel, today, useAction } from '../ui';

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Only cities that have someone to book
export function CityField(props) {
  const { data: cities } = useGet('/cities');
  // Wait for the list, so a preselected city is not lost
  return (
    <Field key={cities ? 'ready' : 'loading'} label="City" as="select" {...props}>
      <option value="">Any city</option>
      {cities?.map((c) => <option key={c} value={c}>{c}</option>)}
    </Field>
  );
}

export function Providers() {
  const [params, setParams] = useSearchParams();
  const { data: categories } = useGet('/categories');
  const { data: providers, error } = useGet(`/providers?${params}`);

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const bind = (key) => ({ value: params.get(key) || '', onChange: (e) => set(key, e.target.value) });

  return (
    <div className="space-y-6">
      <h1>Find a provider</h1>
      <div className="panel grid grid-cols-2 items-end gap-3 p-4 sm:p-4 lg:grid-cols-3">
        <Field label="Search" type="search" placeholder="Name or work" {...bind('q')} />
        <Field label="Service" as="select" {...bind('category')}>
          <option value="">Any service</option>
          {categories?.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </Field>
        <CityField {...bind('city')} />
        <Field label="Highest starting price (₹)" type="number" min="0" {...bind('maxPrice')} />
        <Field label="Rating" as="select" {...bind('minRating')}>
          <option value="">Any rating</option>
          <option value="4">4 and above</option>
          <option value="3">3 and above</option>
        </Field>
        <Field label="Sort by" as="select" {...bind('sort')}>
          <option value="">Rating</option>
          <option value="price">Lowest price</option>
          <option value="experience">Most experience</option>
        </Field>
      </div>

      {!providers ? <Loading error={error} /> : !providers.length ? (
        <Empty>No providers match these filters. Try another city or remove a filter.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => (
            <li key={p.id}>
              <Link to={`/providers/${p.id}`} className="panel lift flex h-full flex-col overflow-hidden p-0 sm:p-0">
                <div className="hero h-20 border-b border-line" />
                <div className="flex flex-1 flex-col px-5 pb-5">
                  <Avatar name={p.name} className="-mt-8 size-16 text-xl" />
                  <h2 className="mt-3">{p.name}</h2>
                  <Stars rating={p.rating} count={p.reviews} />
                  <p className="text-sm text-muted">{p.city}, {p.experience} years of experience</p>
                  <p className="mt-3 line-clamp-2">{p.bio}</p>
                  <Chips services={p.services} />
                  <p className="mt-auto border-t border-line pt-3 text-sm text-muted">
                    From <b className="font-display text-xl text-ink">{money(p.fromPrice)}</b>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const Avatar = ({ name, className }) => (
  <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full border-4 border-surface bg-deep font-display font-semibold text-white ${className}`}>
    {name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
  </span>
);

const Chips = ({ services }) => (
  <ul className="my-4 flex flex-wrap gap-1.5">
    {services.map((s) => (
      <li key={s.categoryId} className="rounded-full border border-line bg-ink/5 px-2.5 py-0.5 text-sm">{s.name}</li>
    ))}
  </ul>
);

export function SlotPicker({ providerId, date, setDate, hour, setHour }) {
  const { data: hours, error } = useGet(`/providers/${providerId}/slots?date=${date}`);
  const max = new Date(Date.now() + 59 * 86400000).toISOString().slice(0, 10);
  return (
    <div className="space-y-2">
      <Field label="Date" type="date" min={today()} max={max} value={date} required
        onChange={(e) => { setDate(e.target.value || today()); setHour(null); }} />
      <fieldset>
        <legend className="label">Time</legend>
        {!hours ? <Loading error={error} /> : !hours.length ? (
          <p className="text-sm text-muted">No free times on this date. Pick another day.</p>
        ) : (
          <div className="mt-1 grid grid-cols-3 gap-1">
            {hours.map((h) => (
              <button key={h} type="button" aria-pressed={hour === h} onClick={() => setHour(h)}
                className={`rounded-lg border px-1 py-2 text-sm transition-colors ${hour === h ? 'border-deep bg-deep font-semibold text-white' : 'border-line bg-surface hover:border-ink/30'}`}>
                {timeLabel(h)}
              </button>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}

function BookingForm({ provider }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [date, setDate] = useState(today());
  const [hour, setHour] = useState(null);
  const { busy, error, run } = useAction();

  if (!provider.available) return <p className="panel">This provider is not taking new bookings right now.</p>;
  if (!user) {
    return (
      <div className="panel">
        <p className="mb-3">Log in to book {provider.name}.</p>
        <Link to="/login" state={{ from: `/providers/${provider.id}` }} className="btn">Log in to book</Link>
      </div>
    );
  }
  if (user.role !== 'customer') return <p className="panel text-muted">Only customer accounts can book.</p>;

  const book = (e) => {
    const body = formData(e);
    run(async () => {
      const { data } = await api.post('/bookings', { ...body, providerId: provider.id, date, hour })
        .catch((err) => { setHour(null); throw err; });
      navigate(`/bookings/${data._id}`);
    });
  };

  return (
    <form onSubmit={book} className="panel space-y-3">
      <h2>Book {provider.name.split(' ')[0]}</h2>
      <Field label="Service" as="select" name="categoryId" required>
        {provider.services.map((s) => <option key={s.categoryId} value={s.categoryId}>{s.name}, {money(s.price)}</option>)}
      </Field>
      <SlotPicker key={error} providerId={provider.id} date={date} setDate={setDate} hour={hour} setHour={setHour} />
      <Field label="Address" as="textarea" name="address" rows={2} maxLength={300} defaultValue={user.address} required />
      <Field label="What needs doing? (optional)" as="textarea" name="notes" rows={2} maxLength={500} />
      <ErrorNote>{error}</ErrorNote>
      <button className="btn w-full" disabled={busy || hour === null}>Book now</button>
      <p className="text-xs text-muted">Pay the provider directly after the job.</p>
    </form>
  );
}

export function ProviderPage() {
  const { id } = useParams();
  const { data: p, error } = useGet(`/providers/${id}`);
  if (!p) return <Loading error={error} />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <div className="panel overflow-hidden p-0 sm:p-0">
          <div className="hero h-28 border-b border-line" />
          <div className="px-6 pb-6">
            <Avatar name={p.name} className="-mt-10 size-20 text-2xl" />
            <h1 className="mt-3">{p.name}</h1>
            <Stars rating={p.rating} count={p.reviews} />
            <p className="text-muted">{p.city}, {p.experience} years of experience</p>
            <p className="mt-3 max-w-prose">{p.bio}</p>
          </div>
        </div>
        <section className="panel">
          <h2 className="mb-2">Services and prices</h2>
          <ul className="divide-y divide-line">
            {p.services.map((s) => <li key={s.categoryId} className="flex items-center gap-3 py-3"><Swatch name={s.name} className="size-10" /><span className="flex-1">{s.name}</span><b>{money(s.price)}</b></li>)}
          </ul>
          <p className="mt-3 text-sm text-muted">
            Works {p.days.map((d) => DAYS[d]).join(', ')}, {timeLabel(p.startHour)} to {timeLabel(p.endHour)}
          </p>
        </section>
        <section>
          <h2 className="mb-2">Reviews</h2>
          {!p.recentReviews.length ? <p className="text-muted">No reviews yet.</p> : (
            <ul className="space-y-2">
              {p.recentReviews.map((r) => (
                <li key={r.id} className="panel">
                  <Stars rating={r.rating} />
                  {r.comment && <p>{r.comment}</p>}
                  <p className="text-sm text-muted">{r.by}, {r.service}, {dateLabel(r.at.slice(0, 10))}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div><div className="lg:sticky lg:top-6"><BookingForm provider={p} /></div></div>
    </div>
  );
}
