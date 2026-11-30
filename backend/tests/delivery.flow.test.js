import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { bearer, stopTestApp } from './helpers.js';
import { setupOrderWorld } from './orderFixture.js';

/**
 * Phase 2d: rider workflow, delivery code, earnings, failure/return, reviews,
 * reorder and admin interventions — end to end through the HTTP API.
 */
let w;
let rahul; // approved + online rider (serves 452010/452001/452003)
let imran; // approved rider, made online + extended to 452010 for race tests
let admin;
const seen = []; // every rider-facing response body, to prove the code never leaks

before(async () => {
  w = await setupOrderWorld();
  rahul = { h: w.riderH, id: (await w.M.Rider.findOne().populate({ path: 'user', match: { email: 'rahul.shinde@example.com' } }).lean()) };
  const r = await w.M.Rider.find().populate('user', 'email').lean();
  rahul.id = String(r.find((x) => x.user.email === 'rahul.shinde@example.com')._id);
  const imranDoc = r.find((x) => x.user.email === 'imran.shaikh@example.com');
  await w.M.Rider.updateOne({ _id: imranDoc._id }, { isOnline: true, $addToSet: { servicePincodes: '452010' } });
  imran = { h: bearer((await w.login('rider', 'imran.shaikh@example.com')).token), id: String(imranDoc._id) };
  admin = bearer((await w.login('admin', 'admin@example.com')).token);
});
after(stopTestApp);

const R = {
  requests: (rd) => w.request().get(w.api('/rider/requests')).set(rd.h),
  accept: (rd, id) => w.request().post(w.api(`/rider/requests/${id}/accept`)).set(rd.h),
  reject: (rd, id) => w.request().post(w.api(`/rider/requests/${id}/reject`)).set(rd.h),
  step: (rd, id, status) => w.request().patch(w.api(`/rider/deliveries/${id}/status`)).set(rd.h).send({ status }),
  complete: (rd, id, body) => w.request().post(w.api(`/rider/deliveries/${id}/complete`)).set(rd.h).send(body),
  fail: (rd, id, body) => w.request().post(w.api(`/rider/deliveries/${id}/fail`)).set(rd.h).send(body),
  earnings: (rd) => w.request().get(w.api('/rider/earnings/summary')).set(rd.h),
};
const track = (res) => {
  seen.push(JSON.stringify(res.body));
  return res;
};

/** Places an order and drives it through the pharmacy to READY_FOR_PICKUP. */
async function driveToReady(items, paymentMethod = 'COD') {
  let o = (await w.place(items, paymentMethod)).body.data;
  if (paymentMethod !== 'COD') {
    o = (await w.request().post(w.api(`/orders/${o.id}/payment/demo`)).set(w.customer).send({ outcome: 'success' })).body.data;
  }
  const { holder } = await w.holder(o.id);
  assert.equal((await w.request().post(w.api(`/pharmacy/offers/${o.id}/accept`)).set(holder.h)).status, 200);
  for (const s of ['PREPARING', 'PACKED', 'READY_FOR_PICKUP']) {
    await w.request().patch(w.api(`/pharmacy/orders/${o.id}/status`)).set(holder.h).send({ status: s });
  }
  const delivery = await w.M.Delivery.findOne({ order: o.id }).lean();
  const code = (await w.getOrder(o.id)).body.data.deliveryCode;
  return { order: o, holder, deliveryId: String(delivery._id), code };
}

async function driveToArrived(rd, ctx) {
  assert.equal(track(await R.accept(rd, ctx.deliveryId)).status, 200);
  for (const s of ['AT_PHARMACY', 'PICKED_UP', 'IN_TRANSIT', 'ARRIVED']) {
    assert.equal(track(await R.step(rd, ctx.deliveryId, s)).status, 200, s);
  }
}

