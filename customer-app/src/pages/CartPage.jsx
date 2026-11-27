import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, MapPin, ShoppingBag, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useConfig } from '../context/ConfigContext.jsx';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useQuote } from '../hooks/useQuote.js';
import { BillBreakdown, discontinuedIds, estimateBill, ISSUE_LABEL, QuoteIssues } from '../components/cart/index.jsx';
import { MedicineThumb, RxBadge } from '../components/catalog/index.jsx';
import { LocationPicker } from '../components/layout/LocationPicker.jsx';
import { Alert, Badge, Button, EmptyState, PageHeader, Price, QuantityStepper } from '../components/ui/index.jsx';
import { formatINR, oneLineAddress, pluralize } from '../utils/format.js';

function DeliverTo({ onChange }) {
  const { isAuthenticated } = useAuth();
  const { selectedAddress, pincode, addresses } = useDeliveryLocation();
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <MapPin className="mt-0.5 size-5 shrink-0 text-brand-600" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Deliver to</p>
            {selectedAddress ? (
              <>
                <p className="mt-0.5 text-sm text-ink-900">
                  {selectedAddress.fullName} · {selectedAddress.label}
                </p>
                <p className="text-sm text-ink-500">{oneLineAddress(selectedAddress)}</p>
              </>
            ) : (
              <p className="mt-0.5 text-sm text-ink-500">
                {pincode ? `Pincode ${pincode}` : 'No delivery location selected'}
                {isAuthenticated && addresses.length === 0 && ' — add an address to check out'}
              </p>
            )}
          </div>
        </div>
        {isAuthenticated && addresses.length === 0 ? (
          <Button size="sm" variant="soft" to="/account/addresses?new=1&back=/cart">Add</Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={onChange}>Change</Button>
        )}
      </div>
    </div>
  );
}

/** Cart + transparent billing. Signed-in customers get a live server quote. */
export default function CartPage() {
  const { isAuthenticated } = useAuth();
  const { items, count, setQuantity, remove, clear, maxQtyPerItem } = useCart();
  const config = useConfig();
  const { selectedAddress, pincode } = useDeliveryLocation();
  const { quote, loading, error } = useQuote({ addressId: selectedAddress?.id, pincode });
  const [pickerOpen, setPickerOpen] = useState(false);
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="container-page py-10">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          message="Search for medicines or start from one of our essentials collections."
          action={<Button to="/search">Browse medicines</Button>}
        />
      </div>
    );
  }

  const gone = discontinuedIds(quote);
  const lineIssue = (id) => (gone.includes(id) ? { issue: 'DISCONTINUED' } : quote?.items.find((q) => q.medicineId === id));
  const pricing = quote?.pricing ?? estimateBill(items, config);
  const canCheckout = isAuthenticated && quote?.fulfillable && selectedAddress && !loading;

  return (
    <div className="container-page py-8">
      <PageHeader
        title="Cart & billing"
        subtitle={pluralize(count, 'item')}
        action={
          <Button variant="ghost" size="sm" icon={Trash2} onClick={clear}>
            Clear cart
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <DeliverTo onChange={() => setPickerOpen(true)} />

          <div className="card divide-y divide-ink-100">
            {items.map((l) => {
              const q = lineIssue(l.medicineId);
              const max = q?.availableQuantity ? Math.min(maxQtyPerItem, Math.max(q.availableQuantity, 1)) : maxQtyPerItem;
              return (
                <div key={l.medicineId} className="flex gap-4 p-4">
                  <Link to={`/medicine/${l.slug}`}>
                    <MedicineThumb medicine={{ form: l.form, category: { slug: l.categorySlug } }} className="size-20 shrink-0" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/medicine/${l.slug}`} className="line-clamp-2 text-sm font-semibold hover:text-brand-700">
                          {l.name}
                        </Link>
                        <p className="text-xs text-ink-500">{l.packSize}</p>
                      </div>
                      <button onClick={() => remove(l.medicineId)} className="rounded-lg p-1.5 text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${l.name}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {l.requiresPrescription && <RxBadge />}
                      {q?.issue && (
                        <Badge tone="red">
                          {q.issue === 'INSUFFICIENT_QUANTITY' ? `Only ${q.availableQuantity} available nearby` : ISSUE_LABEL[q.issue] ?? 'Unavailable'}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <Price price={l.unitPrice} mrp={l.unitMrp} size="sm" />
                        <p className="text-xs text-ink-500">
                          {l.quantity} × {formatINR(l.unitPrice)} = <span className="font-semibold text-ink-900">{formatINR(l.unitPrice * l.quantity)}</span>
                        </p>
                      </div>
                      <QuantityStepper size="sm" value={l.quantity} max={max} onChange={(v) => setQuantity(l.medicineId, v)} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Bill details</h2>
              {loading && <Loader2 className="size-4 animate-spin text-brand-600" />}
            </div>
            <BillBreakdown pricing={pricing} estimate={!quote} freeDeliveryAbove={config.freeDeliveryAbove} />
          </div>

          {error && <Alert tone="error">{error}</Alert>}
          <QuoteIssues quote={quote} onRemove={(ids) => ids.forEach(remove)} />
          {quote?.issues?.some((i) => i.code === 'NOT_AVAILABLE_TOGETHER') && (
            <p className="text-xs text-ink-500">MediRush delivers each order from a single pharmacy, so all items must be available at one store.</p>
          )}

          {isAuthenticated ? (
            <Button block size="lg" disabled={!canCheckout} onClick={() => navigate('/checkout')}>
              {quote?.fulfillable ? `Proceed to checkout · ${formatINR(pricing.grandTotal)}` : 'Proceed to checkout'}
            </Button>
          ) : (
            <>
              <Alert tone="neutral">Prices shown are estimates. Log in to check availability at pharmacies near you.</Alert>
              <Button block size="lg" to="/login?next=/cart">
                Log in to checkout
              </Button>
            </>
          )}
        </aside>
      </div>
      <LocationPicker open={pickerOpen} onClose={() => setPickerOpen(false)} />
    </div>
  );
}
