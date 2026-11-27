import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Banknote, CheckCircle2, Clock, CreditCard, FileText, PartyPopper, ShieldAlert, Smartphone, XCircle } from 'lucide-react';
import { orderApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import { BillBreakdown } from '../components/cart/index.jsx';
import { Alert, Badge, Button, ErrorState, PageLoader } from '../components/ui/index.jsx';
import { StatusBadge } from '../components/orders/index.jsx';
import { formatINR, oneLineAddress, PAYMENT_LABEL, PAYMENT_STATUS_LABEL } from '../utils/format.js';

function useCountdown(until) {
  const [left, setLeft] = useState(() => (until ? new Date(until) - Date.now() : 0));
  useEffect(() => {
    if (!until) return undefined;
    const t = setInterval(() => setLeft(new Date(until) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  const s = Math.max(0, Math.floor(left / 1000));
  return { expired: until && s === 0, label: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
}

/**
 * Simulated payment screen. Clearly labelled as a demo; collects NO card or bank data.
 * The customer chooses the outcome to exercise both the success and failure paths.
 */
export function DemoPaymentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: order, loading, error, setData, reload } = useAsync(() => orderApi.get(id), [id]);
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  const countdown = useCountdown(order?.paymentExpiresAt);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (order.status !== 'PENDING_PAYMENT') return <Navigate to={`/orders/${id}/confirmation`} replace />;

  const run = async (kind) => {
    setBusy(kind);
    try {
      if (kind === 'cod') {
        await orderApi.switchToCod(id);
        navigate(`/orders/${id}/confirmation`, { replace: true });
        return;
      }
      const updated = await orderApi.demoPay(id, kind);
      if (kind === 'failure') {
        setFailed(true);
        setData(updated);
      } else navigate(`/orders/${id}/confirmation`, { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
      reload();
    } finally {
      setBusy(null);
    }
  };

  const isCard = order.payment.method === 'CARD';
  return (
    <div className="container-page max-w-2xl py-10">
      <div className="mb-6 flex items-center gap-3 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <ShieldAlert className="size-5 shrink-0" />
        <p>
          <strong>Demo payment.</strong> No real money moves and no card or bank details are collected. Choose an outcome to continue.
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-ink-900 to-ink-700 p-6 text-white">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium opacity-80">
              {isCard ? <CreditCard className="size-4" /> : <Smartphone className="size-4" />} {PAYMENT_LABEL[order.payment.method]}
            </span>
            <Badge tone="amber">DEMO</Badge>
          </div>
          <p className="mt-6 text-sm opacity-70">Amount to pay</p>
          <p className="text-4xl font-bold">{formatINR(order.pricing.grandTotal)}</p>
          <p className="mt-1 text-xs opacity-70">Order {order.orderNumber}</p>
          {isCard && (
            <div className="mt-6 rounded-xl bg-white/10 p-4 font-mono text-sm tracking-widest opacity-90" aria-hidden="true">
              •••• •••• •••• DEMO
              <div className="mt-2 flex justify-between text-xs tracking-normal opacity-70">
                <span>DEMO CARDHOLDER</span>
                <span>MM/YY</span>
              </div>
            </div>
          )}
        </div>
        <div className="space-y-4 p-6">
          <p className="flex items-center gap-2 text-sm text-ink-500">
            <Clock className="size-4" />
            {countdown.expired ? 'Payment window has expired.' : `Complete payment within ${countdown.label}`}
          </p>
          {(failed || order.payment.status === 'FAILED') && (
            <Alert tone="error" icon={XCircle} title="Payment failed (simulated)">
              Nothing was charged. You can try again or pay with cash on delivery instead.
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Button size="lg" icon={CheckCircle2} loading={busy === 'success'} disabled={!!busy || countdown.expired} onClick={() => run('success')}>
              Simulate success
            </Button>
            <Button size="lg" variant="danger" icon={XCircle} loading={busy === 'failure'} disabled={!!busy || countdown.expired} onClick={() => run('failure')}>
              Simulate failure
            </Button>
          </div>
          <Button variant="ghost" block icon={Banknote} loading={busy === 'cod'} disabled={!!busy || countdown.expired} onClick={() => run('cod')}>
            Pay with Cash on Delivery instead
          </Button>
          <p className="text-center text-xs text-ink-500">
            Your payment is authorised now and captured only when a pharmacy accepts the order.
          </p>
        </div>
      </div>
    </div>
  );
}

export function OrderConfirmationPage() {
  const { id } = useParams();
  const { data: order, loading, error, reload } = useAsync(() => orderApi.get(id), [id]);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const cancelled = order.status === 'CANCELLED';
  return (
    <div className="container-page max-w-3xl py-10">
      <div className="card p-6 text-center sm:p-10">
        <span className={`mx-auto flex size-16 items-center justify-center rounded-full ${cancelled ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-600'}`}>
          {cancelled ? <AlertTriangle className="size-8" /> : <PartyPopper className="size-8" />}
        </span>
        <h1 className="mt-4 text-2xl font-bold">{cancelled ? 'We couldn’t place this order' : 'Order placed successfully!'}</h1>
        <p className="mt-2 text-sm text-ink-500">
          {cancelled
            ? order.cancellation?.message
            : 'We’re notifying a pharmacy near you. You can follow every step on the tracking page.'}
        </p>
        <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3 text-left text-sm">
          <div className="rounded-xl bg-ink-50 p-3">
            <p className="text-xs text-ink-500">Order ID</p>
            <p className="font-semibold">{order.orderNumber}</p>
          </div>
          <div className="rounded-xl bg-ink-50 p-3">
            <p className="text-xs text-ink-500">Status</p>
            <StatusBadge status={order.status} label={order.statusLabel} />
          </div>
          <div className="rounded-xl bg-ink-50 p-3">
            <p className="text-xs text-ink-500">Payment</p>
            <p className="font-semibold">{PAYMENT_LABEL[order.payment.method]}</p>
            <p className="text-xs text-ink-500">
              {PAYMENT_STATUS_LABEL[order.payment.status]}
              {order.payment.demoTxnRef ? ` · ${order.payment.demoTxnRef}` : ''}
            </p>
          </div>
          <div className="rounded-xl bg-ink-50 p-3">
            <p className="text-xs text-ink-500">Amount</p>
            <p className="font-semibold">{formatINR(order.pricing.grandTotal)}</p>
          </div>
        </div>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          {!cancelled && <Button to={`/orders/${order.id}`}>Track your order</Button>}
          <Button variant="secondary" to="/">Continue shopping</Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Items</h2>
          <ul className="space-y-2 text-sm">
            {order.items.map((i) => (
              <li key={i.medicineId} className="flex justify-between gap-3">
                <span className="text-ink-700">
                  {i.quantity} × {i.name}
                </span>
                <span className="tabular-nums">{formatINR(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-ink-100 pt-4">
            <BillBreakdown pricing={order.pricing} />
          </div>
        </div>
        <div className="card space-y-4 p-5">
          <div>
            <h2 className="mb-1 font-semibold">Delivery address</h2>
            <p className="text-sm">{order.deliveryAddress.fullName} · {order.deliveryAddress.phone}</p>
            <p className="text-sm text-ink-500">{oneLineAddress(order.deliveryAddress)}</p>
          </div>
          {order.requiresPrescription && (
            <Alert tone="info" icon={FileText} title="Keep your prescription ready">
              This order contains prescription medicines. The rider will check your prescription before handing it over.
            </Alert>
          )}
          <Link to="/orders" className="block text-sm font-semibold text-brand-700">View all orders →</Link>
        </div>
      </div>
    </div>
  );
}