describe('happy path: COD order delivered, earned, reviewed', () => {
  test('rider workflow end to end', async () => {
    const ctx = await driveToReady([w.item('dolo-650-tablet', 2), w.item('vicks-vaporub')]);
    const orsBefore = (await w.M.Medicine.findById(w.med['dolo-650-tablet']).lean()).orderCount;
    const earnBefore = (await R.earnings(rahul)).body.data;

    // Request visible with area only — no customer phone, address line or code.
    const list = track(await R.requests(rahul)).body.data;
    const req = list.items.find((d) => d.id === ctx.deliveryId);
    assert.ok(req, 'request visible to rider in the pickup area');
    assert.equal(req.drop.phone, undefined);
    assert.equal(req.drop.address, undefined);
    assert.equal(req.collectCash, true);
    assert.equal(req.codAmount, 236);
    assert.equal(req.riderFee, 25);

    const acc = track(await R.accept(rahul, ctx.deliveryId));
    assert.equal(acc.body.data.status, 'ACCEPTED');
    assert.ok(acc.body.data.drop.phone, 'customer contact revealed after accepting');
    assert.equal(acc.body.data.nextAction.action, 'AT_PHARMACY');

    const cust = (await w.getOrder(ctx.order.id)).body.data;
    assert.equal(cust.status, 'RIDER_ASSIGNED');
    assert.equal(cust.delivery.rider.name, 'Rahul Shinde');

    // Busy rider: no new requests, can't go offline, can't skip steps.
    assert.equal(track(await R.requests(rahul)).body.data.available, false);
    assert.equal((await w.request().patch(w.api('/rider/me/availability')).set(rahul.h).send({ isOnline: false })).status, 409);
    assert.equal((await R.step(rahul, ctx.deliveryId, 'PICKED_UP')).status, 422);

    assert.equal(track(await R.step(rahul, ctx.deliveryId, 'AT_PHARMACY')).body.data.status, 'AT_PHARMACY');
    track(await R.step(rahul, ctx.deliveryId, 'PICKED_UP'));
    assert.equal((await w.getOrder(ctx.order.id)).body.data.status, 'PICKED_UP');
    track(await R.step(rahul, ctx.deliveryId, 'IN_TRANSIT'));
    assert.equal((await w.getOrder(ctx.order.id)).body.data.status, 'OUT_FOR_DELIVERY');

    // Must arrive first, must collect cash, must give the right code.
    assert.equal((await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code, cashCollected: true })).status, 422);
    track(await R.step(rahul, ctx.deliveryId, 'ARRIVED'));
    assert.equal((await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code })).status, 422, 'cash not confirmed');

    const wrong = String((Number(ctx.code) + 1) % 10000).padStart(4, '0');
    const bad = await R.complete(rahul, ctx.deliveryId, { deliveryCode: wrong, cashCollected: true });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.code, 'WRONG_DELIVERY_CODE');
    assert.equal(bad.body.error.details.attemptsLeft, 4);
    assert.equal((await w.getOrder(ctx.order.id)).body.data.status, 'OUT_FOR_DELIVERY', 'wrong code changes nothing');

    const done = track(await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code, cashCollected: true }));
    assert.equal(done.status, 200);
    assert.equal(done.body.data.status, 'DELIVERED');

    const final = (await w.getOrder(ctx.order.id)).body.data;
    assert.equal(final.status, 'DELIVERED');
    assert.equal(final.payment.status, 'PAID', 'COD paid on delivery');
    assert.equal(final.deliveryCode, undefined, 'code no longer shown');
    assert.equal(final.canReview, true);
    assert.ok(final.timeline.every((t) => t.state === 'done' || t.key === 'DELIVERED'));

    // Earnings only after success; rider freed; popularity counters updated.
    const earnAfter = track(await R.earnings(rahul)).body.data;
    assert.equal(earnAfter.totalEarnings, earnBefore.totalEarnings + 25);
    assert.equal(earnAfter.completedDeliveries, earnBefore.completedDeliveries + 1);
    assert.equal((await w.M.Rider.findById(rahul.id).lean()).currentDelivery, null);
    assert.equal((await w.M.Medicine.findById(w.med['dolo-650-tablet']).lean()).orderCount, orsBefore + 2);
    assert.equal(track(await R.requests(rahul)).body.data.available, true);

    const history = track(await w.request().get(w.api('/rider/deliveries?status=completed')).set(rahul.h)).body.data;
    assert.ok(history.items.some((d) => d.id === ctx.deliveryId));

    // Review once, ratings updated, visible on the order.
    const pharmacyBefore = await w.M.Pharmacy.findById(ctx.holder.id).lean();
    const rev = await w.request()
      .post(w.api(`/orders/${ctx.order.id}/review`))
      .set(w.customer)
      .send({ rating: 5, pharmacyRating: 4, riderRating: 5, comment: 'Quick and well packed' });
    assert.equal(rev.status, 201);
    const again = await w.request().post(w.api(`/orders/${ctx.order.id}/review`)).set(w.customer).send({ rating: 1 });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'ALREADY_REVIEWED');
    const pharmacyAfter = await w.M.Pharmacy.findById(ctx.holder.id).lean();
    assert.equal(pharmacyAfter.ratingCount, pharmacyBefore.ratingCount + 1);
    const reviewed = (await w.getOrder(ctx.order.id)).body.data;
    assert.equal(reviewed.review.rating, 5);
    assert.equal(reviewed.canReview, false);

    // Reorder rebuilds the cart at current prices.
    const re = await w.request().post(w.api(`/orders/${ctx.order.id}/reorder`)).set(w.customer);
    assert.deepEqual(re.body.data.items.map((i) => [i.slug, i.quantity]).sort(), [['dolo-650-tablet', 2], ['vicks-vaporub', 1]]);

    // The 4-digit code never appeared in any rider-facing response.
    for (const body of seen) {
      assert.equal(body.includes('deliveryCode'), false);
      assert.equal(body.includes(`"${ctx.code}"`), false);
    }
  });

  test('reviews only for delivered, own orders', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    assert.equal((await w.request().post(w.api(`/orders/${o.id}/review`)).set(w.customer).send({ rating: 4 })).status, 409);
    assert.equal((await w.request().post(w.api(`/orders/${o.id}/review`)).set(w.otherCustomer).send({ rating: 4 })).status, 404);
    assert.equal((await w.request().post(w.api(`/orders/${o.id}/review`)).set(w.customer).send({ rating: 6 })).status, 422);
    await w.request().patch(w.api(`/orders/${o.id}/cancel`)).set(w.customer);
  });
});

