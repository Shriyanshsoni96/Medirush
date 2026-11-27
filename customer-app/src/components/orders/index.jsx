import { Link } from 'react-router-dom';
import { Check, ChevronRight, KeyRound, XCircle } from 'lucide-react';
import { Badge } from '../ui/index.jsx';
import { formatDate, formatINR, formatTime } from '../../utils/format.js';

const STATUS_TONE = {
  PENDING_PAYMENT: 'amber',
  PLACED: 'blue',
  PHARMACY_NOTIFIED: 'blue',
  PHARMACY_ACCEPTED: 'green',
  PREPARING: 'green',
  PACKED: 'green',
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

/** Vertical tracking timeline built from the server's 9-step customer timeline. */
export function OrderTimeline({ order }) {
  const terminal = ['CANCELLED', 'DELIVERY_FAILED', 'RETURNED_TO_PHARMACY'].includes(order.status);
  const steps = terminal ? order.timeline.filter((s) => s.state === 'done') : order.timeline;

  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const done = step.state === 'done' || (step.key === 'DELIVERED' && order.status === 'DELIVERED');
        const current = step.state === 'current' && order.status !== 'DELIVERED';
        const last = i === steps.length - 1 && !terminal;
        return (
          <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0">
            {!last && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${done ? 'bg-brand-500' : 'bg-ink-100'}`} />}
            <span
              className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${
                done ? 'border-brand-600 bg-brand-600 text-white' : current ? 'border-brand-600 bg-white text-brand-600' : 'border-ink-300 bg-white text-ink-300'
              }`}
            >
              {done ? <Check className="size-4" strokeWidth={3} /> : current ? <span className="size-2.5 animate-pulse rounded-full bg-brand-600" /> : <span className="size-2 rounded-full bg-ink-300" />}
            </span>
            <div className="pt-1">
              <p className={`text-sm font-semibold ${done || current ? 'text-ink-900' : 'text-ink-500'}`}>{step.label}</p>
              {step.at && (
                <p className="text-xs text-ink-500">
                  {formatDate(step.at)}, {formatTime(step.at)}
                </p>
              )}
            </div>
          </li>
        );
      })}
      {terminal && (
        <li className="relative flex gap-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
            <XCircle className="size-4" />
          </span>
          <div className="pt-1">
            <p className="text-sm font-semibold text-red-700">{order.statusLabel}</p>
            {order.cancellation?.message && <p className="text-xs text-ink-500">{order.cancellation.message}</p>}
          </div>
        </li>
      )}
    </ol>
  );
}

export function DeliveryCodeCard({ code }) {
  if (!code) return null;
  return (
    <div className="card flex items-center gap-4 border-brand-200 bg-brand-50 p-5">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-card">
        <KeyRound className="size-6" />
      </span>
      <div className="flex-1">
        <p className="text-sm font-semibold text-brand-900">Your delivery code</p>
        <p className="text-xs text-brand-800">Share this only with the rider when you receive your order.</p>
      </div>
      <p className="font-mono text-3xl font-bold tracking-[0.3em] text-brand-800" aria-label={`Delivery code ${code.split('').join(' ')}`}>
        {code}
      </p>
    </div>
  );
}

export function OrderCard({ order }) {
  return (
    <Link to={`/orders/${order.id}`} className="card flex items-center gap-4 p-4 transition hover:border-brand-200 hover:shadow-lift">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{order.orderNumber}</p>
          <StatusBadge status={order.status} label={order.statusLabel} />
        </div>
        <p className="mt-1 truncate text-sm text-ink-500">
          {order.previewItems.join(', ')}
          {order.itemCount > order.previewItems.length ? '…' : ''}
        </p>
        <p className="mt-1 text-xs text-ink-500">
          {formatDate(order.placedAt)} · {order.itemCount} item(s) · <span className="font-semibold text-ink-700">{formatINR(order.grandTotal)}</span>
        </p>
      </div>
      <ChevronRight className="size-5 shrink-0 text-ink-300" />
    </Link>
  );
}
