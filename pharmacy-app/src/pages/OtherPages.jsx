import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, MapPin, ShieldCheck, Star } from 'lucide-react';
import { notificationApi, pharmacyApi, statsApi } from '../api/index.js';
import { errorMessage, fieldErrors } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { PincodeInput } from '../components/PincodeInput.jsx';
import { Badge, Button, EmptyState, ErrorState, Field, PageHeader, PageLoader, Skeleton } from '../components/ui/index.jsx';
import { formatINR, oneLineAddress, timeAgo } from '../utils/format.js';

/* ------------------------------- Sales ------------------------------- */

const RANGES = [
  [7, 'Last 7 days'],
  [30, 'Last 30 days'],
  [90, 'Last 90 days'],
];

export function SalesPage() {
  const [days, setDays] = useState(30);
  const { data: s, loading, error, reload } = useAsync(
    () => statsApi.summary({ from: new Date(Date.now() - days * 86_400_000).toISOString() }),
    [days]
  );

  const Stat = ({ label, value, sub }) => (
    <div className="card p-4">
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Sales summary"
        subtitle="Revenue is what customers paid; cost uses your private cost prices."
        action={
          <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-ink-100">
            {RANGES.map(([d, label]) => (
              <button key={d} onClick={() => setDays(d)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${days === d ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-50'}`}>
                {label}
              </button>
            ))}
          </div>
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading || !s ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Revenue (delivered)" value={formatINR(s.sales.revenue)} sub={`${s.sales.itemsSold} items sold`} />
            <Stat label="Your cost" value={formatINR(s.sales.cost)} />
            <Stat label="Gross margin" value={formatINR(s.sales.grossMargin)} sub={s.sales.marginPercent != null ? `${s.sales.marginPercent}% of revenue` : null} />
            <Stat label="Average order value" value={formatINR(s.sales.averageOrderValue)} />
            <Stat label="Total orders" value={s.orders.total} sub={`${s.orders.inProgress} in progress`} />
            <Stat label="Completed" value={s.orders.completed} />
            <Stat label="Cancelled" value={s.orders.cancelled} />
            <Stat label="Returned" value={s.orders.returned} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="font-semibold">Order offers</h2>
              <p className="text-sm text-ink-500">How you responded to orders offered to you.</p>
              <div className="mt-4">
                <div className="flex items-end justify-between">
                  <span className="text-3xl font-bold">{s.offers.acceptanceRate != null ? `${Math.round(s.offers.acceptanceRate * 100)}%` : '—'}</span>
                  <span className="text-sm text-ink-500">acceptance rate</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink-100">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${(s.offers.acceptanceRate ?? 0) * 100}%` }} />
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[['Received', s.offers.received], ['Accepted', s.offers.accepted], ['Declined', s.offers.rejected], ['Missed', s.offers.expired + s.offers.released]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-ink-50 p-3">
                    <dt className="text-xs text-ink-500">{k}</dt>
                    <dd className="text-lg font-bold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Top medicines</h2>
              {s.topMedicines.length === 0 ? (
                <p className="text-sm text-ink-500">No delivered orders in this period yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-ink-500">
                    <tr><th className="pb-2">Medicine</th><th className="pb-2 text-right">Qty</th><th className="pb-2 text-right">Revenue</th></tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {s.topMedicines.map((m) => (
                      <tr key={m.medicineId}>
                        <td className="py-2">{m.name}</td>
                        <td className="py-2 text-right tabular-nums">{m.quantity}</td>
                        <td className="py-2 text-right tabular-nums">{formatINR(m.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Profile ------------------------------ */

export function ProfilePage() {
  const { pharmacy, setPharmacy, user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ phone: pharmacy.phone, gstin: pharmacy.gstin ?? '', servicePincodes: pharmacy.servicePincodes });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const body = { phone: form.phone, servicePincodes: form.servicePincodes, ...(form.gstin ? { gstin: form.gstin } : {}) };
      setPharmacy(await pharmacyApi.update(body));
      toast.success('Store profile updated');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Store profile" />
      <div className="card mb-6 flex flex-wrap items-start gap-4 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">{pharmacy.name}</h2>
            <Badge tone="green"><ShieldCheck className="size-3" /> Approved</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-500">Licence {pharmacy.licenseNumber}</p>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-700"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" /> {oneLineAddress(pharmacy.address)}</p>
          <p className="mt-1 text-sm text-ink-500">Owner: {user?.name} · {user?.email}</p>
        </div>
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-center">
          <p className="flex items-center justify-center gap-1 text-2xl font-bold text-amber-700"><Star className="size-5 fill-amber-400 text-amber-400" /> {pharmacy.ratingCount ? pharmacy.ratingAvg.toFixed(1) : '—'}</p>
          <p className="text-xs text-amber-800">{pharmacy.ratingCount} rating(s)</p>
        </div>
      </div>

      <form onSubmit={save} className="card space-y-4 p-5">
        <h2 className="font-semibold">Contact & delivery area</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Store phone" name="phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} error={errors.phone} />
          <Field label="GSTIN" name="gstin" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} error={errors.gstin} />
        </div>
        <PincodeInput value={form.servicePincodes} onChange={(v) => setForm({ ...form, servicePincodes: v })} error={errors.servicePincodes} hint="Customers in these pincodes can receive orders from you." />
        <p className="text-xs text-ink-500">Store name, licence and address are verified by MediRush. Contact support to change them.</p>
        <Button type="submit" loading={busy} disabled={form.servicePincodes.length === 0}>Save changes</Button>
      </form>
    </div>
  );
}

/* --------------------------- Notifications --------------------------- */

export function NotificationsPage() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => notificationApi.list({ limit: 50 }), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const open = async (n) => {
    if (!n.isRead) await notificationApi.markRead(n.id).catch(() => {});
    navigate(n.type === 'NEW_OFFER' ? '/' : '/orders');
  };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Notifications"
        action={data.items.some((n) => !n.isRead) && <Button variant="ghost" size="sm" icon={CheckCheck} onClick={() => notificationApi.markAllRead().then(() => reload({ silent: true }))}>Mark all read</Button>}
      />
      {data.items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" />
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