describe('delivery code protection & prescriptions', () => {
  test('5 wrong codes lock the delivery until an admin unlocks it; Rx must be confirmed', async () => {
    const ctx = await driveToReady([w.item('pan-40-tablet')], 'ONLINE');
    await driveToArrived(rahul, ctx);
    const wrong = ctx.code === '0000' ? '1111' : '0000';

    for (let i = 4; i >= 0; i--) {
      const r = await R.complete(rahul, ctx.deliveryId, { deliveryCode: wrong, rxVerified: true });
      assert.equal(r.body.error.details.attemptsLeft, i);
    }
    const locked = await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code, rxVerified: true });
    assert.equal(locked.status, 423);
    assert.equal(locked.body.error.code, 'DELIVERY_CODE_LOCKED');

    assert.equal((await w.request().post(w.api(`/admin/orders/${ctx.order.id}/unlock-code`)).set(admin)).status, 200);

    const noRx = await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code });
    assert.equal(noRx.status, 422, 'prescription check required');
    assert.equal(noRx.body.error.details[0].field, 'rxVerified');

    const ok = await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code, rxVerified: true });
    assert.equal(ok.status, 200);
    const d = await w.M.Delivery.findById(ctx.deliveryId).lean();
    assert.equal(d.rxVerified, true);
    assert.equal(d.cashCollected, false, 'prepaid: no cash');
  });
});

