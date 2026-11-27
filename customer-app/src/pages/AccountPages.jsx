import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, CheckCheck, MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { addressApi, customerApi, notificationApi } from '../api/index.js';
import { errorMessage, fieldErrors } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { AddressForm } from '../components/address/AddressForm.jsx';
import { Alert, Badge, Button, EmptyState, ErrorState, Field, Modal, PageHeader, PageLoader } from '../components/ui/index.jsx';
import { oneLineAddress, timeAgo } from '../utils/format.js';

export function AddressesPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { addresses, loadingAddresses, refreshAddresses, selectAddress } = useDeliveryLocation();
  const [editing, setEditing] = useState(params.get('new') ? {} : null);
  const [deleting, setDeleting] = useState(null);
  const back = params.get('back');

  useEffect(() => {
    refreshAddresses().catch(() => {});
  }, [refreshAddresses]);

  const onSaved = async (a) => {
    await refreshAddresses();
    if (a.isDefault || addresses.length === 0) selectAddress(a);
    toast.success('Address saved');
    setEditing(null);
    if (back?.startsWith('/')) navigate(back);
  };

  const act = async (fn, msg) => {
    try {
      await fn();
      await refreshAddresses();
      toast.success(msg);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader title="Saved addresses" action={<Button icon={Plus} onClick={() => setEditing({})}>Add address</Button>} />
      {params.get('welcome') && (
        <Alert tone="info" className="mb-5" title="Welcome to MediRush!">
          Add your delivery address so we can show what nearby pharmacies have in stock.
        </Alert>
      )}
      {loadingAddresses && addresses.length === 0 ? (
        <PageLoader />
      ) : addresses.length === 0 ? (
        <EmptyState icon={MapPin} title="No saved addresses" message="Add an address to start ordering." action={<Button onClick={() => setEditing({})}>Add address</Button>} />
      ) : (
        <div className="space-y-3">
          {addresses.map((a) => (
            <div key={a.id} className="card flex items-start gap-4 p-4">
              <MapPin className="mt-0.5 size-5 shrink-0 text-brand-600" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{a.label}</p>
                  {a.isDefault && <Badge tone="green">Default</Badge>}
                  {a.isServiceable === false && <Badge tone="amber">Not serviceable yet</Badge>}
                </div>
                <p className="mt-1 text-sm">{a.fullName} · {a.phone}</p>
                <p className="text-sm text-ink-500">{oneLineAddress(a)}</p>
                {!a.isDefault && (
                  <button onClick={() => act(() => addressApi.setDefault(a.id), 'Default address updated')} className="mt-2 flex items-center gap-1 text-xs font-semibold text-brand-700">
                    <Star className="size-3.5" /> Set as default
                  </button>
                )}
              </div>
              <div className="flex gap-1">
                <button onClick={() => setEditing(a)} className="rounded-lg p-2 text-ink-500 hover:bg-ink-100" aria-label="Edit address"><Pencil className="size-4" /></button>
                <button onClick={() => setDeleting(a)} className="rounded-lg p-2 text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label="Delete address"><Trash2 className="size-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? 'Edit address' : 'Add address'} size="lg">
        {editing !== null && <AddressForm initial={editing.id ? editing : undefined} onSaved={onSaved} onCancel={() => setEditing(null)} />}
      </Modal>
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete this address?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleting(null)}>Keep</Button>
            <Button
              variant="danger"
              onClick={async () => {
                await act(() => addressApi.remove(deleting.id), 'Address deleted');
                setDeleting(null);
              }}
            >
              Delete
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-700">{deleting && oneLineAddress(deleting)}</p>
        <p className="mt-2 text-xs text-ink-500">Past orders keep their delivery address.</p>
      </Modal>
    </div>
  );
}

export function ProfilePage() {
  const { setUser, startSession } = useAuth();
  const toast = useToast();
  const { data: me, loading, error, reload, setData } = useAsync(() => customerApi.me(), []);
  const [profile, setProfile] = useState(null);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(null);

  useEffect(() => me && setProfile({ name: me.name, phone: me.phone }), [me]);
  if (loading || !profile) return error ? <ErrorState message={error} onRetry={reload} /> : <PageLoader />;

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy('profile');
    setErrors({});
    try {
      const u = await customerApi.update(profile);
      setData(u);
      setUser(u);
      toast.success('Profile updated');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setBusy('password');
    setErrors({});
    try {
      startSession(await customerApi.changePassword(pw));
      setPw({ currentPassword: '', newPassword: '' });
      toast.success('Password changed. Other devices were signed out.');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="container-page max-w-2xl py-8">
      <PageHeader title="Your profile" subtitle={me.email} />
      <form onSubmit={saveProfile} className="card space-y-4 p-5">
        <h2 className="font-semibold">Personal details</h2>
        <Field label="Full name" name="name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} error={errors.name} />
        <Field label="Mobile number" name="phone" inputMode="numeric" maxLength={10} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value.replace(/\D/g, '') })} error={errors.phone} />
        <Field label="Email" name="email" value={me.email} disabled hint="Email is used to log in and can’t be changed." />
        <Button type="submit" loading={busy === 'profile'}>Save changes</Button>
      </form>
      <form onSubmit={savePassword} className="card mt-6 space-y-4 p-5">
        <h2 className="font-semibold">Change password</h2>
        <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} error={errors.currentPassword} />
        <Field label="New password" name="newPassword" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} error={errors.newPassword} />
        <Button type="submit" variant="secondary" loading={busy === 'password'} disabled={!pw.currentPassword || !pw.newPassword}>Update password</Button>
      </form>
    </div>
  );
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => notificationApi.list({ limit: 50 }), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const open = async (n) => {
    if (!n.isRead) await notificationApi.markRead(n.id).catch(() => {});
    if (n.orderId) navigate(`/orders/${n.orderId}`);
    else reload({ silent: true });
  };

  return (
    <div className="container-page max-w-2xl py-8">
      <PageHeader
        title="Notifications"
        action={
          data.items.some((n) => !n.isRead) && (
            <Button variant="ghost" size="sm" icon={CheckCheck} onClick={() => notificationApi.markAllRead().then(() => reload({ silent: true }))}>
              Mark all read
            </Button>
          )
        }
      />
      {data.items.length === 0 ? (
        <EmptyState icon={Bell} title="You’re all caught up" message="Order updates will appear here." />
      ) : (
        <div className="card divide-y divide-ink-100">
          {data.items.map((n) => (
            <button key={n.id} onClick={() => open(n)} className={`flex w-full gap-3 p-4 text-left hover:bg-ink-50 ${n.isRead ? '' : 'bg-brand-50/50'}`}>
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-brand-600'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{n.title}</p>
                <p className="text-sm text-ink-500">{n.message}</p>
                <p className="mt-1 text-xs text-ink-500">{timeAgo(n.createdAt)}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="container-page py-16">
      <EmptyState icon={MapPin} title="Page not found" message="The page you’re looking for doesn’t exist." action={<Button to="/">Go home</Button>} />
    </div>
  );
}
