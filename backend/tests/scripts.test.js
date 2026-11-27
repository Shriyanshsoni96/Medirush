import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, stopTestApp } from './helpers.js';

let request;
let M;
before(async () => {
  ({ request } = await startTestApp());
  M = await import('../models/index.js');
});
after(stopTestApp);

describe('production scripts', () => {
  test('seed:catalog is idempotent and keeps popularity counters', async () => {
    const { seedCatalog } = await import('../scripts/seed-catalog.js');
    const first = await seedCatalog({ log: () => {} });
    assert.equal(first.medicines.added, 60);
    assert.equal(first.categories.added, 6);
    assert.equal(first.templates.added, 3);

    await M.Medicine.updateOne({ slug: 'dolo-650-tablet' }, { orderCount: 42, sellingPrice: 1 });
    const second = await seedCatalog({ log: () => {} });
    assert.equal(second.medicines.added, 0, 'no duplicates');
    const dolo = await M.Medicine.findOne({ slug: 'dolo-650-tablet' }).lean();
    assert.equal(dolo.orderCount, 42, 'orderCount untouched');
    assert.equal(dolo.sellingPrice, 30.5, 'price restored from catalog data');
    assert.equal(await M.User.countDocuments(), 0, 'no accounts created');
  });

  test('create:admin creates a working admin and refuses duplicates / weak passwords', async () => {
    const { createAdmin } = await import('../scripts/create-admin.js');
    const input = { ADMIN_NAME: 'Ops Admin', ADMIN_EMAIL: 'ops@example.com', ADMIN_PHONE: '9000000099', ADMIN_PASSWORD: 'StrongPass123' };
    await createAdmin(input);
    const login = await request().post('/api/v1/auth/admin/login').send({ email: 'ops@example.com', password: 'StrongPass123' });
    assert.equal(login.status, 200);
    await assert.rejects(() => createAdmin(input), /already exists/);
    await assert.rejects(() => createAdmin({ ...input, ADMIN_EMAIL: 'x@example.com', ADMIN_PHONE: '9000000098', ADMIN_PASSWORD: 'short' }));
  });
});
