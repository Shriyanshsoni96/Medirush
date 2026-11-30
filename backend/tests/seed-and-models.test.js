import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, stopTestApp } from './helpers.js';

let request;
let seedResult;
let M;

before(async () => {
  ({ request } = await startTestApp());
  M = await import('../models/index.js');
  const { runSeed } = await import('../seed/seed.js');
  seedResult = await runSeed({ log: () => {}, writeFileOut: false });
});
after(stopTestApp);

describe('seed data', () => {
  test('loads the expected volumes', async () => {
    assert.equal(await M.Category.countDocuments(), 6);
    assert.equal(await M.Medicine.countDocuments(), 60);
    assert.equal(await M.Template.countDocuments(), 3);
    assert.equal(await M.Pharmacy.countDocuments(), 5);
    assert.equal(await M.Rider.countDocuments(), 4);
    assert.equal(await M.User.countDocuments({ role: 'CUSTOMER' }), 3);
    assert.equal(await M.User.countDocuments({ role: 'ADMIN' }), 1);
    assert.equal(await M.Order.countDocuments({ status: 'DELIVERED' }), 6);
    assert.equal(await M.Earning.countDocuments(), 6);
    assert.equal(await M.Review.countDocuments(), 3);
    assert.ok((await M.Inventory.countDocuments()) > 150);
    assert.ok((await M.Medicine.countDocuments({ requiresPrescription: true })) >= 3);
  });

  test('every catalog price is valid and selling price never exceeds MRP', async () => {
    const bad = await M.Medicine.countDocuments({ $expr: { $gt: ['$sellingPrice', '$mrp'] } });
    assert.equal(bad, 0);
  });

  test('seed accounts can log in through their own apps', async () => {
    const pw = seedResult.password;
    const login = (app, email) => request().post(`/api/v1/auth/${app}/login`).send({ email, password: pw });
    assert.equal((await login('customer', 'aarav.mehta@example.com')).status, 200);
    assert.equal((await login('pharmacy', 'sanjeevani.vijaynagar@example.com')).status, 200);
    assert.equal((await login('rider', 'rahul.shinde@example.com')).status, 200);
    assert.equal((await login('admin', 'admin@example.com')).status, 200);
  });

  test('seeded pending pharmacy and suspended rider are blocked from operations', async () => {
    const pw = seedResult.password;
    const ph = await request().post('/api/v1/auth/pharmacy/login').send({ email: 'nipania.healthpoint@example.com', password: pw });
    const r1 = await request()
      .patch('/api/v1/pharmacy/me/availability')
      .set('Authorization', `Bearer ${ph.body.data.token}`)
      .send({ isOnline: true });
    assert.equal(r1.body.error.code, 'ACCOUNT_PENDING');

    const rd = await request().post('/api/v1/auth/rider/login').send({ email: 'vikas.pawar@example.com', password: pw });
    const r2 = await request()
      .patch('/api/v1/rider/me/availability')
      .set('Authorization', `Bearer ${rd.body.data.token}`)
      .send({ isOnline: true });
    assert.equal(r2.body.error.code, 'ACCOUNT_SUSPENDED');
  });

  test('past orders have consistent bills, numbers and hidden delivery codes', async () => {
    const orders = await M.Order.find().lean();
    for (const o of orders) {
      assert.match(o.orderNumber, /^MR-\d{6}-\d{5}$/);
      assert.equal(o.deliveryCode, undefined, 'deliveryCode is select:false');
      const sum = o.items.reduce((s, i) => s + i.lineTotal, 0);
      assert.equal(Math.round(sum * 100) / 100, o.pricing.subtotal);
      assert.equal(o.pricing.grandTotal, Math.round((o.pricing.subtotal + o.pricing.deliveryFee) * 100) / 100);
    }
    const withCode = await M.Order.findOne().select('+deliveryCode').lean();
    assert.match(withCode.deliveryCode, /^\d{4}$/);
  });

  test('popular medicines are driven by delivered order counts', async () => {
    const top = await M.Medicine.findOne().sort({ orderCount: -1 }).lean();
    assert.equal(top.slug, 'electral-ors-powder'); // 4 + 6 units across seed orders
  });
});

describe('database-level guarantees', () => {
  test('a rider cannot hold two active deliveries (unique partial index)', async () => {
    const rider = await M.Rider.findOne({ accountStatus: 'APPROVED' });
    const base = (await M.Delivery.findOne().lean());
    const { _id, order, orderNumber, createdAt, updatedAt, ...rest } = base;
    const mk = (n) => ({
      ...rest,
      order: new M.Order()._id,
      orderNumber: `MR-TEST-${n}`,
      rider: rider._id,
      status: 'ACCEPTED',
    });

    await M.Delivery.create(mk(1));
    await assert.rejects(() => M.Delivery.create(mk(2)), (err) => err.code === 11000);
  });

  test('one review per order (unique index)', async () => {
    const review = await M.Review.findOne().lean();
    const { _id, createdAt, updatedAt, ...rest } = review;
    await assert.rejects(() => M.Review.create(rest), (err) => err.code === 11000);
  });

  test('inventory row is unique per pharmacy + medicine', async () => {
    const inv = await M.Inventory.findOne().lean();
    const { _id, createdAt, updatedAt, ...rest } = inv;
    await assert.rejects(() => M.Inventory.create(rest), (err) => err.code === 11000);
  });

  test('transactions work on the replica set (needed for Phase 2c/2d)', async () => {
    const { withTransaction } = await import('../utils/withTransaction.js');
    const cat = await M.Category.findOne();
    await assert.rejects(() =>
      withTransaction(async (session) => {
        await M.Category.updateOne({ _id: cat._id }, { name: 'Changed' }, { session });
        throw new Error('abort');
      })
    );
    assert.equal((await M.Category.findById(cat._id)).name, cat.name, 'rolled back');
  });
});
