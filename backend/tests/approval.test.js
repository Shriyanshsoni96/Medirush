import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bearer,
  createAdminAndLogin,
  resetDb,
  samplePharmacy,
  sampleRider,
  startTestApp,
  stopTestApp,
} from './helpers.js';

let request;

before(async () => {
  ({ request } = await startTestApp());
});
after(stopTestApp);
beforeEach(resetDb);

describe('pharmacy approval gate', () => {
  test('pending → blocked; approved → can go online; suspended → blocked and forced offline', async () => {
    const reg = await request().post('/api/v1/auth/pharmacy/register').send(samplePharmacy());
    const ph = bearer(reg.body.data.token);
    const pharmacyId = reg.body.data.pharmacy.id;

    // Pending: can see own status, cannot operate.
    const me = await request().get('/api/v1/pharmacy/me').set(ph);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.accountStatus, 'PENDING');

    const blocked = await request().patch('/api/v1/pharmacy/me/availability').set(ph).send({ isOnline: true });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, 'ACCOUNT_PENDING');

    // Admin approves.
    const admin = bearer(await createAdminAndLogin(request));
    const pending = await request().get('/api/v1/admin/pharmacies?status=PENDING').set(admin);
    assert.equal(pending.body.data.length, 1);
    assert.equal(pending.body.data[0].account.email, 'pharmacy1@example.com');

    const approve = await request()
      .patch(`/api/v1/admin/pharmacies/${pharmacyId}/status`)
      .set(admin)
      .send({ accountStatus: 'APPROVED' });
    assert.equal(approve.status, 200);
    assert.equal(approve.body.data.accountStatus, 'APPROVED');

    const online = await request().patch('/api/v1/pharmacy/me/availability').set(ph).send({ isOnline: true });
    assert.equal(online.status, 200);
    assert.equal(online.body.data.isOnline, true);

    // Suspending requires a reason.
    const noReason = await request()
      .patch(`/api/v1/admin/pharmacies/${pharmacyId}/status`)
      .set(admin)
      .send({ accountStatus: 'SUSPENDED' });
    assert.equal(noReason.status, 422);

    const suspend = await request()
      .patch(`/api/v1/admin/pharmacies/${pharmacyId}/status`)
      .set(admin)
      .send({ accountStatus: 'SUSPENDED', reason: 'License under review' });
    assert.equal(suspend.status, 200);
    assert.equal(suspend.body.data.isOnline, false, 'suspension forces offline');

    const afterSuspend = await request().patch('/api/v1/pharmacy/me/availability').set(ph).send({ isOnline: true });
    assert.equal(afterSuspend.status, 403);
    assert.equal(afterSuspend.body.error.code, 'ACCOUNT_SUSPENDED');

    // The owner received in-app notifications for both decisions.
    const { Notification } = await import('../models/index.js');
    assert.equal(await Notification.countDocuments({ type: 'ACCOUNT' }), 2);
  });

  test('pharmacy can edit phone/GSTIN/service pincodes but not name or licence', async () => {
    const reg = await request().post('/api/v1/auth/pharmacy/register').send(samplePharmacy());
    const ph = bearer(reg.body.data.token);
    const res = await request()
      .patch('/api/v1/pharmacy/me')
      .set(ph)
      .send({ phone: '9123456789', servicePincodes: ['411038', '411004', '411004'], name: 'Hacked Name' });
    assert.equal(res.status, 200, 'pending pharmacies may fix their details');
    assert.equal(res.body.data.phone, '9123456789');
    assert.deepEqual(res.body.data.servicePincodes, ['411038', '411004'], 'deduplicated');
    assert.equal(res.body.data.name, 'Test Pharmacy 1', 'name is not editable');
    assert.equal((await request().patch('/api/v1/pharmacy/me').set(ph).send({ servicePincodes: ['12'] })).status, 422);
    assert.equal((await request().patch('/api/v1/pharmacy/me').set(ph).send({})).status, 422);
  });

  test('non-admins cannot change account status', async () => {
    const reg = await request().post('/api/v1/auth/pharmacy/register').send(samplePharmacy());
    const res = await request()
      .patch(`/api/v1/admin/pharmacies/${reg.body.data.pharmacy.id}/status`)
      .set(bearer(reg.body.data.token))
      .send({ accountStatus: 'APPROVED' });
    assert.equal(res.status, 403);
  });

  test('invalid id returns 422, unknown id returns 404', async () => {
    const admin = bearer(await createAdminAndLogin(request));
    const bad = await request().patch('/api/v1/admin/pharmacies/not-an-id/status').set(admin).send({ accountStatus: 'APPROVED' });
    assert.equal(bad.status, 422);
    const missing = await request()
      .patch('/api/v1/admin/pharmacies/64b000000000000000000000/status')
      .set(admin)
      .send({ accountStatus: 'APPROVED' });
    assert.equal(missing.status, 404);
  });
});

describe('rider approval gate', () => {
  test('pending rider is blocked until approved; cannot go offline mid-delivery', async () => {
    const reg = await request().post('/api/v1/auth/rider/register').send(sampleRider());
    const rh = bearer(reg.body.data.token);
    const riderId = reg.body.data.rider.id;

    const blocked = await request().patch('/api/v1/rider/me/availability').set(rh).send({ isOnline: true });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, 'ACCOUNT_PENDING');

    const admin = bearer(await createAdminAndLogin(request));
    await request().patch(`/api/v1/admin/riders/${riderId}/status`).set(admin).send({ accountStatus: 'APPROVED' });

    const online = await request().patch('/api/v1/rider/me/availability').set(rh).send({ isOnline: true });
    assert.equal(online.status, 200);

    // Simulate an active delivery, then try to go offline or be suspended.
    const { Rider } = await import('../models/index.js');
    await Rider.updateOne({ _id: riderId }, { currentDelivery: '64b000000000000000000001' });

    const offline = await request().patch('/api/v1/rider/me/availability').set(rh).send({ isOnline: false });
    assert.equal(offline.status, 409);
    assert.equal(offline.body.error.code, 'ACTIVE_DELIVERY');

    const suspend = await request()
      .patch(`/api/v1/admin/riders/${riderId}/status`)
      .set(admin)
      .send({ accountStatus: 'SUSPENDED', reason: 'Test suspension' });
    assert.equal(suspend.status, 409);
  });
});