describe('failed delivery → return', () => {
  test('no earning, rider freed, pharmacy confirms return → stock restored, prepaid refunded', async () => {
    const stockBefore = {};
    for (const p of Object.values(w.pharmacies)) stockBefore[p.id] = await w.stock(p.id, 'vicks-vaporub');

    const ctx = await driveToReady([w.item('vicks-vaporub', 2)], 'CARD');
    assert.equal(await w.stock(ctx.holder.id, 'vicks-vaporub'), stockBefore[ctx.holder.id] - 2);
    const earnBefore = (await R.earnings(rahul)).body.data.totalEarnings;

    await R.accept(rahul, ctx.deliveryId);
    await R.step(rahul, ctx.deliveryId, 'AT_PHARMACY');
    assert.equal((await R.fail(rahul, ctx.deliveryId, { reason: 'CUSTOMER_UNREACHABLE' })).status, 422, 'not in progress yet');
    await R.step(rahul, ctx.deliveryId, 'PICKED_UP');
    await R.step(rahul, ctx.deliveryId, 'IN_TRANSIT');
    assert.equal((await R.fail(rahul, ctx.deliveryId, { reason: 'OTHER' })).status, 422, 'OTHER needs a note');

    const failed = await R.fail(rahul, ctx.deliveryId, { reason: 'CUSTOMER_UNREACHABLE' });
    assert.equal(failed.body.data.status, 'FAILED');
    assert.equal((await w.getOrder(ctx.order.id)).body.data.status, 'DELIVERY_FAILED');
    assert.equal((await R.earnings(rahul)).body.data.totalEarnings, earnBefore, 'no earning for failure');
    assert.equal((await w.M.Rider.findById(rahul.id).lean()).currentDelivery, null);
    assert.equal(await w.M.Earning.exists({ delivery: ctx.deliveryId }), null);

    const ret = await w.request().post(w.api(`/pharmacy/orders/${ctx.order.id}/confirm-return`)).set(ctx.holder.h);
    assert.equal(ret.status, 200);
    assert.equal(ret.body.data.status, 'RETURNED_TO_PHARMACY');
    assert.equal(await w.stock(ctx.holder.id, 'vicks-vaporub'), stockBefore[ctx.holder.id], 'stock restored');
    assert.equal((await w.getOrder(ctx.order.id)).body.data.payment.status, 'REFUNDED');
    assert.equal((await w.M.Delivery.findById(ctx.deliveryId).lean()).status, 'RETURNED');

    assert.equal((await w.request().post(w.api(`/pharmacy/orders/${ctx.order.id}/confirm-return`)).set(ctx.holder.h)).status, 422);
  });
});

describe('rider concurrency & isolation', () => {
  test('two riders accept at once: exactly one gets it', async () => {
    const ctx = await driveToReady([w.item('dolo-650-tablet')]);
    const [a, b] = await Promise.all([R.accept(rahul, ctx.deliveryId), R.accept(imran, ctx.deliveryId)]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    const winner = a.status === 200 ? rahul : imran;
    const loser = winner === rahul ? imran : rahul;
    const d = await w.M.Delivery.findById(ctx.deliveryId).lean();
    assert.equal(String(d.rider), winner.id);
    assert.equal((await w.M.Rider.findById(loser.id).lean()).currentDelivery, null, 'loser not left busy');

    // Winner can't take a second delivery; loser can't see the winner's delivery.
    const ctx2 = await driveToReady([w.item('dolo-650-tablet')]);
    const second = await R.accept(winner, ctx2.deliveryId);
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, 'RIDER_UNAVAILABLE');
    assert.equal((await w.request().get(w.api(`/rider/deliveries/${ctx.deliveryId}`)).set(loser.h)).status, 404);
    assert.equal((await R.step(loser, ctx.deliveryId, 'AT_PHARMACY')).status, 404);

    // Rejecting hides a request only for that rider.
    await R.reject(loser, ctx2.deliveryId);
    assert.equal((await R.requests(loser)).body.data.items.some((x) => x.id === ctx2.deliveryId), false);

    // Cleanup through admin cancellation (frees the winner, restocks).
    await w.request().post(w.api(`/admin/orders/${ctx.order.id}/cancel`)).set(admin).send({ reason: 'Test cleanup' });
    await w.request().post(w.api(`/admin/orders/${ctx2.order.id}/cancel`)).set(admin).send({ reason: 'Test cleanup' });
    assert.equal((await w.M.Rider.findById(winner.id).lean()).currentDelivery, null);
  });

  test('other roles cannot use rider routes', async () => {
    assert.equal((await w.request().get(w.api('/rider/requests')).set(w.customer)).status, 403);
    assert.equal((await w.request().get(w.api('/rider/requests')).set(w.sanjeevani.h)).status, 403);
  });
});

