import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { bearer, startTestApp, stopTestApp } from './helpers.js';

let request;
let M;
let pw;
const tokens = {};
const addr = {};
const med = {};

before(async () => {
  ({ request } = await startTestApp());
  M = await import('../models/index.js');
  const { runSeed } = await import('../seed/seed.js');
  ({ password: pw } = await runSeed({ log: () => {}, writeFileOut: false }));

  for (const [key, email] of [
    ['aarav', 'aarav.mehta@example.com'],
    ['priya', 'priya.deshpande@example.com'],
    ['rohan', 'rohan.joshi@example.com'],
  ]) {
    const res = await request().post('/api/v1/auth/customer/login').send({ email, password: pw });
    tokens[key] = res.body.data.token;
    const list = await request().get('/api/v1/addresses').set(bearer(tokens[key]));
    addr[key] = list.body.data;
  }
  for (const m of await M.Medicine.find().lean()) med[m.slug] = String(m._id);
});
after(stopTestApp);

const quote = (who, body) => request().post('/api/v1/orders/quote').set(bearer(tokens[who])).send(body);
const home = (who) => addr[who].find((a) => a.isDefault).id;
const item = (slug, quantity = 1) => ({ medicineId: med[slug], quantity });

describe('bill calculation', () => {
  test('prices come from the catalog; delivery fee applies under ₹499', async () => {
    const res = await quote('aarav', { addressId: home('aarav'), items: [item('dolo-650-tablet', 2), item('vicks-vaporub')] });
    assert.equal(res.status, 200);
    const q = res.body.data;
    assert.equal(q.fulfillable, true);
    assert.deepEqual(q.issues, []);
    assert.equal(q.pricing.subtotalMrp, 233);
    assert.equal(q.pricing.subtotal, 211);
    assert.equal(q.pricing.itemDiscount, 22);
    assert.equal(q.pricing.deliveryFee, 25);
    assert.equal(q.pricing.grandTotal, 236);
    assert.equal(q.pricing.totalSavings, 22);
    assert.equal(q.pricing.taxNote, 'GST included');
    assert.equal(q.deliveryAddress.pincode, '452010');
    assert.equal(q.items[0].availableQuantity, 10);
  });

  test('free delivery above ₹499, waived fee counted in savings', async () => {
    const res = await quote('aarav', { addressId: home('aarav'), items: [item('ensure-vanilla-nutrition-powder')] });
    const p = res.body.data.pricing;
    assert.equal(p.deliveryFee, 0);
    assert.equal(p.deliveryFeeWaived, true);
    assert.equal(p.grandTotal, 699);
    assert.equal(p.totalSavings, 76); // 51 item discount + 25 delivery
  });

  test('client-sent prices are ignored and duplicate lines are merged', async () => {
    const res = await quote('aarav', {
      addressId: home('aarav'),
      items: [{ ...item('dolo-650-tablet', 1), unitPrice: 1 }, item('dolo-650-tablet', 2)],
    });
    assert.equal(res.body.data.items.length, 1);
    assert.equal(res.body.data.items[0].quantity, 3);
    assert.equal(res.body.data.items[0].unitPrice, 30.5);
  });

  test('response never reveals which pharmacies can fulfil or their prices', async () => {
    const res = await quote('aarav', { addressId: home('aarav'), items: [item('dolo-650-tablet')] });
    const body = JSON.stringify(res.body);
    assert.equal(body.includes('pharmacyPrice'), false);
    const pharmacyIds = (await M.Pharmacy.find().lean()).map((p) => String(p._id));
    assert.equal(pharmacyIds.some((id) => body.includes(id)), false);
  });

  test('prescription items add an Rx notice', async () => {
    const res = await quote('aarav', { addressId: home('aarav'), items: [item('pan-40-tablet')] });
    assert.equal(res.body.data.requiresPrescription, true);
    assert.match(res.body.data.rxNotice, /prescription/i);
    assert.equal(res.body.data.fulfillable, true);
  });

  test('pincode-only quote works before an address is chosen', async () => {
    const res = await quote('aarav', { pincode: '452010', items: [item('dolo-650-tablet')] });
    assert.equal(res.body.data.fulfillable, true);
    assert.equal(res.body.data.deliveryAddress, null);
  });
});

