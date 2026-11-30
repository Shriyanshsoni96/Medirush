import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { bearer, sampleCustomer, startTestApp, stopTestApp } from './helpers.js';

let request;
let pw;

before(async () => {
  ({ request } = await startTestApp());
  const { runSeed } = await import('../seed/seed.js');
  ({ password: pw } = await runSeed({ log: () => {}, writeFileOut: false }));
});
after(stopTestApp);

const api = (path) => `/api/v1${path}`;
const newCustomer = async (n) => {
  const res = await request().post(api('/auth/customer/register')).send(sampleCustomer(n));
  return bearer(res.body.data.token);
};
const address = (over = {}) => ({
  label: 'Home',
  fullName: 'Test Person',
  phone: '9876543210',
  line1: '12 Vijay Nagar Main Road',
  city: 'Indore',
  state: 'Madhya Pradesh',
  pincode: '452010',
  ...over,
});

describe('address book', () => {
  test('first address becomes default; a new default replaces the old one', async () => {
    const h = await newCustomer(1);
    const a1 = await request().post(api('/addresses')).set(h).send(address());
    assert.equal(a1.status, 201);
    assert.equal(a1.body.data.isDefault, true);
    assert.equal(a1.body.data.isServiceable, true);

    const a2 = await request().post(api('/addresses')).set(h).send(address({ label: 'Work', pincode: '110001', isDefault: true }));
    assert.equal(a2.body.data.isDefault, true);
    assert.equal(a2.body.data.isServiceable, false, 'Delhi is not served');

    const list = (await request().get(api('/addresses')).set(h)).body.data;
    assert.equal(list.length, 2);
    assert.equal(list.filter((a) => a.isDefault).length, 1, 'exactly one default');
    assert.equal(list[0].id, a2.body.data.id, 'default listed first');

    const back = await request().patch(api(`/addresses/${a1.body.data.id}/default`)).set(h);
    assert.equal(back.body.data.isDefault, true);
  });

  test('cannot unset the only default directly', async () => {
    const h = await newCustomer(2);
    const a = await request().post(api('/addresses')).set(h).send(address());
    const res = await request().patch(api(`/addresses/${a.body.data.id}`)).set(h).send({ isDefault: false });
    assert.equal(res.status, 400);
  });

  test('update keeps other fields; deleting the default promotes another', async () => {
    const h = await newCustomer(3);
    const a1 = (await request().post(api('/addresses')).set(h).send(address())).body.data;
    const a2 = (await request().post(api('/addresses')).set(h).send(address({ label: 'Parents' }))).body.data;

    const upd = await request().patch(api(`/addresses/${a2.id}`)).set(h).send({ landmark: 'Near the temple' });
    assert.equal(upd.body.data.landmark, 'Near the temple');
    assert.equal(upd.body.data.label, 'Parents', 'label not reset by partial update');

    const del = await request().delete(api(`/addresses/${a1.id}`)).set(h);
    assert.equal(del.status, 200);
    const list = (await request().get(api('/addresses')).set(h)).body.data;
    assert.equal(list.length, 1);
    assert.equal(list[0].isDefault, true);
  });

  test("customers can't see or touch each other's addresses", async () => {
    const owner = await newCustomer(4);
    const other = await newCustomer(5);
    const a = (await request().post(api('/addresses')).set(owner).send(address())).body.data;
    assert.equal((await request().patch(api(`/addresses/${a.id}`)).set(other).send({ label: 'Mine' })).status, 404);
    assert.equal((await request().delete(api(`/addresses/${a.id}`)).set(other)).status, 404);
    assert.equal((await request().get(api('/addresses')).set(other)).body.data.length, 0);
  });

  test('validation and the 10-address limit', async () => {
    const h = await newCustomer(6);
    const bad = await request().post(api('/addresses')).set(h).send(address({ pincode: '12345', phone: '123' }));
    assert.equal(bad.status, 422);
    for (let i = 0; i < 10; i++) {
      assert.equal((await request().post(api('/addresses')).set(h).send(address({ label: `A${i}` }))).status, 201);
    }
    const over = await request().post(api('/addresses')).set(h).send(address({ label: 'Too many' }));
    assert.equal(over.status, 409);
    assert.equal(over.body.error.code, 'ADDRESS_LIMIT');
  });
});

describe('profile', () => {
  test('update name; phone must be unique', async () => {
    const h = await newCustomer(7);
    const res = await request().patch(api('/customers/me')).set(h).send({ name: 'Renamed Person' });
    assert.equal(res.body.data.name, 'Renamed Person');

    const dup = await request().patch(api('/customers/me')).set(h).send({ phone: '9811100001' }); // Aarav's
    assert.equal(dup.status, 409);
  });

  test('password change revokes old sessions and returns a fresh token', async () => {
    const reg = await request().post(api('/auth/customer/register')).send(sampleCustomer(8));
    const oldToken = reg.body.data.token;

    const wrong = await request()
      .patch(api('/customers/me/password'))
      .set(bearer(oldToken))
      .send({ currentPassword: 'NotIt1234', newPassword: 'BrandNew123' });
    assert.equal(wrong.status, 400);

    const ok = await request()
      .patch(api('/customers/me/password'))
      .set(bearer(oldToken))
      .send({ currentPassword: 'Passw0rdTest', newPassword: 'BrandNew123' });
    assert.equal(ok.status, 200);

    assert.equal((await request().get(api('/auth/me')).set(bearer(oldToken))).status, 401, 'old token revoked');
    assert.equal((await request().get(api('/auth/me')).set(bearer(ok.body.data.token))).status, 200, 'new token works');

    const login = await request().post(api('/auth/customer/login')).send({ email: 'customer8@example.com', password: 'BrandNew123' });
    assert.equal(login.status, 200);
  });
});

describe('frequently ordered', () => {
  test("ranks a customer's delivered items by how often they were ordered", async () => {
    const login = await request().post(api('/auth/customer/login')).send({ email: 'aarav.mehta@example.com', password: pw });
    const res = await request().get(api('/customers/me/frequent?pincode=452010')).set(bearer(login.body.data.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.data[0].medicine.slug, 'dolo-650-tablet');
    assert.equal(res.body.data[0].timesOrdered, 2);
    assert.equal(res.body.data[0].medicine.availability.inStock, true);
  });

  test('new customers get an empty list', async () => {
    const h = await newCustomer(9);
    const res = await request().get(api('/customers/me/frequent')).set(h);
    assert.deepEqual(res.body.data, []);
  });
});