describe('admin interventions', () => {
  test('assign an offline rider, unassign before pickup, then cancel with restock', async () => {
    await w.M.Rider.updateOne({ _id: imran.id }, { isOnline: false });
    const stockBefore = {};
    for (const p of Object.values(w.pharmacies)) stockBefore[p.id] = await w.stock(p.id, 'dolo-650-tablet');
    const ctx = await driveToReady([w.item('dolo-650-tablet', 3)], 'ONLINE');

    const assign = await w.request().post(w.api(`/admin/deliveries/${ctx.deliveryId}/assign`)).set(admin).send({ riderId: imran.id });
    assert.equal(assign.status, 200);
    assert.equal((await w.getOrder(ctx.order.id)).body.data.status, 'RIDER_ASSIGNED');

    const un = await w.request().post(w.api(`/admin/deliveries/${ctx.deliveryId}/unassign`)).set(admin);
    assert.equal(un.body.data.status, 'SEARCHING');
    assert.equal((await w.getOrder(ctx.order.id)).body.data.status, 'READY_FOR_PICKUP');
    assert.equal((await w.M.Rider.findById(imran.id).lean()).currentDelivery, null);

    const cancel = await w.request().post(w.api(`/admin/orders/${ctx.order.id}/cancel`)).set(admin).send({ reason: 'Customer called support' });
    assert.equal(cancel.status, 200);
    const view = (await w.getOrder(ctx.order.id)).body.data;
    assert.equal(view.status, 'CANCELLED');
    assert.equal(view.payment.status, 'REFUNDED', 'captured on accept → refunded');
    assert.equal(await w.stock(ctx.holder.id, 'dolo-650-tablet'), stockBefore[ctx.holder.id], 'restocked');
    assert.equal((await w.M.Delivery.findById(ctx.deliveryId).lean()).status, 'CANCELLED');
    await w.M.Rider.updateOne({ _id: imran.id }, { isOnline: true });
  });

  test('admin cannot cancel after pickup; non-admins cannot use admin routes', async () => {
    const ctx = await driveToReady([w.item('dolo-650-tablet')]);
    await R.accept(rahul, ctx.deliveryId);
    await R.step(rahul, ctx.deliveryId, 'AT_PHARMACY');
    await R.step(rahul, ctx.deliveryId, 'PICKED_UP');
    const res = await w.request().post(w.api(`/admin/orders/${ctx.order.id}/cancel`)).set(admin).send({ reason: 'Too late' });
    assert.equal(res.status, 422);
    assert.equal((await w.request().get(w.api('/admin/orders')).set(w.sanjeevani.h)).status, 403);

    // Finish it so the rider is free for other tests.
    await R.step(rahul, ctx.deliveryId, 'IN_TRANSIT');
    await R.step(rahul, ctx.deliveryId, 'ARRIVED');
    await R.complete(rahul, ctx.deliveryId, { deliveryCode: ctx.code, cashCollected: true });
  });

  test('catalog management: price rules enforced, deactivated items disappear', async () => {
    const bad = await w.request()
      .post(w.api('/admin/medicines'))
      .set(admin)
      .send({ name: 'Test Balm', category: 'pain-relief', packSize: '10 g', mrp: 50, sellingPrice: 60 });
    assert.equal(bad.status, 422);

    const created = await w.request()
      .post(w.api('/admin/medicines'))
      .set(admin)
      .send({ name: 'Test Balm', category: 'pain-relief', packSize: '10 g', mrp: 50, sellingPrice: 45 });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.slug, 'test-balm');

    const tooHigh = await w.request().patch(w.api(`/admin/medicines/${created.body.data._id}`)).set(admin).send({ sellingPrice: 55 });
    assert.equal(tooHigh.status, 422, 'selling price above existing MRP rejected');

    await w.request().patch(w.api(`/admin/medicines/${created.body.data._id}`)).set(admin).send({ isActive: false });
    assert.equal((await w.request().get(w.api('/medicines/test-balm'))).status, 404);
  });
});

