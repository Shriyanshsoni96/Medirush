import { useEffect, useState } from 'react';
import { Bike, Check, FileText, MapPin, PackageCheck, Phone, Search, Timer, X } from 'lucide-react';
import { offerApi, orderApi } from '../../api/index.js';
import { errorMessage } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Badge, Button, Modal } from '../ui/index.jsx';
import { formatDateTime, formatINR, oneLineAddress, PAYMENT_LABEL, timeAgo } from '../../utils/format.js';

const STATUS_TONE = {
  PHARMACY_NOTIFIED: 'amber',
  PHARMACY_ACCEPTED: 'blue',
  PREPARING: 'blue',
  PACKED: 'blue',
  READY_FOR_PICKUP: 'green',
  RIDER_ASSIGNED: 'green',
  PICKED_UP: 'green',
  OUT_FOR_DELIVERY: 'green',
  DELIVERED: 'green',
  DELIVERY_FAILED: 'red',
  RETURNED_TO_PHARMACY: 'gray',
  CANCELLED: 'red',
};
export const StatusBadge = ({ status, label }) => <Badge tone={STATUS_TONE[status] ?? 'gray'}>{label ?? status}</Badge>;

export const RxBadge = () => (
  <Badge tone="blue">
    <FileText className="size-3" /> Rx
  </Badge>
);

/** The single next action a pharmacy takes on an order, as one big button. */
export const NEXT_STEP = {
  PHARMACY_ACCEPTED: { to: 'PREPARING', label: 'Start preparing', icon: Search },
  PREPARING: { to: 'PACKED', label: 'Mark as packed', icon: PackageCheck },
  PACKED: { to: 'READY_FOR_PICKUP', label: 'Ready for pickup', icon: Bike },
};

