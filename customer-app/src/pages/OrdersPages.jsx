import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bike, FileText, Package, Phone, RotateCcw, Star, Store } from 'lucide-react';
import { orderApi } from '../api/index.js';
import { errorMessage, fieldErrors } from '../api/client.js';
import { useAsync } from '../hooks/useAsync.js';
import { usePolling } from '../hooks/usePolling.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BillBreakdown } from '../components/cart/index.jsx';
import { DeliveryCodeCard, OrderCard, OrderTimeline, StatusBadge } from '../components/orders/index.jsx';
import { Alert, Button, EmptyState, ErrorState, Field, Modal, PageHeader, PageLoader, Skeleton } from '../components/ui/index.jsx';
import { formatDateTime, formatINR, oneLineAddress, PAYMENT_LABEL, PAYMENT_STATUS_LABEL } from '../utils/format.js';

const TERMINAL = ['DELIVERED', 'CANCELLED', 'RETURNED_TO_PHARMACY'];

export function OrdersPage() {
  const [scope, setScope] = useState('active');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useAsync(() => orderApi.list({ scope, page, limit: 10 }), [scope, page]);

  const tab = (value, label) => (
    <button
      onClick={() => {
        setScope(value);
        setPage(1);
      }}
      className={`rounded-xl px-4 py-2 text-sm font-semibold ${scope === value ? 'bg-brand-600 text-white' : 'text-ink-700 hover:bg-ink-100'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader title="My orders" subtitle="Track current orders and reorder past ones." />
      <div className="mb-5 flex gap-2">{tab('active', 'Active')}{tab('past', 'Past')}{tab('all', 'All')}</div>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={Package}
          title={scope === 'active' ? 'No active orders' : 'No orders yet'}
          message="When you place an order it will show up here."
          action={<Button to="/search">Shop medicines</Button>}
        />
      ) : (
        <>
          <div className="space-y-3">{data.items.map((o) => <OrderCard key={o.id} order={o} />)}</div>
          {data.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3 text-sm">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-ink-500">Page {page} of {data.totalPages}</span>
              <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StarInput({ value, onChange, label }) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(value === n ? undefined : n)}>
            <Star className={`size-7 ${value >= n ? 'fill-amber-400 text-amber-400' : 'text-ink-300'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

function ReviewModal({ order, open, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ rating: 5 });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const submit = async () => {
    setBusy(true);
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== undefined && v !== ''));
      await orderApi.review(order.id, body);
      toast.success('Thanks for your feedback!');
      onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Rate your order"
      footer={<Button block loading={busy} disabled={!form.rating} onClick={submit}>Submit review</Button>}
    >
      <div className="space-y-5">
        <StarInput label="Overall experience" value={form.rating} onChange={(v) => setForm({ ...form, rating: v })} />
        <StarInput label={`Pharmacy (${order.pharmacy?.name ?? 'optional'})`} value={form.pharmacyRating} onChange={(v) => setForm({ ...form, pharmacyRating: v })} />
        {order.delivery?.rider && (
          <StarInput label={`Rider (${order.delivery.rider.name})`} value={form.riderRating} onChange={(v) => setForm({ ...form, riderRating: v })} />
        )}
        <Field as="textarea" rows={3} name="comment" label="Comments (optional)" maxLength={1000} value={form.comment ?? ''} onChange={(e) => setForm({ ...form, comment: e.target.value })} error={errors.comment} />
      </div>
    </Modal>
  );
}

/** Live tracking page (polls while the order is in progress). */
export function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { addMany } = useCart();
  const { data: order, loading, error, reload, setData } = useAsync(() => orderApi.get(id), [id]);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  usePolling(() => orderApi.get(id).then(setData).catch(() => {}), 10_000, Boolean(order) && !TERMINAL.includes(order.status));

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const cancel = async () => {
    setBusy(true);
    try {
      setData(await orderApi.cancel(id));
      toast.success('Order cancelled');
    } catch (err) {
      toast.error(errorMessage(err));
      reload({ silent: true });
    } finally {
      setBusy(false);
      setConfirmCancel(false);
    }
  };

  const reorder = async () => {
    setBusy(true);
    try {
      const r = await orderApi.reorder(id);
      addMany(r.items.map((i) => ({ medicine: { ...i, id: i.medicineId, sellingPrice: i.unitPrice, mrp: i.unitMrp }, quantity: i.quantity })));
      if (r.unavailable.length) toast.info(`${r.unavailable.map((u) => u.name).join(', ')} is no longer sold and was skipped.`);
      navigate('/cart');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page py-8">
      <Link to="/orders" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-brand-700">
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        subtitle={`Placed ${formatDateTime(order.placedAt)}`}
        action={<StatusBadge status={order.status} label={order.statusLabel} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {order.status === 'PENDING_PAYMENT' && (
            <Alert tone="warning" title="Payment pending">
              Complete the demo payment to send your order to a pharmacy.{' '}
              <Link to={`/orders/${order.id}/pay`} className="font-semibold underline">Go to payment</Link>
            </Alert>
          )}
          <DeliveryCodeCard code={order.deliveryCode} />

          <section className="card p-5">
            <h2 className="mb-5 font-semibold">Order tracking</h2>
            <OrderTimeline order={order} />
          </section>

          {(order.pharmacy || order.delivery?.rider) && (
            <section className="card grid gap-4 p-5 sm:grid-cols-2">
              {order.pharmacy && (
                <div className="flex gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Store className="size-5" /></span>
                  <div>
                    <p className="text-xs text-ink-500">Pharmacy</p>
                    <p className="text-sm font-semibold">{order.pharmacy.name}</p>
                    {order.pharmacy.phone && <a href={`tel:${order.pharmacy.phone}`} className="flex items-center gap-1 text-xs text-brand-700"><Phone className="size-3" /> {order.pharmacy.phone}</a>}
                  </div>
                </div>
              )}
              {order.delivery?.rider && (
                <div className="flex gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Bike className="size-5" /></span>
                  <div>
                    <p className="text-xs text-ink-500">Rider</p>
                    <p className="text-sm font-semibold">{order.delivery.rider.name}</p>
                    <a href={`tel:${order.delivery.rider.phone}`} className="flex items-center gap-1 text-xs text-brand-700"><Phone className="size-3" /> {order.delivery.rider.phone}</a>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Items</h2>
            <ul className="divide-y divide-ink-100 text-sm">
              {order.items.map((i) => (
                <li key={i.medicineId} className="flex justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-medium">{i.name}</p>
                    <p className="text-xs text-ink-500">{i.packSize} · {i.quantity} × {formatINR(i.unitPrice)}</p>
                  </div>
                  <span className="tabular-nums">{formatINR(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <h2 className="mb-4 font-semibold">Bill details</h2>
            <BillBreakdown pricing={order.pricing} />
            <div className="mt-4 rounded-xl bg-ink-50 p-3 text-sm">
              <p className="font-medium">{PAYMENT_LABEL[order.payment.method]}</p>
              <p className="text-xs text-ink-500">
                {PAYMENT_STATUS_LABEL[order.payment.status]}
                {order.payment.demoTxnRef ? ` · ${order.payment.demoTxnRef}` : ''}
              </p>
            </div>
          </div>
          <div className="card p-5 text-sm">
            <h2 className="mb-1 font-semibold">Delivery address</h2>
            <p>{order.deliveryAddress.fullName} · {order.deliveryAddress.phone}</p>
            <p className="text-ink-500">{oneLineAddress(order.deliveryAddress)}</p>
          </div>
          {order.requiresPrescription && !TERMINAL.includes(order.status) && (
            <Alert tone="info" icon={FileText} title="Prescription required">
              Keep your prescription ready — the rider will check it at delivery.
            </Alert>
          )}
          {order.review && (
            <div className="card p-5 text-sm">
              <p className="font-semibold">Your review</p>
              <p className="mt-1 flex">{Array.from({ length: order.review.rating }, (_, i) => <Star key={i} className="size-4 fill-amber-400 text-amber-400" />)}</p>
              {order.review.comment && <p className="mt-1 text-ink-500">“{order.review.comment}”</p>}
            </div>
          )}
          <div className="space-y-2">
            {order.canReview && <Button block icon={Star} onClick={() => setReviewing(true)}>Rate this order</Button>}
            {TERMINAL.includes(order.status) && <Button block variant="secondary" icon={RotateCcw} loading={busy} onClick={reorder}>Reorder</Button>}
            {order.canCancel && <Button block variant="danger" onClick={() => setConfirmCancel(true)}>Cancel order</Button>}
            {!order.canCancel && !TERMINAL.includes(order.status) && order.status !== 'DELIVERY_FAILED' && (
              <p className="text-center text-xs text-ink-500">The pharmacy has accepted this order, so it can no longer be cancelled here. Contact support for help.</p>
            )}
          </div>
        </aside>
      </div>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Cancel this order?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmCancel(false)}>Keep order</Button>
            <Button variant="danger" loading={busy} onClick={cancel}>Yes, cancel</Button>
          </div>
        }
      >
        <p className="text-sm text-ink-700">
          {order.payment.method === 'COD' ? 'Your order will be cancelled.' : 'Your order will be cancelled and you will not be charged.'}
        </p>
      </Modal>
      {reviewing && (
        <ReviewModal
          order={order}
          open
          onClose={() => setReviewing(false)}
          onDone={() => {
            setReviewing(false);
            reload({ silent: true });
          }}
        />
      )}
    </div>
  );
}
