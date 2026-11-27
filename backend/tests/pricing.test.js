import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBill, round2 } from '../utils/pricing.js';
import { istDateKey, generateDeliveryCode } from '../utils/orderNumber.js';

const cfg = { deliveryFee: 25, freeDeliveryAbove: 499 };

describe('computeBill', () => {
  test('charges delivery at exactly ₹499 and waives it above', () => {
    const at = computeBill([{ unitMrp: 520, unitPrice: 499, quantity: 1 }], cfg).pricing;
    assert.equal(at.deliveryFee, 25);
    assert.equal(at.grandTotal, 524);
    assert.equal(at.totalSavings, 21);

    const above = computeBill([{ unitMrp: 520, unitPrice: 499.01, quantity: 1 }], cfg).pricing;
    assert.equal(above.deliveryFee, 0);
    assert.equal(above.deliveryFeeWaived, true);
    assert.equal(above.grandTotal, 499.01);
    assert.equal(above.totalSavings, round2(520 - 499.01 + 25), 'waived fee counts as savings');
  });

  test('no GST is added on top (prices are inclusive)', () => {
    const { pricing } = computeBill([{ unitMrp: 34, unitPrice: 30.5, quantity: 3 }], cfg);
    assert.equal(pricing.subtotal, 91.5);
    assert.equal(pricing.subtotalMrp, 102);
    assert.equal(pricing.itemDiscount, 10.5);
    assert.equal(pricing.grandTotal, 116.5);
    assert.equal(pricing.taxInclusive, true);
  });

  test('avoids floating point drift', () => {
    const { pricing } = computeBill([{ unitMrp: 0.3, unitPrice: 0.1, quantity: 3 }], cfg);
    assert.equal(pricing.subtotal, 0.3);
  });

  test('snapshots the config used', () => {
    assert.deepEqual(computeBill([{ unitMrp: 1, unitPrice: 1, quantity: 1 }], cfg).pricing.config, cfg);
  });
});

describe('order helpers', () => {
  test('IST date key rolls over at Indian midnight', () => {
    assert.equal(istDateKey(new Date('2026-11-27T18:29:59Z')), '261127');
    assert.equal(istDateKey(new Date('2026-11-27T18:30:00Z')), '261128');
  });

  test('delivery codes are always 4 digits', () => {
    for (let i = 0; i < 500; i++) assert.match(generateDeliveryCode(), /^\d{4}$/);
  });
});
