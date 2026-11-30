import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { bearer, startTestApp, stopTestApp } from './helpers.js';

/**
 * Authorization matrix: every role (and anonymous) against one representative route
 * from every protected area. Proves the apps can only reach their own endpoints and
 * that pending/suspended partners can't operate. 401 = not signed in, 403 = wrong role / not approved.
 */
let request;
const tokens = {};
const ID = '64b000000000000000000000';

before(async () => {
  ({ request } = await startTestApp());
  const { runSeed } = await import('../seed/seed.js');
  const { password } = await runSeed({ log: () => {}, writeFileOut: false });
  const login = async (key, app, email) => {
    const res = await request().post(`/api/v1/auth/${app}/login`).send({ email, password });
    tokens[key] = res.body.data.token;
  };
  await login('customer', 'customer', 'aarav.mehta@example.com');
  await login('pharmacy', 'pharmacy', 'sanjeevani.vijaynagar@example.com');
  await login('pendingPharmacy', 'pharmacy', 'nipania.healthpoint@example.com');
  await login('rider', 'rider', 'rahul.shinde@example.com');
  await login('suspendedRider', 'rider', 'vikas.pawar@example.com');
  await login('admin', 'admin', 'admin@example.com');
});
after(stopTestApp);

// [method, path, body] — one representative endpoint per protected area.
const ROUTES = {
  customer: ['GET', '/orders/my'],
  customerProfile: ['GET', '/customers/me'],
  addresses: ['GET', '/addresses'],
  pharmacyProfile: ['GET', '/pharmacy/me'],
  pharmacyOps: ['GET', '/pharmacy/offers'],
  pharmacyInventory: ['GET', '/pharmacy/inventory'],
  riderProfile: ['GET', '/rider/me'],
  riderOps: ['GET', '/rider/requests'],
  admin: ['GET', '/admin/orders'],
  adminCatalog: ['PATCH', `/admin/medicines/${ID}`, { isActive: true }],
  notifications: ['GET', '/notifications/unread-count'],
};

// Expected status per actor. "ok" = any 2xx/404 (allowed through auth; resource may not exist).
const EXPECT = {
  anonymous:       { customer: 401, customerProfile: 401, addresses: 401, pharmacyProfile: 401, pharmacyOps: 401, pharmacyInventory: 401, riderProfile: 401, riderOps: 401, admin: 401, adminCatalog: 401, notifications: 401 },
  customer:        { customer: 'ok', customerProfile: 'ok', addresses: 'ok', pharmacyProfile: 403, pharmacyOps: 403, pharmacyInventory: 403, riderProfile: 403, riderOps: 403, admin: 403, adminCatalog: 403, notifications: 'ok' },
  pharmacy:        { customer: 403, customerProfile: 403, addresses: 403, pharmacyProfile: 'ok', pharmacyOps: 'ok', pharmacyInventory: 'ok', riderProfile: 403, riderOps: 403, admin: 403, adminCatalog: 403, notifications: 'ok' },
  pendingPharmacy: { customer: 403, customerProfile: 403, addresses: 403, pharmacyProfile: 'ok', pharmacyOps: 403, pharmacyInventory: 403, riderProfile: 403, riderOps: 403, admin: 403, adminCatalog: 403, notifications: 'ok' },
  rider:           { customer: 403, customerProfile: 403, addresses: 403, pharmacyProfile: 403, pharmacyOps: 403, pharmacyInventory: 403, riderProfile: 'ok', riderOps: 'ok', admin: 403, adminCatalog: 403, notifications: 'ok' },
  suspendedRider:  { customer: 403, customerProfile: 403, addresses: 403, pharmacyProfile: 403, pharmacyOps: 403, pharmacyInventory: 403, riderProfile: 'ok', riderOps: 403, admin: 403, adminCatalog: 403, notifications: 'ok' },
  admin:           { customer: 403, customerProfile: 403, addresses: 403, pharmacyProfile: 403, pharmacyOps: 403, pharmacyInventory: 403, riderProfile: 403, riderOps: 403, admin: 'ok', adminCatalog: 'ok', notifications: 'ok' },
};

describe('authorization matrix', () => {
  for (const [actor, expectations] of Object.entries(EXPECT)) {
    test(`${actor}`, async () => {
      const failures = [];
      for (const [name, [method, path, body]] of Object.entries(ROUTES)) {
        let req = request()[method.toLowerCase()](`/api/v1${path}`);
        if (actor !== 'anonymous') req = req.set(bearer(tokens[actor]));
        const res = await (body ? req.send(body) : req);
        const want = expectations[name];
        const pass = want === 'ok' ? res.status < 300 || res.status === 404 : res.status === want;
        if (!pass) failures.push(`${method} ${path}: expected ${want}, got ${res.status}`);
      }
      assert.deepEqual(failures, []);
    });
  }

  test('tampered and foreign-secret tokens are rejected', async () => {
    const [h, p, s] = tokens.customer.split('.');
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify({ ...payload, role: 'ADMIN' })).toString('base64url');
    assert.equal((await request().get('/api/v1/admin/orders').set(bearer(`${h}.${forged}.${s}`))).status, 401);

    const jwt = (await import('jsonwebtoken')).default;
    const other = jwt.sign({ role: 'ADMIN' }, 'some-other-secret-that-is-long-enough-123', { subject: ID, issuer: 'medirush-api' });
    assert.equal((await request().get('/api/v1/admin/orders').set(bearer(other))).status, 401);

    const none = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${p}.`;
    assert.equal((await request().get('/api/v1/orders/my').set(bearer(none))).status, 401);
  });

  test('operator injection in login is rejected by validation', async () => {
    const res = await request().post('/api/v1/auth/customer/login').send({ email: { $ne: null }, password: { $ne: null } });
    assert.equal(res.status, 422);
    const q = await request().get('/api/v1/medicines?search[$regex]=.*');
    assert.ok([200, 422].includes(q.status));
    if (q.status === 200) assert.notEqual(q.body.data.total, 0, 'treated as plain text, not an operator');
  });

  test('CORS only allows the configured app origins', async () => {
    const ok = await request().get('/api/v1/health').set('Origin', 'http://localhost:5174');
    assert.equal(ok.headers['access-control-allow-origin'], 'http://localhost:5174');
    const bad = await request().get('/api/v1/health').set('Origin', 'https://evil.example');
    assert.equal(bad.headers['access-control-allow-origin'], undefined);
  });
});
