import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router';
import '@fontsource-variable/gabarito';
import '@fontsource-variable/instrument-sans';
import './index.css';
import { AuthProvider, useAuth, homeFor } from './auth';
import Home from './pages/Home';
import { Login, Register, Account } from './pages/Auth';
import { Providers, ProviderPage } from './pages/Providers';
import { Bookings, BookingPage } from './pages/Bookings';
import { ProviderList, NewProvider, EditProvider } from './pages/Provider';
import { Dashboard, Customers, Categories, AllBookings, Complaints } from './pages/Admin';

// F and M sharing one line in brushed steel, with a blue light in the M
const Mark = () => (
  <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
    <defs><linearGradient id="mark-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#262a3a"/><stop offset="1" stopColor="#08090d"/></linearGradient><linearGradient id="mark-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".3" stopColor="#a9b0c8"/><stop offset=".5" stopColor="#f2f4fb"/><stop offset=".75" stopColor="#6f7692"/><stop offset="1" stopColor="#d5d9e8"/></linearGradient></defs><rect x=".5" y=".5" width="31" height="31" rx="8.5" fill="url(#mark-tile)" stroke="#858ca8"/><path d="M7 24V8h6M7 15.5h4.5M15 24V9.5l5 7.5 5-7.5V24" fill="none" stroke="url(#mark-steel)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="20" cy="21" r="1.6" fill="#5470ff"/>
  </svg>
);

const LINKS = {
  guest: [['/providers', 'Find a provider']],
  customer: [['/providers', 'Find a provider'], ['/bookings', 'My bookings']],
  admin: [['/admin', 'Dashboard'], ['/admin/providers', 'Providers'], ['/admin/users', 'Customers'], ['/admin/categories', 'Categories'],
    ['/admin/bookings', 'Bookings'], ['/admin/complaints', 'Complaints']],
};

function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const link = ({ isActive }) =>
    `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-ink/5 text-ink' : 'text-muted hover:text-ink'}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-2 px-4 py-3">
          <Link to="/" className="mr-6 flex items-center gap-2 font-display text-xl font-semibold">
            <Mark />
            FixMate
          </Link>
          <div className="order-last flex w-full flex-wrap gap-1 md:order-none md:w-auto">
            {LINKS[user?.role || 'guest'].map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/admin'} className={link}>{label}</NavLink>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            {user ? (
              <>
                <NavLink to="/account" className={link}>{user.name.split(' ')[0]}</NavLink>
                <button type="button" className="btn btn-plain px-3 py-1.5 text-sm"
                  onClick={() => { navigate('/'); logout(); }}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={link}>Log in</NavLink>
                <Link to="/register" className="btn px-4 py-1.5 text-sm">Sign up</Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-12"><Outlet /></main>
      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted">FixMate, local services booked in one place</p>
      </footer>
    </div>
  );
}

// Pages for signed-in users with one of the given roles
function Only({ roles }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="providers" element={<Providers />} />
            <Route path="providers/:id" element={<ProviderPage />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route element={<Only />}>
              <Route path="account" element={<Account />} />
            </Route>
            <Route element={<Only roles={['customer']} />}>
              <Route path="bookings" element={<Bookings />} />
            </Route>
            <Route element={<Only roles={['customer', 'admin']} />}>
              <Route path="bookings/:id" element={<BookingPage />} />
            </Route>
            <Route element={<Only roles={['admin']} />}>
              <Route path="admin" element={<Dashboard />} />
              <Route path="admin/providers" element={<ProviderList />} />
              <Route path="admin/providers/new" element={<NewProvider />} />
              <Route path="admin/providers/:id" element={<EditProvider />} />
              <Route path="admin/users" element={<Customers />} />
              <Route path="admin/categories" element={<Categories />} />
              <Route path="admin/bookings" element={<AllBookings />} />
              <Route path="admin/complaints" element={<Complaints />} />
            </Route>
            <Route path="*" element={<p>Page not found. <Link to="/" className="underline">Go home</Link></p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
