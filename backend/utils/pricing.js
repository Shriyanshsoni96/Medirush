/** Money helpers. Amounts are rupees as Numbers, always rounded to 2 decimals (paise). */
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Pure bill calculation. Prices are GST-inclusive, so no tax is added on top.
 *
 * @param {Array<{ unitMrp:number, unitPrice:number, quantity:number }>} lines
 * @param {{ deliveryFee:number, freeDeliveryAbove:number }} config
 */
export function computeBill(lines, { deliveryFee, freeDeliveryAbove }) {
  let subtotalMrp = 0;
  let subtotal = 0;
  const priced = lines.map((l) => {
    const lineMrp = round2(l.unitMrp * l.quantity);
    const lineTotal = round2(l.unitPrice * l.quantity);
    subtotalMrp += lineMrp;
    subtotal += lineTotal;
    return { ...l, lineMrp, lineTotal };
  });

  subtotalMrp = round2(subtotalMrp);
  subtotal = round2(subtotal);
  const itemDiscount = round2(subtotalMrp - subtotal);
  const deliveryFeeWaived = subtotal > freeDeliveryAbove;
  const fee = deliveryFeeWaived ? 0 : deliveryFee;

  return {
    lines: priced,
    pricing: {
      subtotalMrp,
      itemDiscount,
      subtotal,
      deliveryFee: fee,
      deliveryFeeWaived,
      totalSavings: round2(itemDiscount + (deliveryFeeWaived ? deliveryFee : 0)),
      grandTotal: round2(subtotal + fee),
      taxInclusive: true,
      config: { deliveryFee, freeDeliveryAbove },
    },
  };
}
