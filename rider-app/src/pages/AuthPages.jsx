import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Clock3, LogOut, RefreshCw, ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage, fieldErrors } from '../api/client.js';
import { Alert, Button, Field } from '../components/ui/index.jsx';
import { Logo } from '../components/layout/Logo.jsx';
import { PincodeInput } from '../components/PincodeInput.jsx';

export const VEHICLES = [
  ['MOTORCYCLE', 'Motorcycle'],
  ['SCOOTER', 'Scooter'],
  ['EV_SCOOTER', 'Electric scooter'],
  ['BICYCLE', 'Bicycle'],
];

function Shell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-6">
        <Logo />
        <div className="flex flex-1 flex-col justify-center py-8">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-center text-sm text-ink-500">{footer}</p>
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
    <Shell title="Rider login" subtitle="Pick up from local pharmacies, deliver to customers, earn per delivery." footer={<>New rider? <Link to="/register" className="font-semibold text-brand-700">Join MediRush</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {sessionExpired && <Alert tone="warning">Your session expired. Please log in again.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" loading={busy} block size="lg">Log in</Button>
      </form>
    </Shell>
  );
}

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [rider, setRider] = useState({ vehicleType: 'MOTORCYCLE', vehicleNumber: '', drivingLicenseNumber: '', servicePincodes: [] });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (isAuthenticated) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError('');
    const r = Object.fromEntries(Object.entries(rider).filter(([, v]) => v !== ''));
    try {
      await register({ ...form, rider: r });
      navigate('/', { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      setError(Object.keys(fe).length ? 'Please correct the highlighted fields.' : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Become a MediRush rider" subtitle="Your profile will be reviewed before you can accept deliveries." footer={<>Already registered? <Link to="/login" className="font-semibold text-brand-700">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Full name" name="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
        <Field label="Mobile number" name="phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} error={errors.phone} />
        <Field label="Email" name="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
        <Field as="select" label="Vehicle" name="rider.vehicleType" value={rider.vehicleType} onChange={(e) => setRider({ ...rider, vehicleType: e.target.value })} error={errors['rider.vehicleType']}>
          {VEHICLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Field>
        {rider.vehicleType !== 'BICYCLE' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Vehicle number" name="rider.vehicleNumber" value={rider.vehicleNumber} onChange={(e) => setRider({ ...rider, vehicleNumber: e.target.value.toUpperCase() })} error={errors['rider.vehicleNumber']} />
            <Field label="Driving licence no." name="rider.drivingLicenseNumber" value={rider.drivingLicenseNumber} onChange={(e) => setRider({ ...rider, drivingLicenseNumber: e.target.value.toUpperCase() })} error={errors['rider.drivingLicenseNumber']} />
          </div>
        )}
        <PincodeInput label="Areas you can ride in" value={rider.servicePincodes} onChange={(v) => setRider({ ...rider, servicePincodes: v })} error={errors['rider.servicePincodes']} hint="Pickup pincodes you want deliveries from. Press Enter to add." />
        <Button type="submit" loading={busy} block size="lg">Submit for approval</Button>
      </form>
    </Shell>
  );
}

export function ApprovalGate() {
  const { rider, user, refreshRider, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const copy = {
    PENDING: { icon: Clock3, tone: 'bg-amber-50 text-amber-600', title: 'Profile under review', text: 'We’re verifying your details. You can start accepting deliveries once approved.' },
    REJECTED: { icon: ShieldX, tone: 'bg-red-50 text-red-600', title: 'Application not approved', text: 'Your rider application could not be approved.' },
    SUSPENDED: { icon: ShieldX, tone: 'bg-red-50 text-red-600', title: 'Account suspended', text: 'You can’t accept deliveries while your account is suspended.' },
  }[rider?.accountStatus] ?? { icon: Clock3, tone: 'bg-ink-100 text-ink-500', title: 'Checking…', text: '' };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-50 px-5">
      <div className="card w-full max-w-sm p-7 text-center">
        <div className="flex justify-center"><Logo /></div>
        <span className={`mx-auto mt-7 flex size-16 items-center justify-center rounded-2xl ${copy.tone}`}><copy.icon className="size-8" /></span>
        <h1 className="mt-4 text-xl font-bold">{copy.title}</h1>
        <p className="mt-2 text-sm text-ink-500">{copy.text}</p>
        {rider?.statusReason && <Alert tone="neutral" className="mt-4 text-left">Reason: {rider.statusReason}</Alert>}
        <p className="mt-5 text-sm text-ink-700">{user?.name}</p>
        <div className="mt-6 grid gap-2">
          <Button
            size="lg"
            variant="secondary"
            icon={RefreshCw}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await refreshRider().catch(() => {});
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
