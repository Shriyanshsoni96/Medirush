import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { stopTestApp } from './helpers.js';
import { setupOrderWorld } from './orderFixture.js';

let w;
before(async () => {
  w = await setupOrderWorld();
});
after(stopTestApp);

const offers = (p) => w.request().get(w.api('/pharmacy/offers')).set(p.h);
const accept = (p, id) => w.request().post(w.api(`/pharmacy/offers/${id}/accept`)).set(p.h);
const reject = (p, id) => w.request().post(w.api(`/pharmacy/offers/${id}/reject`)).set(p.h);
const advance = (p, id, status) => w.request().patch(w.api(`/pharmacy/orders/${id}/status`)).set(p.h).send({ status });

describe('COD order: placement → acceptance → preparation → ready for pickup', () => {
  test('full pharmacy workflow', async () => {
    const placed = await w.place([w.item('dolo-650-tablet', 2), w.item('vicks-vaporub')]);
    assert.equal(placed.status, 201);
    const o = placed.body.data;
    assert.match(o.orderNumber, /^MR-\d{6}-\d{5}$/);
    assert.equal(o.status, 'PHARMACY_NOTIFIED');
    assert.equal(o.payment.method, 'COD');
    assert.equal(o.payment.status, 'PENDING');
    assert.equal(o.pricing.grandTotal, 236);
    assert.equal(o.canCancel, true);
    assert.equal(o.deliveryCode, undefined, 'code hidden until ready');
    assert.equal(o.pharmacy, null);

    const { holder, other } = await w.holder(o.id);
    assert.ok(holder, 'exactly one pharmacy holds the offer');

    // Holder sees the offer with a countdown and no customer phone; the other sees nothing.
    const mine = (await offers(holder)).body.data;
    assert.equal(mine.length, 1);
    assert.ok(mine[0].offer.secondsLeft > 400 && mine[0].offer.secondsLeft <= 420);
    assert.equal(mine[0].customer.phone, undefined);
    assert.equal(mine[0].deliveryAddress.line1, undefined);
    assert.equal(mine[0].items[0].pharmacyUnitPrice, undefined);
    assert.equal((await offers(other)).body.data.length, 0);
    assert.equal((await accept(other, o.id)).status, 409, 'non-holder cannot accept');

    const before = await w.stock(holder.id, 'dolo-650-tablet');
    const acc = await accept(holder, o.id);
    assert.equal(acc.status, 200);
    assert.equal(acc.body.data.status, 'PHARMACY_ACCEPTED');
    assert.ok(acc.body.data.customer.phone, 'contact details after acceptance');
    assert.ok(acc.body.data.items[0].pharmacyUnitPrice > 0, 'internal cost price recorded');
    assert.equal(await w.stock(holder.id, 'dolo-650-tablet'), before - 2, 'stock deducted on acceptance');

    // Customer can no longer cancel.
    const cancel = await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.customer);
    assert.equal(cancel.status, 409);
    assert.equal(cancel.body.error.code, 'CANCEL_NOT_ALLOWED');

    // Steps can't be skipped; only the owning pharmacy may advance.
    assert.equal((await advance(holder, o.id, 'PACKED')).status, 422);
    assert.equal((await advance(other, o.id, 'PREPARING')).status, 404);
    assert.equal((await advance(holder, o.id, 'PREPARING')).body.data.status, 'PREPARING');
    assert.equal((await advance(holder, o.id, 'PACKED')).body.data.status, 'PACKED');

    const midway = (await w.getOrder(o.id)).body.data;
    assert.equal(midway.statusLabel, 'Preparing Order · Packed');
    assert.equal(midway.deliveryCode, undefined);

    const ready = await advance(holder, o.id, 'READY_FOR_PICKUP');
    assert.equal(ready.body.data.status, 'READY_FOR_PICKUP');
    assert.equal(ready.body.data.delivery.searchingForRider, true, 'pharmacy sees "Searching for rider"');

    // Delivery request opened with snapshots and COD amount.
    const delivery = await w.M.Delivery.findOne({ order: o.id }).lean();
    assert.equal(delivery.status, 'SEARCHING');
    assert.equal(delivery.rider, null);
    assert.equal(delivery.codAmount, 236);
    assert.equal(delivery.riderFee, 25);
    assert.equal(delivery.customerName, 'Aarav Mehta');

    // Customer now sees the code, timeline and pharmacy; the pharmacy never sees the code.
    const view = (await w.getOrder(o.id)).body.data;
    assert.match(view.deliveryCode, /^\d{4}$/);
    assert.equal(view.pharmacy.name.length > 0, true);
    const states = Object.fromEntries(view.timeline.map((t) => [t.key, t.state]));
    assert.equal(states.PLACED, 'done');
    assert.equal(states.PREPARING, 'done');
    assert.equal(states.READY_FOR_PICKUP, 'current');
    assert.equal(states.DELIVERED, 'upcoming');

    const pharmacyView = await w.request().get(w.api(`/pharmacy/orders/${o.id}`)).set(holder.h);
    assert.equal(JSON.stringify(pharmacyView.body).includes(`"${view.deliveryCode}"`), false);
    const readyTab = (await w.request().get(w.api('/pharmacy/orders?tab=ready')).set(holder.h)).body.data;
    assert.ok(readyTab.items.some((x) => x.id === o.id));

    // Customer got notifications along the way.
    const notes = (await w.request().get(w.api('/notifications')).set(w.customer)).body.data.items;
    assert.ok(notes.filter((n) => n.orderId === o.id).length >= 4);
  });
});