describe('pharmacy inventory & stats', () => {
  test('list, filter, add, adjust, isolation', async () => {
    const h = w.rajwada.h;
    const list = (await w.request().get(w.api('/pharmacy/inventory?limit=5')).set(h)).body.data;
    assert.equal(list.items.length, 5);
    assert.ok(list.summary.total > 40);
    assert.ok(list.items.every((i) => i.marginPerUnit !== undefined));

    const low = (await w.request().get(w.api('/pharmacy/inventory?filter=low&limit=50')).set(h)).body.data;
    assert.ok(low.items.every((i) => i.stock <= i.lowStockThreshold));

    // Rajwada lacks Saridon? Use catalog search to find something not yet stocked.
    const cat = (await w.request().get(w.api('/pharmacy/catalog?limit=50')).set(h)).body.data;
    const missing = cat.items.find((m) => !m.inInventory && m.isActive);
    assert.ok(missing, 'Rajwada has gaps in its range');

    const add = await w.request().post(w.api('/pharmacy/inventory')).set(h).send({ medicineId: missing.id, stock: 12, pharmacyPrice: 10 });
    assert.equal(add.status, 201);
    assert.equal(add.body.data.stock, 12);
    const dup = await w.request().post(w.api('/pharmacy/inventory')).set(h).send({ medicineId: missing.id, stock: 1 });
    assert.equal(dup.status, 409);

    const id = add.body.data.id;
    assert.equal((await w.request().patch(w.api(`/pharmacy/inventory/${id}`)).set(h).send({ adjustBy: 8 })).body.data.stock, 20);
    const over = await w.request().patch(w.api(`/pharmacy/inventory/${id}`)).set(h).send({ adjustBy: -50 });
    assert.equal(over.status, 409);
    assert.equal(over.body.error.code, 'INSUFFICIENT_STOCK');
    assert.equal((await w.request().patch(w.api(`/pharmacy/inventory/${id}`)).set(h).send({ stock: 5, adjustBy: 1 })).status, 422);
    const off = await w.request().patch(w.api(`/pharmacy/inventory/${id}`)).set(h).send({ isAvailable: false });
    assert.equal(off.body.data.isAvailable, false);

    // Another pharmacy can't touch it.
    assert.equal((await w.request().patch(w.api(`/pharmacy/inventory/${id}`)).set(w.sanjeevani.h).send({ stock: 0 })).status, 404);
  });

  test('sales summary uses catalog revenue and internal cost', async () => {
    const res = await w.request().get(w.api('/pharmacy/stats/summary')).set(w.sanjeevani.h);
    assert.equal(res.status, 200);
    const s = res.body.data;
    assert.ok(s.orders.completed >= 2);
    assert.ok(s.sales.revenue > 0 && s.sales.cost > 0);
    assert.equal(s.sales.grossMargin, Math.round((s.sales.revenue - s.sales.cost) * 100) / 100);
    assert.ok(s.offers.received >= s.offers.accepted);
    assert.ok(s.topMedicines.length > 0);
    assert.equal((await w.request().get(w.api('/pharmacy/stats/summary?from=2026-12-01&to=2026-11-01')).set(w.sanjeevani.h)).status, 422);
  });
});
