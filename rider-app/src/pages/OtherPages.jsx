import { useState } from 'react';
import { Bike, CheckCircle2, IndianRupee, LogOut, MapPin, Phone, Star, XCircle } from 'lucide-react';
import { deliveryApi, riderApi } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../components/ui/index.jsx';
import { formatDateTime, formatINR, timeAgo } from '../utils/format.js';
import { VEHICLES } from './AuthPages.jsx';

const FAIL_LABEL = {
  CUSTOMER_UNREACHABLE: 'Customer not reachable',
  CUSTOMER_REFUSED: 'Customer refused',
  RX_NOT_PRODUCED: 'No prescription shown',
  OTHER: 'Other',
};

export function HistoryPage() {
  const [status, setStatus] = useState('completed');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useAsync(() => deliveryApi.history({ status, page, limit: 15 }), [status, page]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Delivery history</h1>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-ink-100">
        {[['completed', 'Completed'], ['failed', 'Failed / returned']].map(([v, l]) => (
          <button key={v} onClick={() => { setStatus(v); setPage(1); }} className={`rounded-lg py-2 text-sm font-semibold ${status === v ? 'bg-ink-900 text-white' : 'text-ink-700'}`}>
            {l}
          </button>
        ))}
      </div>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Skeleton className="h-60" />
      ) : data.items.length === 0 ? (
        <div className="card"><EmptyState icon={Bike} title="Nothing here yet" message={status === 'completed' ? 'Completed deliveries will appear here.' : 'No failed deliveries — nice!'} /></div>
      ) : (
        <div className="card divide-y divide-ink-100">
          {data.items.map((d) => (
            <div key={d.id} className="flex items-center gap-3 p-4">
              {d.status === 'DELIVERED' ? <CheckCircle2 className="size-6 shrink-0 text-brand-600" /> : <XCircle className="size-6 shrink-0 text-red-500" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{d.orderNumber}</p>
                <p className="truncate text-xs text-ink-500">{d.pickup.pharmacyName} → {d.drop.address?.city} {d.drop.address?.pincode}</p>
                <p className="text-xs text-ink-500">{formatDateTime(d.timestamps.deliveredAt ?? d.timestamps.failedAt)}</p>
              </div>
              {d.status === 'DELIVERED' ? (
                <span className="text-sm font-bold text-brand-700">+{formatINR(d.riderFee)}</span>
              ) : (
                <Badge tone="red">{FAIL_LABEL[d.failureReason] ?? 'Failed'}</Badge>
              )}
            </div>
          ))}
        </div>
      )}
      {data?.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-ink-500">{page} / {data.totalPages}</span>
          <Button size="sm" variant="secondary" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}

export function EarningsPage() {
  const { data: e, loading, error, reload } = useAsync(() => riderApi.earnings(), []);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Earnings</h1>
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-700 to-brand-500 p-5 text-white">
          <p className="text-sm opacity-80">Total earnings</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums">{formatINR(e.totalEarnings)}</p>
          <p className="mt-1 text-sm opacity-80">{e.completedDeliveries} completed deliveries · {formatINR(e.perDelivery)} per delivery</p>
        </div>
        <div className="grid grid-cols-3 divide-x divide-ink-100 text-center">
          {[['Today', formatINR(e.today.earnings), `${e.today.deliveries} trips`], ['Last 7 days', formatINR(e.last7Days), ''], ['Failed', e.failedDeliveries, 'no earning']].map(([l, v, s]) => (
            <div key={l} className="p-3">
              <p className="text-xs text-ink-500">{l}</p>
              <p className="text-lg font-bold tabular-nums">{v}</p>
              {s && <p className="text-[11px] text-ink-500">{s}</p>}
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <p className="border-b border-ink-100 px-4 py-3 text-sm font-semibold">Recent payouts</p>
        {e.recent.length === 0 ? (
          <EmptyState icon={IndianRupee} title="No earnings yet" message="Complete your first delivery to start earning." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {e.recent.map((r) => (
              <li key={r.orderNumber} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{r.orderNumber}</p>
                  <p className="text-xs text-ink-500">{timeAgo(r.at)}</p>
                </div>
                <span className="font-bold text-brand-700">+{formatINR(r.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-center text-xs text-ink-500">Earnings are recorded only for successfully completed deliveries.</p>
    </div>
  );
}

export function ProfilePage() {
  const { user, rider, logout } = useAuth();
  const vehicle = VEHICLES.find(([v]) => v === rider.vehicleType)?.[1] ?? rider.vehicleType;
  return (
    <div className="space-y-4">
      <div className="card flex items-center gap-4 p-5">
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-100 text-xl font-bold text-brand-800">{user?.name?.[0]}</span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold">{user?.name}</p>
          <p className="truncate text-sm text-ink-500">{user?.email}</p>
          <Badge tone="green" className="mt-1">Approved rider</Badge>
        </div>
        <div className="text-center">
          <p className="flex items-center gap-1 text-lg font-bold"><Star className="size-4 fill-amber-400 text-amber-400" />{rider.ratingCount ? rider.ratingAvg.toFixed(1) : '—'}</p>
          <p className="text-[11px] text-ink-500">{rider.ratingCount} ratings</p>
        </div>
      </div>
      <div className="card divide-y divide-ink-100 text-sm">
        <Row icon={Phone} label="Phone" value={user?.phone} />
        <Row icon={Bike} label="Vehicle" value={`${vehicle}${rider.vehicleNumber ? ` · ${rider.vehicleNumber}` : ''}`} />
        <Row icon={MapPin} label="Service areas" value={rider.servicePincodes.join(', ')} />
        <Row icon={CheckCircle2} label="Deliveries completed" value={rider.totalDeliveries} />
      </div>
      <p className="px-1 text-xs text-ink-500">To change your vehicle or service areas, contact MediRush support.</p>
      <Button block size="lg" variant="danger" icon={LogOut} onClick={logout} disabled={rider.hasActiveDelivery}>
        Log out
      </Button>
      {rider.hasActiveDelivery && <p className="text-center text-xs text-ink-500">Finish your active delivery before logging out.</p>}
    </div>
  );
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <Icon className="size-5 text-ink-500" />
      <span className="flex-1 text-ink-500">{label}</span>
      <span className="font-medium text-ink-900">{value}</span>
    </div>
  );
}