describe('checkout blocking (no partial orders)', () => {
  test('item nobody nearby stocks → OUT_OF_STOCK', async () => {
    // Malharganj (452003): only Rajwada is online, and Rajwada lacks Volini.
    const res = await quote('rohan', { addressId: home('rohan'), items: [item('dolo-650-tablet'), item('volini-pain-relief-spray')] });
    const q = res.body.data;
    assert.equal(q.fulfillable, false);
    assert.equal(q.issues.length, 1);
    assert.equal(q.issues[0].code, 'OUT_OF_STOCK');
    assert.equal(q.issues[0].name, 'Volini Pain Relief Spray');
    assert.match(q.issues[0].message, /isn't available near you/);
    assert.equal(q.items.find((i) => i.name === 'Volini Pain Relief Spray').issue, 'OUT_OF_STOCK');
  });

  test('more than any one pharmacy holds → INSUFFICIENT_QUANTITY with the real maximum', async () => {
    // Rajendra Nagar (452014): only Rajendra Nagar Care, which has deliberately low stock (1–6).
    const res = await quote('priya', { addressId: home('priya'), items: [item('dolo-650-tablet', 10)] });
    const issue = res.body.data.issues[0];
    assert.equal(issue.code, 'INSUFFICIENT_QUANTITY');
    assert.ok(issue.available >= 1 && issue.available < 10);
    assert.match(issue.message, new RegExp(`Only ${issue.available} of Dolo 650`));
  });

  test('items exist nearby but never at the same pharmacy → NOT_AVAILABLE_TOGETHER with removal hints', async () => {
    // Rajwada (452001): Sanjeevani taken offline so only Rajwada + Rajendra Nagar Care remain.
    const office = addr.aarav.find((a) => a.pincode === '452001').id;
    const sanjeevani = await M.Pharmacy.findOne({ name: /Sanjeevani/ });
    const rajwada = await M.Pharmacy.findOne({ name: /Rajwada/ });
    const rajendraNagar = await M.Pharmacy.findOne({ name: /Rajendra Nagar/ });
    // Preconditions from seed: Rajwada lacks Volini, Rajendra Nagar lacks Crocin.
    assert.equal(await M.Inventory.exists({ pharmacy: rajwada._id, medicine: med['volini-pain-relief-spray'] }), null);
    assert.equal(await M.Inventory.exists({ pharmacy: rajendraNagar._id, medicine: med['crocin-advance-500-tablet'] }), null);

    await M.Pharmacy.updateOne({ _id: sanjeevani._id }, { isOnline: false });
    try {
      const res = await quote('aarav', {
        addressId: office,
        items: [item('volini-pain-relief-spray'), item('crocin-advance-500-tablet')],
      });
      const q = res.body.data;
      assert.equal(q.fulfillable, false);
      assert.equal(q.issues.length, 1);
      assert.equal(q.issues[0].code, 'NOT_AVAILABLE_TOGETHER');
      assert.deepEqual(q.issues[0].suggestRemove.sort(), [med['volini-pain-relief-spray'], med['crocin-advance-500-tablet']].sort());
      assert.match(q.issues[0].message, /No single pharmacy nearby has all these items together/);
    } finally {
      await M.Pharmacy.updateOne({ _id: sanjeevani._id }, { isOnline: true });
    }
  });

  test('serviceable area with every pharmacy offline → NO_PHARMACY_ONLINE', async () => {
    await M.Pharmacy.updateOne({ name: /Rajwada/ }, { isOnline: false });
    try {
      const res = await quote('rohan', { addressId: home('rohan'), items: [item('dolo-650-tablet')] });
      assert.equal(res.body.data.fulfillable, false);
      assert.equal(res.body.data.issues[0].code, 'NO_PHARMACY_ONLINE');
    } finally {
      await M.Pharmacy.updateOne({ name: /Rajwada/ }, { isOnline: true });
    }
  });

  test('area with no approved pharmacy → NOT_SERVICEABLE', async () => {
    const res = await quote('aarav', { pincode: '110001', items: [item('dolo-650-tablet')] });
    assert.equal(res.body.data.issues[0].code, 'NOT_SERVICEABLE');
    assert.match(res.body.data.issues[0].message, /110001/);
  });

  test('discontinued item is flagged and excluded from the bill', async () => {
    await M.Medicine.updateOne({ slug: 'saridon-tablet' }, { isActive: false });
    try {
      const res = await quote('aarav', { addressId: home('aarav'), items: [item('saridon-tablet'), item('dolo-650-tablet')] });
      const q = res.body.data;
      assert.equal(q.fulfillable, false);
      assert.equal(q.issues[0].code, 'DISCONTINUED');
      assert.equal(q.items.length, 1);
      assert.equal(q.pricing.subtotal, 30.5);
    } finally {
      await M.Medicine.updateOne({ slug: 'saridon-tablet' }, { isActive: true });
    }
  });
});

describe('quote validation & authorization', () => {
  test('someone else’s address → 404', async () => {
    const res = await quote('rohan', { addressId: home('aarav'), items: [item('dolo-650-tablet')] });
    assert.equal(res.status, 404);
  });

  test('quantity limits, empty cart and missing location → 422', async () => {
    assert.equal((await quote('aarav', { addressId: home('aarav'), items: [item('dolo-650-tablet', 11)] })).status, 422);
    assert.equal(
      (await quote('aarav', { addressId: home('aarav'), items: [item('dolo-650-tablet', 6), item('dolo-650-tablet', 6)] })).status,
      422,
      'merged duplicates also respect the limit'
    );
    assert.equal((await quote('aarav', { addressId: home('aarav'), items: [] })).status, 422);
    assert.equal((await quote('aarav', { items: [item('dolo-650-tablet')] })).status, 422);
  });

  test('only customers can request quotes', async () => {
    const ph = await request().post('/api/v1/auth/pharmacy/login').send({ email: 'sanjeevani.vijaynagar@example.com', password: pw });
    const res = await request()
      .post('/api/v1/orders/quote')
      .set(bearer(ph.body.data.token))
      .send({ pincode: '452010', items: [item('dolo-650-tablet')] });
    assert.equal(res.status, 403);
    assert.equal((await request().post('/api/v1/orders/quote').send({})).status, 401);
  });
});
