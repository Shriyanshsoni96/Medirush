import { AlertCircle, BadgePercent, FileText } from 'lucide-react';
import { Alert } from '../ui/index.jsx';
import { formatINR } from '../../utils/format.js';

/** Transparent bill: MRP total, discount, subtotal, delivery, GST-included note, grand total, savings. */
export function BillBreakdown({ pricing, estimate = false, freeDeliveryAbove }) {
  if (!pricing) return null;
  const Row = ({ label, value, className = '' }) => (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  // Free delivery applies when the subtotal is strictly above the threshold.
  const needed = freeDeliveryAbove != null && !pricing.deliveryFeeWaived ? Math.max(0, freeDeliveryAbove - pricing.subtotal) : 0;

  return (
    <div>
      <dl className="space-y-2.5 text-sm text-ink-700">
        <Row label="Total MRP" value={formatINR(pricing.subtotalMrp)} />
        {pricing.itemDiscount > 0 && <Row label="Discount on MRP" value={`− ${formatINR(pricing.itemDiscount)}`} className="text-brand-700" />}
        <Row label="Item subtotal" value={formatINR(pricing.subtotal)} />
        <Row
          label="Delivery charges"
          value={
            pricing.deliveryFeeWaived ? (
              <span>
                {pricing.config?.deliveryFee > 0 && (
                  <span className="mr-1.5 text-ink-500 line-through">{formatINR(pricing.config.deliveryFee)}</span>
                )}
                <span className="font-semibold text-brand-700">FREE</span>
              </span>
            ) : (
              formatINR(pricing.deliveryFee)
            )
          }
        />
        <Row label="Taxes" value={<span className="text-ink-500">GST included</span>} />
        <div className="border-t border-dashed border-ink-300 pt-3">
          <Row label={<span className="text-base font-bold text-ink-900">{estimate ? 'Estimated total' : 'Grand total'}</span>} value={<span className="text-base font-bold text-ink-900">{formatINR(pricing.grandTotal)}</span>} />
        </div>
      </dl>
      {pricing.totalSavings > 0 && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-800">
          <BadgePercent className="size-4" /> You save {formatINR(pricing.totalSavings)} on this order
        </p>
      )}
      {pricing.subtotal > 0 && !pricing.deliveryFeeWaived && needed >= 0 && freeDeliveryAbove != null && (
        <p className="mt-2 text-xs text-ink-500">Add items worth over {formatINR(needed)} more for free delivery.</p>
      )}
    </div>
  );
}

/** Client-side estimate (guests / before the quote returns). The server quote always wins. */
export function estimateBill(items, { deliveryFee, freeDeliveryAbove }) {
  const r = (n) => Math.round(n * 100) / 100;
  const subtotalMrp = r(items.reduce((s, l) => s + l.unitMrp * l.quantity, 0));
  const subtotal = r(items.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const waived = subtotal > freeDeliveryAbove;
  const fee = waived ? 0 : deliveryFee;
  return {
    subtotalMrp,
    itemDiscount: r(subtotalMrp - subtotal),
    subtotal,
    deliveryFee: fee,
    deliveryFeeWaived: waived,
    totalSavings: r(subtotalMrp - subtotal + (waived ? deliveryFee : 0)),
    grandTotal: r(subtotal + fee),
    config: { deliveryFee, freeDeliveryAbove },
  };
}

/** Medicine ids the server says are no longer sold (excluded from quote.items). */
export const discontinuedIds = (quote) =>
  (quote?.issues ?? []).filter((i) => i.code === 'DISCONTINUED' && i.medicineId).map((i) => i.medicineId);

/**
 * Quote issues (out of stock, not together, closed, ...) with plain-language messages.
 * Pass `onRemove(ids)` to offer one-click removal of items that are no longer sold.
 */
export function QuoteIssues({ quote, onRemove }) {
  if (!quote) return null;
  const gone = discontinuedIds(quote);
  return (
    <div className="space-y-2">
      {quote.issues.map((issue, i) => (
        <Alert key={i} tone={issue.code === 'NO_PHARMACY_ONLINE' ? 'warning' : 'error'} icon={AlertCircle}>
          {issue.message}
        </Alert>
      ))}
      {gone.length > 0 && onRemove && (
        <button onClick={() => onRemove(gone)} className="w-full rounded-xl border border-red-200 bg-white py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">
          Remove {gone.length === 1 ? 'unavailable item' : `${gone.length} unavailable items`}
        </button>
      )}
      {quote.rxNotice && (
        <Alert tone="info" icon={FileText} title="Prescription required">
          {quote.rxNotice}
        </Alert>
      )}
    </div>
  );
}

export const ISSUE_LABEL = {
  OUT_OF_STOCK: 'Not available nearby',
  INSUFFICIENT_QUANTITY: 'Reduce quantity',
  DISCONTINUED: 'No longer sold',
};
