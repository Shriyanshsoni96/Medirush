import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Banknote, CheckCircle2, CreditCard, Loader2, Plus, Smartphone } from 'lucide-react';
import { orderApi } from '../api/index.js';
import { errorCode, errorMessage } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useConfig } from '../context/ConfigContext.jsx';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useQuote } from '../hooks/useQuote.js';
import { AddressForm } from '../components/address/AddressForm.jsx';
import { BillBreakdown, discontinuedIds, QuoteIssues } from '../components/cart/index.jsx';
import { Alert, Badge, Button, Modal, PageHeader } from '../components/ui/index.jsx';
import { formatINR, oneLineAddress } from '../utils/format.js';

const METHODS = [
  { id: 'COD', icon: Banknote, title: 'Cash on Delivery', text: 'Pay the rider in cash when your order arrives.' },
  { id: 'ONLINE', icon: Smartphone, title: 'Online Payment', text: 'UPI / net banking — simulated for this demo.', demo: true },
  { id: 'CARD', icon: CreditCard, title: 'Debit / Credit Card', text: 'Simulated card payment. No card details are collected.', demo: true },
];

export default function CheckoutPage() {
  const { items, clear, remove } = useCart();
  const config = useConfig();
  const toast = useToast();
  const navigate = useNavigate();
  const { addresses, selectedAddress, selectAddress, refreshAddresses } = useDeliveryLocation();
  const [method, setMethod] = useState('COD');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState(null);
  const [adding, setAdding] = useState(false);
  const { quote, loading, error, refresh } = useQuote({ addressId: selectedAddress?.id });

  useEffect(() => setPlaceError(null), [selectedAddress?.id, method]);

  if (items.length === 0 && !placing) return <Navigate to="/cart" replace />;

  const place = async () => {
    setPlacing(true);
    setPlaceError(null);
    try {
      const order = await orderApi.place({
        items: items.map((l) => ({ medicineId: l.medicineId, quantity: l.quantity })),
        addressId: selectedAddress.id,
        paymentMethod: method,
      });
      clear();
      navigate(method === 'COD' ? `/orders/${order.id}/confirmation` : `/orders/${order.id}/pay`, { replace: true });
    } catch (err) {
      if (errorCode(err) === 'CART_NOT_FULFILLABLE') {
        setPlaceError('Stock changed while you were checking out. Please review the items below.');
        refresh();
      } else {
        setPlaceError(errorMessage(err));
        toast.error(errorMessage(err));
      }
      setPlacing(false);
    }
  };

  return (
    <div className="container-page py-8">
      <PageHeader title="Checkout" subtitle="Review your address and choose how to pay." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* 1. Address */}
          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">1. Delivery address</h2>
              <Button size="sm" variant="soft" icon={Plus} onClick={() => setAdding(true)}>
                New address
              </Button>
            </div>
            {addresses.length === 0 ? (
              <Alert tone="warning">Add a delivery address to continue.</Alert>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => {
                  const active = selectedAddress?.id === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => selectAddress(a)}
                      className={`relative rounded-xl border p-4 text-left transition ${active ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-ink-100 hover:border-ink-300'}`}
                    >
                      {active && <CheckCircle2 className="absolute right-3 top-3 size-5 text-brand-600" />}
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{a.label}</span>
                        {a.isServiceable === false && <Badge tone="amber">Not serviceable</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-ink-900">{a.fullName} · {a.phone}</p>
                      <p className="mt-0.5 text-sm text-ink-500">{oneLineAddress(a)}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Payment */}
          <section className="card p-5">
            <h2 className="mb-4 text-lg font-semibold">2. Payment method</h2>
            <div className="space-y-3" role="radiogroup" aria-label="Payment method">
              {METHODS.map((m) => {
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMethod(m.id)}
                    className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${active ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-ink-100 hover:border-ink-300'}`}
                  >
                    <span className={`flex size-11 items-center justify-center rounded-xl ${active ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700'}`}>
                      <m.icon className="size-5" />
                    </span>
                    <div className="flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        {m.title} {m.demo && <Badge tone="amber">Demo</Badge>}
                      </p>
                      <p className="text-xs text-ink-500">{m.text}</p>
                    </div>
                    <span className={`size-5 rounded-full border-2 ${active ? 'border-[6px] border-brand-600' : 'border-ink-300'}`} />
                  </button>
                );
              })}
            </div>
            {method !== 'COD' && (
              <p className="mt-3 text-xs text-ink-500">
                This is a demo transaction. You’ll be charged only after a pharmacy accepts your order — if no pharmacy can, you won’t be charged.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Order summary</h2>
              {loading && <Loader2 className="size-4 animate-spin text-brand-600" />}
            </div>
            <ul className="mb-4 space-y-2 border-b border-ink-100 pb-4 text-sm">
              {/* Built from the cart so every line shows; server prices replace display prices when available. */}
              {items.map((l) => {
                const q = quote?.items.find((x) => x.medicineId === l.medicineId);
                const unavailable = discontinuedIds(quote).includes(l.medicineId);
                return (
                  <li key={l.medicineId} className={`flex justify-between gap-3 ${unavailable ? 'text-red-600 line-through' : ''}`}>
                    <span className={`min-w-0 truncate ${unavailable ? '' : 'text-ink-700'}`}>
                      {l.quantity} × {l.name}
                    </span>
                    <span className="shrink-0 tabular-nums">{formatINR(q?.lineTotal ?? l.unitPrice * l.quantity)}</span>
                  </li>
                );
              })}
            </ul>
            {quote && <BillBreakdown pricing={quote.pricing} freeDeliveryAbove={config.freeDeliveryAbove} />}
          </div>
          {error && <Alert tone="error">{error}</Alert>}
          {placeError && <Alert tone="error">{placeError}</Alert>}
          <QuoteIssues quote={quote} onRemove={(ids) => ids.forEach(remove)} />
          <Button block size="lg" loading={placing} disabled={!quote?.fulfillable || loading || !selectedAddress} onClick={place}>
            {method === 'COD' ? 'Place order' : 'Continue to payment'}
            {quote?.fulfillable && ` · ${formatINR(quote.pricing.grandTotal)}`}
          </Button>
          <p className="text-center text-xs text-ink-500">By placing the order you agree that MediRush delivers from licensed local pharmacies.</p>
        </aside>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add delivery address" size="lg">
        <AddressForm
          onCancel={() => setAdding(false)}
          onSaved={async (a) => {
            await refreshAddresses();
            selectAddress(a);
            setAdding(false);
          }}
        />
      </Modal>
    </div>
  );
}
