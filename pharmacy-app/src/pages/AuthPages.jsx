import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BarChart3, Boxes, ClipboardCheck, Clock3, LogOut, RefreshCw, ShieldX, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage, fieldErrors } from '../api/client.js';
import { Alert, Button, Field } from '../components/ui/index.jsx';
import { Logo } from '../components/layout/Logo.jsx';
import { PincodeInput } from '../components/PincodeInput.jsx';

function AuthShell({ title, subtitle, children, footer, wide }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,0.8fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className={`mx-auto flex w-full flex-1 flex-col justify-center py-10 ${wide ? 'max-w-2xl' : 'max-w-sm'}`}>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-ink-500">{footer}</p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-ink-900 lg:block">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-brand-700/40" />
        <div className="relative flex h-full flex-col justify-center px-14 text-white">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-300">For pharmacies</p>
          <h2 className="mt-3 max-w-md text-3xl font-extrabold leading-tight">Grow your pharmacy with doorstep delivery.</h2>
          <ul className="mt-10 space-y-5 text-ink-100">
            {[
              [ClipboardCheck, 'Receive orders from customers near you'],
              [Boxes, 'Manage stock and availability in one place'],
              [Store, 'MediRush riders pick up and deliver'],
              [BarChart3, 'Track sales and margins daily'],
            ].map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-brand-300">
                  <Icon className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, isAuthenticated, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (isAuthenticated) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Pharmacy partner login"
      subtitle="Manage incoming orders, preparation and inventory."
      footer={<>New pharmacy? <Link to="/register" className="font-semibold text-brand-700">Register your store</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {sessionExpired && <Alert tone="warning">Your session expired. Please log in again.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" loading={busy} block size="lg">Log in</Button>
      </form>
    </AuthShell>
  );
}

const digits = (v) => v.replace(/\D/g, '');

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [owner, setOwner] = useState({ name: '', email: '', phone: '', password: '' });
  const [store, setStore] = useState({ name: '', licenseNumber: '', gstin: '', phone: '' });
  const [address, setAddress] = useState({ line1: '', line2: '', landmark: '', city: 'Indore', state: 'Madhya Pradesh', pincode: '' });
  const [pincodes, setPincodes] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (isAuthenticated) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError('');
    const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));
    try {
      await register({
        ...owner,
        pharmacy: { ...clean(store), address: clean(address), ...(pincodes.length ? { servicePincodes: pincodes } : {}) },
      });
      navigate('/', { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      if (!Object.keys(fe).length) setError(errorMessage(err));
      else setError('Please correct the highlighted fields.');
    } finally {
      setBusy(false);
    }
  };

  const e = (k) => errors[k];
  return (
    <AuthShell
      wide
      title="Register your pharmacy"
      subtitle="Your store will be reviewed by MediRush before you can start receiving orders."
      footer={<>Already registered? <Link to="/login" className="font-semibold text-brand-700">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-8" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <fieldset className="space-y-4">
          <legend className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-500">Owner account</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner name" name="name" value={owner.name} onChange={(ev) => setOwner({ ...owner, name: ev.target.value })} error={e('name')} />
            <Field label="Mobile number" name="phone" inputMode="numeric" maxLength={10} value={owner.phone} onChange={(ev) => setOwner({ ...owner, phone: digits(ev.target.value) })} error={e('phone')} />
            <Field label="Email" name="email" type="email" value={owner.email} onChange={(ev) => setOwner({ ...owner, email: ev.target.value })} error={e('email')} />
            <Field label="Password" name="password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" value={owner.password} onChange={(ev) => setOwner({ ...owner, password: ev.target.value })} error={e('password')} />
          </div>
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-500">Pharmacy details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Pharmacy name" name="pharmacy.name" value={store.name} onChange={(ev) => setStore({ ...store, name: ev.target.value })} error={e('pharmacy.name')} />
            <Field label="Drug licence number" name="pharmacy.licenseNumber" value={store.licenseNumber} onChange={(ev) => setStore({ ...store, licenseNumber: ev.target.value })} error={e('pharmacy.licenseNumber')} />
            <Field label="Store phone" name="pharmacy.phone" inputMode="numeric" maxLength={10} value={store.phone} onChange={(ev) => setStore({ ...store, phone: digits(ev.target.value) })} error={e('pharmacy.phone')} />
            <Field label="GSTIN (optional)" name="pharmacy.gstin" maxLength={15} value={store.gstin} onChange={(ev) => setStore({ ...store, gstin: ev.target.value.toUpperCase() })} error={e('pharmacy.gstin')} />
          </div>
          <Field label="Shop no., building, street" name="pharmacy.address.line1" value={address.line1} onChange={(ev) => setAddress({ ...address, line1: ev.target.value })} error={e('pharmacy.address.line1')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Area (optional)" name="pharmacy.address.line2" value={address.line2} onChange={(ev) => setAddress({ ...address, line2: ev.target.value })} />
            <Field label="Landmark (optional)" name="pharmacy.address.landmark" value={address.landmark} onChange={(ev) => setAddress({ ...address, landmark: ev.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Pincode" name="pharmacy.address.pincode" inputMode="numeric" maxLength={6} value={address.pincode} onChange={(ev) => setAddress({ ...address, pincode: digits(ev.target.value) })} error={e('pharmacy.address.pincode')} />
            <Field label="City" name="pharmacy.address.city" value={address.city} onChange={(ev) => setAddress({ ...address, city: ev.target.value })} error={e('pharmacy.address.city')} />
            <Field label="State" name="pharmacy.address.state" value={address.state} onChange={(ev) => setAddress({ ...address, state: ev.target.value })} error={e('pharmacy.address.state')} />
          </div>
          <PincodeInput value={pincodes} onChange={setPincodes} error={e('pharmacy.servicePincodes')} hint="Areas you deliver to. Defaults to your shop’s pincode if left empty. Press Enter to add." />
        </fieldset>
        <Button type="submit" loading={busy} size="lg" block>Submit for approval</Button>
      </form>
    </AuthShell>
  );
}

/** Shown instead of the dashboard until an admin approves the pharmacy. */
export function ApprovalGate() {
  const { pharmacy, refreshPharmacy, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const status = pharmacy?.accountStatus;
  const copy = {
    PENDING: { icon: Clock3, tone: 'bg-amber-50 text-amber-600', title: 'Awaiting approval', text: 'Thanks for registering! The MediRush team is verifying your licence and details. You’ll be able to go online once approved.' },
    REJECTED: { icon: ShieldX, tone: 'bg-red-50 text-red-600', title: 'Registration not approved', text: 'Your registration could not be approved.' },
    SUSPENDED: { icon: ShieldX, tone: 'bg-red-50 text-red-600', title: 'Account suspended', text: 'Your pharmacy has been suspended and cannot receive orders.' },
  }[status] ?? { icon: Clock3, tone: 'bg-ink-100 text-ink-500', title: 'Checking status…', text: '' };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink-50 px-6">
      <div className="card w-full max-w-md p-8 text-center">
        <div className="flex justify-center"><Logo /></div>
        <span className={`mx-auto mt-8 flex size-16 items-center justify-center rounded-2xl ${copy.tone}`}>
          <copy.icon className="size-8" />
        </span>
        <h1 className="mt-4 text-xl font-bold">{copy.title}</h1>
        <p className="mt-2 text-sm text-ink-500">{copy.text}</p>
        {pharmacy?.statusReason && <Alert tone="neutral" className="mt-4 text-left">Reason: {pharmacy.statusReason}</Alert>}
        <div className="mt-6 rounded-xl bg-ink-50 p-4 text-left text-sm">
          <p className="font-semibold">{pharmacy?.name}</p>
          <p className="text-ink-500">Licence {pharmacy?.licenseNumber}</p>
          <p className="text-ink-500">Serves {pharmacy?.servicePincodes?.join(', ')}</p>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await refreshPharmacy().catch(() => {});
              setBusy(false);
            }}
          >
            Check status
          </Button>
          <Button variant="ghost" icon={LogOut} onClick={logout}>Log out</Button>
        </div>
      </div>
    </div>
  );
}