describe('sequential dispatch', () => {
  test('reject → next pharmacy → reject → cancelled, never charged, customer notified', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    const first = await w.holder(o.id);
    assert.equal((await reject(first.holder, o.id)).status, 200);

    const second = await w.holder(o.id);
    assert.equal(second.holder.id, first.other.id, 'offer moved to the other pharmacy');
    assert.equal((await reject(second.holder, o.id)).status, 200);

    const final = (await w.getOrder(o.id)).body.data;
    assert.equal(final.status, 'CANCELLED');
    assert.equal(final.cancellation.reason, 'NO_PHARMACY_AVAILABLE');
    assert.match(final.cancellation.message, /not been charged/);
    assert.equal(final.payment.status, 'VOIDED');

    const dbo = await w.M.Order.findById(o.id).lean();
    assert.deepEqual(dbo.dispatch.attempts.map((a) => a.outcome), ['REJECTED', 'REJECTED']);
    const rejectedTab = (await w.request().get(w.api('/pharmacy/orders?tab=rejected')).set(first.holder.h)).body.data;
    assert.ok(rejectedTab.items.some((x) => x.id === o.id));

    const notes = (await w.request().get(w.api('/notifications?unreadOnly=true')).set(w.customer)).body.data.items;
    assert.ok(notes.some((n) => n.orderId === o.id && /cancelled/i.test(n.title)));
  });

  test('offer expiry moves the order on; job is idempotent; expired holder cannot accept', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    const first = await w.holder(o.id);
    await w.M.Order.updateOne({ _id: o.id }, { 'dispatch.currentOffer.expiresAt': new Date(Date.now() - 1000) });

    assert.equal((await accept(first.holder, o.id)).status, 409, 'expired offer cannot be accepted');
    assert.equal((await offers(first.holder)).body.data.length, 0, 'expired offer hidden');

    const { expireStaleOffers } = await import('../services/dispatch.service.js');
    assert.equal(await expireStaleOffers(), 1);
    assert.equal(await expireStaleOffers(), 0, 'second run is a no-op');

    const next = await w.holder(o.id);
    assert.equal(next.holder.id, first.other.id);
    assert.equal(next.order.dispatch.attempts[0].outcome, 'EXPIRED');
    await reject(next.holder, o.id); // clean up
  });

  test('pharmacy going offline releases its offer immediately', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    const first = await w.holder(o.id);
    await w.request().patch(w.api('/pharmacy/me/availability')).set(first.holder.h).send({ isOnline: false });
    try {
      const next = await w.holder(o.id);
      assert.equal(next.holder.id, first.other.id);
      assert.equal(next.order.dispatch.attempts[0].outcome, 'RELEASED');
      await reject(next.holder, o.id);
    } finally {
      await w.request().patch(w.api('/pharmacy/me/availability')).set(first.holder.h).send({ isOnline: true });
    }
  });

  test('a pharmacy that became ineligible is SKIPPED when its turn comes', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    const first = await w.holder(o.id);
    // The second pharmacy goes offline while not holding the offer.
    await w.M.Pharmacy.updateOne({ _id: first.other.id }, { isOnline: false });
    try {
      await reject(first.holder, o.id);
      const dbo = await w.M.Order.findById(o.id).lean();
      assert.equal(dbo.status, 'CANCELLED');
      assert.deepEqual(dbo.dispatch.attempts.map((a) => a.outcome), ['REJECTED', 'SKIPPED']);
    } finally {
      await w.M.Pharmacy.updateOne({ _id: first.other.id }, { isOnline: true });
    }
  });

  test('stock changed before accepting → rolled back, passed to next pharmacy', async () => {
    const o = (await w.place([w.item('dolo-650-tablet', 3), w.item('vicks-vaporub')])).body.data;
    const { holder, other } = await w.holder(o.id);
    const vicksBefore = await w.stock(holder.id, 'vicks-vaporub');
    await w.M.Inventory.updateOne({ pharmacy: holder.id, medicine: w.med['dolo-650-tablet'] }, { stock: 2 });

    const res = await accept(holder, o.id);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'STOCK_CHANGED');
    assert.equal(await w.stock(holder.id, 'dolo-650-tablet'), 2, 'nothing deducted');
    assert.equal(await w.stock(holder.id, 'vicks-vaporub'), vicksBefore, 'partial deduction rolled back');

    const next = await w.holder(o.id);
    assert.equal(next.holder.id, other.id);
    await w.M.Inventory.updateOne({ pharmacy: holder.id, medicine: w.med['dolo-650-tablet'] }, { stock: 50 });
    await reject(next.holder, o.id);
  });
});

