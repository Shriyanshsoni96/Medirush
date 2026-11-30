/**
 * Test harness: one in-memory replica set per test file (transactions work).
 * Env vars are set BEFORE any app module is imported, so config/env.js sees them.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet;

export async function startTestApp() {
  replSet = await MongoMemoryReplSet.create({
    binary: { version: process.env.MONGOMS_VERSION ?? '7.0.24' },
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = replSet.getUri('medirush_test');
  process.env.JWT_SECRET = 'test-secret-that-is-definitely-longer-than-32-chars';
  process.env.BCRYPT_ROUNDS = '4';

  const { connectDB } = await import('../config/db.js');
  await connectDB(process.env.MONGODB_URI);
  const { createApp } = await import('../app.js');
  const supertest = (await import('supertest')).default;
  const app = createApp();
  return { app, request: () => supertest(app) };
}

export async function stopTestApp() {
  const { disconnectDB } = await import('../config/db.js');
  await disconnectDB();
  await replSet?.stop();
}

export async function resetDb() {
  const models = await import('../models/index.js');
  for (const m of Object.values(models)) await m.deleteMany({});
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

export const sampleCustomer = (n = 1) => ({
  name: `Test Customer ${n}`,
  email: `customer${n}@example.com`,
  phone: `98000000${String(n).padStart(2, '0')}`,
  password: 'Passw0rdTest',
});

export const samplePharmacy = (n = 1) => ({
  name: `Owner ${n}`,
  email: `pharmacy${n}@example.com`,
  phone: `97000000${String(n).padStart(2, '0')}`,
  password: 'Passw0rdTest',
  pharmacy: {
    name: `Test Pharmacy ${n}`,
    licenseNumber: `MH-TEST-${1000 + n}`,
    phone: `97100000${String(n).padStart(2, '0')}`,
    address: { line1: '1 Test Road', city: 'Indore', state: 'Madhya Pradesh', pincode: '452010' },
  },
});

export const sampleRider = (n = 1) => ({
  name: `Rider ${n}`,
  email: `rider${n}@example.com`,
  phone: `96000000${String(n).padStart(2, '0')}`,
  password: 'Passw0rdTest',
  rider: { vehicleType: 'SCOOTER', vehicleNumber: 'MP09XY0001', servicePincodes: ['452010'] },
});

/** Creates an admin directly in the DB (there is no public admin registration) and logs in. */
export async function createAdminAndLogin(request) {
  const { User } = await import('../models/index.js');
  const passwordHash = await User.hashPassword('AdminPass123', 4);
  await User.create({ name: 'Admin', email: 'admin@example.com', phone: '9000000001', role: 'ADMIN', passwordHash });
  const res = await request().post('/api/v1/auth/admin/login').send({ email: 'admin@example.com', password: 'AdminPass123' });
  return res.body.data.token;
}
