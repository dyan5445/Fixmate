import { Link, useNavigate } from 'react-router';
import { Search } from 'lucide-react';
import { useGet } from '../api';
import { useAuth } from '../auth';
import { CityField } from './Providers';
import House from '../House';
import { Swatch } from '../services';
import { Field, formData, Loading } from '../ui';

const STEPS = [
  ['Pick a provider', 'Compare prices and reviews. FixMate approves every provider before listing them'],
  ['Book a free hour', 'Your booking is confirmed at once, with no waiting for approval'],
  ['Follow the job', 'Watch the status, message FixMate about details and rate the work when it is done'],
];

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: categories, error } = useGet('/categories');

  const search = (e) => {
    const { category, city } = formData(e);
    navigate(`/providers?${new URLSearchParams({ category, city })}`);
  };

  return (
    <div className="space-y-20">
      <section className="hero rise grid items-center gap-10 rounded-3xl border border-line px-5 py-8 sm:px-10 sm:py-12 lg:grid-cols-[5fr_6fr]">
        <div>
          <h1 className="text-[2.5rem] leading-[1.05] sm:text-6xl">
            What needs <span className="block text-muted">fixing at home?</span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted">
            Tap a room, or search your city. Book a local provider for a time that suits you
          </p>
          <form onSubmit={search} className="panel mt-8 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-4">
            <Field label="Service" as="select" name="category">
              <option value="">Any service</option>
              {categories?.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Field>
            <CityField name="city" defaultValue={user?.city} />
            <button className="btn h-11"><Search size={16} aria-hidden="true" />Search</button>
          </form>
        </div>
        <House categories={categories || []} className="w-full" />
      </section>

      <section>
        <h2 className="mb-5 text-2xl">Browse services</h2>
        {!categories ? <Loading error={error} /> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <li key={c._id}>
                <Link to={`/providers?category=${c._id}`} className="panel lift flex h-full items-center gap-4 p-4 sm:p-4">
                  <Swatch name={c.name} className="size-14" />
                  <span>
                    <h3 className="text-lg">{c.name}</h3>
                    <span className="block text-sm text-muted">{c.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-5 text-2xl">How a booking works</h2>
        <ol className="grid gap-8 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t-2 border-brand pt-4">
              <h3 className="text-lg">{i + 1}. {title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

    </div>
  );
}