describe('demo payments', () => {
  test('online payment: nothing dispatched until paid; failure → retry → success → captured on accept', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')], 'ONLINE')).body.data;
    assert.equal(o.status, 'PENDING_PAYMENT');
    assert.equal(o.payment.isDemo, true);
    assert.ok(o.paymentExpiresAt);
    assert.equal((await w.holder(o.id)).holder, null, 'no pharmacy offered yet');

    const fail = await w.request().post(w.api(`/orders/${o.id}/payment/demo`)).set(w.customer).send({ outcome: 'failure' });
    assert.equal(fail.body.data.payment.status, 'FAILED');
    assert.equal(fail.body.data.status, 'PENDING_PAYMENT');

    // Card-like fields are ignored, never stored.
    const ok = await w.request()
      .post(w.api(`/orders/${o.id}/payment/demo`))
      .set(w.customer)
      .send({ outcome: 'success', cardNumber: '4111111111111111', cvv: '123' });
    assert.equal(ok.body.data.payment.status, 'AUTHORIZED');
    assert.match(ok.body.data.payment.demoTxnRef, /^DEMO-/);
    assert.equal(ok.body.data.status, 'PHARMACY_NOTIFIED');
    const raw = JSON.stringify(await w.M.Order.findById(o.id).lean());
    assert.equal(raw.includes('4111'), false);

    const again = await w.request().post(w.api(`/orders/${o.id}/payment/demo`)).set(w.customer).send({ outcome: 'success' });
    assert.equal(again.status, 409, 'cannot pay twice');

    const { holder } = await w.holder(o.id);
    await accept(holder, o.id);
    assert.equal((await w.getOrder(o.id)).body.data.payment.status, 'PAID');
  });

  test('prepaid order cancelled before acceptance is voided (not charged)', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')], 'CARD')).body.data;
    await w.request().post(w.api(`/orders/${o.id}/payment/demo`)).set(w.customer).send({ outcome: 'success' });
    const res = await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.customer);
    assert.equal(res.body.data.status, 'CANCELLED');
    assert.equal(res.body.data.payment.status, 'VOIDED');
    assert.equal((await w.holder(o.id)).holder, null, 'offer withdrawn');
  });

  test('switch an unpaid online order to cash on delivery', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')], 'ONLINE')).body.data;
    const res = await w.request().post(w.api(`/orders/${o.id}/payment/switch-to-cod`)).set(w.customer);
    assert.equal(res.body.data.payment.method, 'COD');
    assert.equal(res.body.data.status, 'PHARMACY_NOTIFIED');
    await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.customer);
  });

  test('unpaid orders expire via the job', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')], 'ONLINE')).body.data;
    await w.M.Order.updateOne({ _id: o.id }, { paymentExpiresAt: new Date(Date.now() - 1000) });
    const { expireUnpaidOrders } = await import('../services/order.service.js');
    assert.equal(await expireUnpaidOrders(), 1);
    const view = (await w.getOrder(o.id)).body.data;
    assert.equal(view.status, 'CANCELLED');
    assert.equal(view.cancellation.reason, 'PAYMENT_TIMEOUT');
    assert.equal(view.payment.status, 'VOIDED');
  });

  test('demo payment on a COD order is rejected', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    const res = await w.request().post(w.api(`/orders/${o.id}/payment/demo`)).set(w.customer).send({ outcome: 'success' });
    assert.equal(res.status, 400);
    await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.customer);
  });
});

describe('placement guards & access control', () => {
  test('unfulfillable cart cannot be placed', async () => {
    await w.M.Inventory.updateMany({ medicine: w.med['volini-pain-relief-spray'] }, { stock: 0 });
    const blocked = await w.place([w.item('volini-pain-relief-spray')]);
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.error.code, 'CART_NOT_FULFILLABLE');
    assert.equal(blocked.body.error.details.issues[0].code, 'OUT_OF_STOCK');
    await w.M.Inventory.updateMany({ medicine: w.med['volini-pain-relief-spray'] }, { stock: 20 });
  });

  test("customers can't see each other's orders; other roles can't use customer order routes", async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    assert.equal((await w.getOrder(o.id, w.otherCustomer)).status, 404);
    assert.equal((await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.otherCustomer)).status, 404);
    assert.equal((await w.getOrder(o.id, w.sanjeevani.h)).status, 403);
    assert.equal((await w.request().get(w.api('/pharmacy/offers')).set(w.riderH)).status, 403);
    await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.customer);
  });

  test('order history: active vs past', async () => {
    const all = (await w.request().get(w.api('/orders/my?limit=50')).set(w.customer)).body.data;
    const active = (await w.request().get(w.api('/orders/my?scope=active&limit=50')).set(w.customer)).body.data;
    const past = (await w.request().get(w.api('/orders/my?scope=past&limit=50')).set(w.customer)).body.data;
    assert.equal(active.total + past.total, all.total);
    assert.ok(past.items.some((o) => o.status === 'DELIVERED'), 'seeded history present');
    assert.ok(all.items.every((o) => o.deliveryCode === undefined), 'list view never includes codes');
  });
});
