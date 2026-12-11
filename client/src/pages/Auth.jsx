import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import api from '../api';
import { useAuth, homeFor } from '../auth';
import House from '../House';
import { ErrorNote, Field, formData, useAction } from '../ui';

function useSubmit(path) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const action = useAction();
  const submit = (e) => {
    const body = formData(e);
    action.run(async () => {
      const user = await signIn(path, body);
      navigate(from || homeFor(user), { replace: true });
    });
  };
  return { ...action, submit };
}

const Split = ({ children }) => (
  <div className="rise grid items-center gap-12 lg:grid-cols-2">
    <House className="hidden w-full lg:block" />
    {children}
  </div>
);

export function Login() {
  const { submit, busy, error } = useSubmit('login');
  return (
    <Split><form onSubmit={submit} className="panel mx-auto w-full max-w-sm space-y-4">
      <h1>Log in</h1>
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <ErrorNote>{error}</ErrorNote>
      <button className="btn w-full" disabled={busy}>Log in</button>
      <p className="text-sm">New here? <Link to="/register" className="font-semibold text-brand underline">Create an account</Link></p>
    </form></Split>
  );
}

export function Register() {
  const { submit, busy, error } = useSubmit('register');
  return (
    <Split><form onSubmit={submit} className="panel mx-auto w-full max-w-md space-y-4">
      <h1>Create account</h1>
      <Field label="Full name" name="name" autoComplete="name" maxLength={60} required />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password (8 characters or more)" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" maxLength={20} required />
        <Field label="City" name="city" maxLength={60} required />
      </div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn w-full" disabled={busy}>Create account</button>
    </form></Split>
  );
}

export function Account() {
  const { user, setUser } = useAuth();
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const save = (e) => {
    const body = formData(e);
    setSaved(false);
    run(async () => {
      setUser((await api.patch('/auth/me', body)).data);
      setSaved(true);
    });
  };
  return (
    <form onSubmit={save} className="panel mx-auto max-w-md space-y-4">
      <h1>Your details</h1>
      <p className="text-muted">{user.email}</p>
      <Field label="Full name" name="name" defaultValue={user.name} maxLength={60} required />
      <Field label="Phone" name="phone" defaultValue={user.phone} maxLength={20} required />
      <Field label="City" name="city" defaultValue={user.city} maxLength={60} required />
      <Field label="Address" name="address" as="textarea" rows={3} defaultValue={user.address} maxLength={300} />
      <ErrorNote>{error}</ErrorNote>
      <button className="btn" disabled={busy}>Save changes</button>
      {saved && <p role="status" className="text-sm font-semibold text-ok">Changes saved</p>}
    </form>
  );
}
