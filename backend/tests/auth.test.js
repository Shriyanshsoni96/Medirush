import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { bearer, resetDb, sampleCustomer, samplePharmacy, sampleRider, startTestApp, stopTestApp } from './helpers.js';

let request;

before(async () => {
  ({ request } = await startTestApp());
});
after(stopTestApp);
beforeEach(resetDb);

describe('health & public config', () => {
  test('health reports db connected', async () => {
    const res = await request().get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.db, 'connected');
  });

  test('public config exposes delivery fee rules', async () => {
    const res = await request().get('/api/v1/config/public');
    assert.equal(res.body.data.deliveryFee, 25);
    assert.equal(res.body.data.freeDeliveryAbove, 499);
    assert.equal(res.body.data.pricesIncludeGst, true);
  });

  test('unknown route returns 404 envelope', async () => {
    const res = await request().get('/api/v1/nope');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });
});

describe('customer auth', () => {
  test('register returns token and never leaks the password hash', async () => {
    const res = await request().post('/api/v1/auth/customer/register').send(sampleCustomer());
    assert.equal(res.status, 201);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.role, 'CUSTOMER');
    assert.equal(JSON.stringify(res.body).includes('passwordHash'), false);
  });

  test('duplicate email is rejected with 409', async () => {
    await request().post('/api/v1/auth/customer/register').send(sampleCustomer(1));
    const res = await request()
      .post('/api/v1/auth/customer/register')
      .send({ ...sampleCustomer(2), email: sampleCustomer(1).email });
    assert.equal(res.status, 409);
    assert.deepEqual(res.body.error.details.fields, ['email']);
  });

  test('weak password and bad phone fail validation with field details', async () => {
    const res = await request()
      .post('/api/v1/auth/customer/register')
      .send({ ...sampleCustomer(), password: 'short', phone: '12345' });
    assert.equal(res.status, 422);
    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('password'));
    assert.ok(fields.includes('phone'));
  });

  test('login works; wrong password gets generic 401', async () => {
    await request().post('/api/v1/auth/customer/register').send(sampleCustomer());
    const good = await request()
      .post('/api/v1/auth/customer/login')
      .send({ email: 'CUSTOMER1@example.com', password: 'Passw0rdTest' }); // email is case-insensitive
    assert.equal(good.status, 200);
    assert.ok(good.body.data.token);

    const bad = await request().post('/api/v1/auth/customer/login').send({ email: 'customer1@example.com', password: 'Wrong1234' });
    assert.equal(bad.status, 401);
    assert.equal(bad.body.error.message, 'Invalid email or password');
  });

  test('GET /auth/me requires a valid token', async () => {
    const reg = await request().post('/api/v1/auth/customer/register').send(sampleCustomer());
    const me = await request().get('/api/v1/auth/me').set(bearer(reg.body.data.token));
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'customer1@example.com');

    assert.equal((await request().get('/api/v1/auth/me')).status, 401);
    assert.equal((await request().get('/api/v1/auth/me').set(bearer('garbage'))).status, 401);
  });
});

describe('role separation between apps', () => {
  test('each account can only log in through its own app endpoint', async () => {
    await request().post('/api/v1/auth/customer/register').send(sampleCustomer());
    await request().post('/api/v1/auth/pharmacy/register').send(samplePharmacy());
    await request().post('/api/v1/auth/rider/register').send(sampleRider());
    const pw = 'Passw0rdTest';

    const cases = [
      ['customer1@example.com', 'customer', 200],
      ['customer1@example.com', 'pharmacy', 401],
      ['customer1@example.com', 'rider', 401],
      ['customer1@example.com', 'admin', 401],
      ['pharmacy1@example.com', 'pharmacy', 200],
      ['pharmacy1@example.com', 'customer', 401],
      ['rider1@example.com', 'rider', 200],
      ['rider1@example.com', 'pharmacy', 401],
    ];
    for (const [email, app, expected] of cases) {
      const res = await request().post(`/api/v1/auth/${app}/login`).send({ email, password: pw });
      assert.equal(res.status, expected, `${email} via ${app} login`);
    }
  });

  test('a customer token cannot reach pharmacy, rider or admin routes', async () => {
    const reg = await request().post('/api/v1/auth/customer/register').send(sampleCustomer());
    const h = bearer(reg.body.data.token);
    assert.equal((await request().get('/api/v1/pharmacy/me').set(h)).status, 403);
    assert.equal((await request().get('/api/v1/rider/me').set(h)).status, 403);
    assert.equal((await request().get('/api/v1/admin/pharmacies').set(h)).status, 403);
  });
});

describe('pharmacy & rider registration', () => {
  test('pharmacy registers as PENDING and defaults service pincode to its own', async () => {
    const res = await request().post('/api/v1/auth/pharmacy/register').send(samplePharmacy());
    assert.equal(res.status, 201);
    assert.equal(res.body.data.pharmacy.accountStatus, 'PENDING');
    assert.equal(res.body.data.pharmacy.isOnline, false);
    assert.deepEqual(res.body.data.pharmacy.servicePincodes, ['452010']);
  });

  test('duplicate license number is rejected and no orphan user is left behind', async () => {
    await request().post('/api/v1/auth/pharmacy/register').send(samplePharmacy(1));
    const dup = samplePharmacy(2);
    dup.pharmacy.licenseNumber = samplePharmacy(1).pharmacy.licenseNumber;
    const res = await request().post('/api/v1/auth/pharmacy/register').send(dup);
    assert.equal(res.status, 409);

    const { User } = await import('../models/index.js');
    assert.equal(await User.countDocuments({ email: dup.email }), 0, 'transaction rolled back');
  });

  test('rider registers as PENDING', async () => {
    const res = await request().post('/api/v1/auth/rider/register').send(sampleRider());
    assert.equal(res.status, 201);
    assert.equal(res.body.data.rider.accountStatus, 'PENDING');
  });
});