/** Counts down to a deadline computed from the server's secondsLeft (immune to clock skew). */
export function useDeadline(secondsLeft) {
  const [deadline] = useState(() => Date.now() + (secondsLeft ?? 0) * 1000);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.round((deadline - now) / 1000));
  return { left, label: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` };
}

/** Incoming order offer with countdown and accept/decline. */
export function OfferCard({ offer, totalSeconds = 420, onDone }) {
  const toast = useToast();
  const { left, label } = useDeadline(offer.offer.secondsLeft);
  const [busy, setBusy] = useState(null);
  const urgent = left <= 60;

  const act = async (kind) => {
    setBusy(kind);
    try {
      if (kind === 'accept') {
        await offerApi.accept(offer.id);
        toast.success(`Order ${offer.orderNumber} accepted. Stock has been reserved.`);
      } else {
        await offerApi.reject(offer.id);
        toast.info(`Order ${offer.orderNumber} declined.`);
      }
    } catch (err) {
      // STOCK_CHANGED / OFFER_UNAVAILABLE come with clear server messages ("passed to another pharmacy").
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
      onDone?.();
    }
  };

  if (left === 0) return null;
  return (
    <div className={`card overflow-hidden ${urgent ? 'border-amber-300' : 'border-brand-200'}`}>
      <div className="h-1.5 bg-ink-100">
        <div className={`h-full transition-all duration-1000 ${urgent ? 'bg-amber-500' : 'bg-brand-500'}`} style={{ width: `${Math.min(100, (left / totalSeconds) * 100)}%` }} />
      </div>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">New order</p>
            <p className="text-lg font-bold">{offer.orderNumber}</p>
            <p className="flex items-center gap-1 text-sm text-ink-500">
              <MapPin className="size-3.5" /> {[offer.deliveryAddress.landmark, offer.deliveryAddress.city, offer.deliveryAddress.pincode].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-lg font-bold ${urgent ? 'bg-amber-50 text-amber-700' : 'bg-brand-50 text-brand-700'}`}>
            <Timer className="size-4" /> {label}
          </div>
        </div>
        <ul className="mt-4 space-y-1.5 text-sm">
          {offer.items.map((i) => (
            <li key={i.medicineId} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="font-semibold tabular-nums text-ink-900">{i.quantity}×</span>
                <span className="truncate">{i.name}</span>
                {i.requiresPrescription && <RxBadge />}
              </span>
              <span className="shrink-0 text-xs text-ink-500">{i.packSize}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-100 pt-3 text-sm">
          <span className="font-bold">{formatINR(offer.amount)}</span>
          <span className="text-ink-500">{PAYMENT_LABEL[offer.payment.method]}</span>
          {offer.requiresPrescription && <span className="text-xs text-sky-800">Prescription will be checked at delivery</span>}
        </div>
        <div className="mt-4 grid grid-cols-[1fr_auto] gap-3">
          <Button size="lg" icon={Check} loading={busy === 'accept'} disabled={!!busy} onClick={() => act('accept')}>
            Accept order
          </Button>
          <Button size="lg" variant="secondary" icon={X} loading={busy === 'reject'} disabled={!!busy} onClick={() => act('reject')}>
            Decline
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Row in an order list. */
export function OrderRow({ order, onOpen }) {
  return (
    <button onClick={() => onOpen(order)} className="flex w-full items-center gap-4 px-4 py-3.5 text-left hover:bg-ink-50">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{order.orderNumber}</span>
          {order.statusLabel && <StatusBadge status={order.status} label={order.statusLabel} />}
          {order.requiresPrescription && <RxBadge />}
          {order.delivery?.searchingForRider && <Badge tone="amber">Searching for rider</Badge>}
        </div>
        <p className="mt-0.5 truncate text-sm text-ink-500">
          {order.items ? order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ') : `${order.itemCount} item(s)`}
        </p>
      </div>
      <div className="shrink-0 text-right text-sm">
        <p className="font-semibold">{formatINR(order.amount)}</p>
        <p className="text-xs text-ink-500">{timeAgo(order.acceptedAt ?? order.placedAt)}</p>
      </div>
    </button>
  );
}

/** Full order view with the next workflow step and return confirmation. */
export function OrderDrawer({ orderId, onClose, onChanged }) {
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    setOrder(null);
    setError('');
    orderApi.get(orderId).then(setOrder).catch((err) => setError(errorMessage(err)));
  }, [orderId]);

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      const updated = await fn();
      setOrder(updated);
      toast.success(msg);
      onChanged?.();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const next = order && NEXT_STEP[order.status];
  const cost = order?.items.reduce((s, i) => s + (i.pharmacyUnitPrice ?? 0) * i.quantity, 0);

  return (
    <Modal
      open={Boolean(orderId)}
      onClose={onClose}
      size="lg"
      title={order ? `Order ${order.orderNumber}` : 'Order'}
      footer={
        order && (next || order.status === 'DELIVERY_FAILED') ? (
          next ? (
            <Button block size="lg" icon={next.icon} loading={busy} onClick={() => run(() => orderApi.advance(order.id, next.to), `${order.orderNumber}: ${next.label.toLowerCase()} ✓`)}>
              {next.label}
            </Button>
          ) : (
            <Button block size="lg" icon={PackageCheck} loading={busy} onClick={() => run(() => orderApi.confirmReturn(order.id), 'Return confirmed. Stock restored.')}>
              Confirm parcel returned
            </Button>
          )
        ) : null
      }
    >
      {error && <Alert tone="error">{error}</Alert>}
      {!order && !error && <p className="py-8 text-center text-sm text-ink-500">Loading…</p>}
      {order && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} label={order.statusLabel} />
            {order.requiresPrescription && <RxBadge />}
            <span className="text-xs text-ink-500">Placed {formatDateTime(order.placedAt)}</span>
          </div>

          {order.delivery?.searchingForRider && (
            <Alert tone="warning" icon={Bike} title="Searching for rider">
              The parcel is ready. A MediRush rider will be assigned shortly — keep it at the counter.
            </Alert>
          )}
          {order.status === 'RIDER_ASSIGNED' && <Alert tone="info" icon={Bike}>A rider is on the way to collect this parcel.</Alert>}
          {order.status === 'DELIVERY_FAILED' && (
            <Alert tone="error" title="Delivery failed">
              The rider will bring the parcel back. Confirm once you receive it — stock will be added back automatically.
            </Alert>
          )}
          {order.requiresPrescription && ['PHARMACY_ACCEPTED', 'PREPARING', 'PACKED'].includes(order.status) && (
            <Alert tone="info" icon={FileText}>This order contains prescription medicines. The rider will verify the customer’s prescription at the door.</Alert>
          )}

          <div className="overflow-hidden rounded-xl border border-ink-100">
            <table className="w-full text-sm">
              <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {order.items.map((i) => (
                  <tr key={i.medicineId}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium">{i.name} {i.requiresPrescription && <RxBadge />}</p>
                      <p className="text-xs text-ink-500">{i.packSize}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{i.quantity}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-ink-50 p-4 text-sm">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-500">Customer</p>
              <p className="font-semibold">{order.customer.name}</p>
              {order.customer.phone && (
                <a href={`tel:${order.customer.phone}`} className="flex items-center gap-1 text-brand-700"><Phone className="size-3.5" /> {order.customer.phone}</a>
              )}
              <p className="mt-1 text-ink-500">{oneLineAddress(order.deliveryAddress)}</p>
            </div>
            <div className="rounded-xl bg-ink-50 p-4 text-sm">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-500">Payment</p>
              <p className="font-semibold">{formatINR(order.amount)}</p>
              <p className="text-ink-500">{PAYMENT_LABEL[order.payment.method]} · {order.payment.status}</p>
              {cost > 0 && (
                <p className="mt-1 text-xs text-ink-500">
                  Your cost {formatINR(cost)} · margin <span className="font-semibold text-brand-700">{formatINR(order.subtotal - cost)}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
