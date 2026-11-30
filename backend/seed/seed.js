/**
 * Development seed. WIPES all MediRush collections and loads realistic Indore data.
 *
 *   npm run seed                 (uses MONGODB_URI from .env)
 *   SEED_PASSWORD=... npm run seed   (optional fixed password for all seed accounts)
 *
 * Refuses to run when NODE_ENV=production. Login details are written to
 * seed/SEED_ACCOUNTS.md (git-ignored), never printed in full.
 */
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import mongoose from 'mongoose';

import { env } from '../config/env.js';
import { business } from '../config/business.js';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  ACCOUNT_STATUS,
  DELIVERY_STATUS,
  OFFER_OUTCOME,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  ROLES,
} from '../constants/index.js';
import * as M from '../models/index.js';
import { computeBill } from '../utils/pricing.js';
import { generateDeliveryCode, generateOrderNumber } from '../utils/orderNumber.js';
import { categories, medicines, templates } from './data/catalog.js';
import { admin, customers, pastOrders, pharmacies, riders } from './data/accounts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Deterministic PRNG so every seed run produces the same inventory. */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const daysAgo = (d, extraMinutes = 0) => new Date(Date.now() - d * 86_400_000 + extraMinutes * 60_000);

function generatePassword() {
  // Satisfies the password policy: letters + digits, 16 chars.
  return `Mr${randomBytes(6).toString('hex')}9a`;
}

async function wipe() {
  for (const model of Object.values(M)) await model.deleteMany({});
}

async function createUser({ name, email, phone }, role, passwordHash) {
  return M.User.create({ name, email, phone, role, passwordHash });
}

function buildInventory(profile, pharmacyId, meds, rand) {
  const rows = [];
  meds.forEach((med, i) => {
    if (profile === 'most' && i % 9 === 4) return; // a few gaps
    if (profile === 'low' && i % 2 === 1) return; // about half the catalog
    if (profile === 'partial' && i % 3 !== 0) return;

    const stock =
      profile === 'low' ? 1 + Math.floor(rand() * 6) : 15 + Math.floor(rand() * 85);
    rows.push({
      pharmacy: pharmacyId,
      medicine: med._id,
      stock,
      isAvailable: true,
      lowStockThreshold: business.defaultLowStockThreshold,
      // Internal cost-like price for pharmacy profitability reports (72–85% of selling price).
      pharmacyPrice: Math.round(med.sellingPrice * (0.72 + rand() * 0.13) * 100) / 100,
    });
  });
  return rows;
}

/** Builds a completed historical order (+ delivery, earning, optional review). */
async function createPastOrder({ customer, address, pharmacy, rider, medsBySlug, spec }) {
  const [, , days, method, itemSpecs, review] = spec;
  const placedAt = daysAgo(days);
  const t = (min) => new Date(placedAt.getTime() + min * 60_000);

  const lines = itemSpecs.map(([slug, quantity]) => {
    const med = medsBySlug.get(slug);
    if (!med) throw new Error(`Seed past order references unknown medicine slug: ${slug}`);
    return {
      medicine: med._id,
      name: med.name,
      packSize: med.packSize,
      unitMrp: med.mrp,
      unitPrice: med.sellingPrice,
      quantity,
      gstRate: med.gstRate,
      hsnCode: med.hsnCode,
      requiresPrescription: med.requiresPrescription,
    };
  });
  const bill = computeBill(lines, business);
  const { _id: _a, user: _u, label: _l, isDefault: _d, createdAt: _c, updatedAt: _up, ...addressSnapshot } =
    address.toObject();

  const timeline = [
    [ORDER_STATUS.PLACED, 0, 'SYSTEM'],
    [ORDER_STATUS.PHARMACY_NOTIFIED, 0, 'SYSTEM'],
    [ORDER_STATUS.PHARMACY_ACCEPTED, 2, ROLES.PHARMACY],
    [ORDER_STATUS.PREPARING, 4, ROLES.PHARMACY],
    [ORDER_STATUS.PACKED, 12, ROLES.PHARMACY],
    [ORDER_STATUS.READY_FOR_PICKUP, 14, ROLES.PHARMACY],
    [ORDER_STATUS.RIDER_ASSIGNED, 16, ROLES.RIDER],
    [ORDER_STATUS.PICKED_UP, 24, ROLES.RIDER],
    [ORDER_STATUS.OUT_FOR_DELIVERY, 25, ROLES.RIDER],
    [ORDER_STATUS.DELIVERED, 41, ROLES.RIDER],
  ];

  const order = await M.Order.create({
    orderNumber: await generateOrderNumber(placedAt),
    customer: customer._id,
    items: bill.lines.map((l) => ({ ...l, pharmacyUnitPrice: Math.round(l.unitPrice * 0.8 * 100) / 100 })),
    pricing: bill.pricing,
    deliveryAddress: addressSnapshot,
    deliveryPincode: address.pincode,
    payment: {
      method,
      status: PAYMENT_STATUS.PAID,
      isDemo: true,
      demoTxnRef: method === PAYMENT_METHOD.COD ? undefined : `DEMO-${randomBytes(5).toString('hex').toUpperCase()}`,
      authorizedAt: method === PAYMENT_METHOD.COD ? undefined : t(0),
      paidAt: method === PAYMENT_METHOD.COD ? t(41) : t(2),
    },
    status: ORDER_STATUS.DELIVERED,
    statusHistory: timeline.map(([status, min, byRole]) => ({ status, at: t(min), byRole })),
    dispatch: {
      queue: [pharmacy._id],
      offerSeq: 1,
      attempts: [{ pharmacy: pharmacy._id, offeredAt: t(0), respondedAt: t(2), outcome: OFFER_OUTCOME.ACCEPTED }],
    },
    pharmacy: pharmacy._id,
    acceptedAt: t(2),
    requiresPrescription: lines.some((l) => l.requiresPrescription),
    deliveryCode: generateDeliveryCode(),
    isReviewed: Boolean(review),
    deliveredAt: t(41),
    createdAt: placedAt,
  });

  const delivery = await M.Delivery.create({
    order: order._id,
    orderNumber: order.orderNumber,
    pharmacy: pharmacy._id,
    customer: customer._id,
    rider: rider._id,
    status: DELIVERY_STATUS.DELIVERED,
    pickupAddress: pharmacy.address,
    pickupPincode: pharmacy.address.pincode,
    pharmacyName: pharmacy.name,
    pharmacyPhone: pharmacy.phone,
    dropAddress: addressSnapshot,
    customerName: customer.name,
    customerPhone: addressSnapshot.phone,
    itemCount: lines.reduce((n, l) => n + l.quantity, 0),
    codAmount: method === PAYMENT_METHOD.COD ? bill.pricing.grandTotal : 0,
    cashCollected: method === PAYMENT_METHOD.COD,
    riderFee: business.riderEarningPerDelivery,
    acceptedAt: t(16),
    atPharmacyAt: t(22),
    pickedUpAt: t(24),
    inTransitAt: t(25),
    arrivedAt: t(39),
    deliveredAt: t(41),
  });

  order.delivery = delivery._id;
  await order.save();

  await M.Earning.create({
    rider: rider._id,
    delivery: delivery._id,
    order: order._id,
    orderNumber: order.orderNumber,
    amount: delivery.riderFee,
    createdAt: t(41),
  });

  for (const l of lines) await M.Medicine.updateOne({ _id: l.medicine }, { $inc: { orderCount: l.quantity } });
  await M.Rider.updateOne({ _id: rider._id }, { $inc: { totalDeliveries: 1 } });

  if (review) {
    await M.Review.create({
      order: order._id,
      customer: customer._id,
      pharmacy: pharmacy._id,
      rider: review.riderRating ? rider._id : undefined,
      ...review,
    });
  }
  return order;
}

/** Recomputes rating aggregates from the reviews collection. */
async function recomputeRatings() {
  const agg = async (field) =>
    M.Review.aggregate([
      { $match: { [`${field}Rating`]: { $exists: true } } },
      { $group: { _id: `$${field}`, avg: { $avg: `$${field}Rating` }, count: { $sum: 1 } } },
    ]);
  for (const r of await agg('pharmacy')) {
    await M.Pharmacy.updateOne({ _id: r._id }, { ratingAvg: Math.round(r.avg * 10) / 10, ratingCount: r.count });
  }
  for (const r of await agg('rider')) {
    await M.Rider.updateOne({ _id: r._id }, { ratingAvg: Math.round(r.avg * 10) / 10, ratingCount: r.count });
  }
}

async function writeAccountsFile(password, summary) {
  const lines = [
    '# MediRush seed accounts (development only — do not commit)',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    `All seed accounts share this password: \`${password}\``,
    '',
    '| App | Role | Name | Email | Status |',
    '|---|---|---|---|---|',
    ...summary.map((s) => `| ${s.app} | ${s.role} | ${s.name} | ${s.email} | ${s.status} |`),
    '',
  ];
  const file = path.join(__dirname, 'SEED_ACCOUNTS.md');
  await writeFile(file, lines.join('\n'), 'utf8');
  return file;
}

/** Seeds the currently connected database. Exported for the in-memory dev runner and tests. */
export async function runSeed({ log = console.log, password = process.env.SEED_PASSWORD, writeFileOut = true } = {}) {
  if (env.isProduction) throw new Error('Refusing to seed: NODE_ENV=production');
  if (mongoose.connection.readyState !== 1) throw new Error('Not connected to MongoDB');

  const seedPassword = password || generatePassword();
  const passwordHash = await M.User.hashPassword(seedPassword, env.BCRYPT_ROUNDS);
  const summary = [];
  const rand = mulberry32(20261127);

  log('Wiping collections...');
  await wipe();

  // Catalog
  const catDocs = await M.Category.insertMany(categories);
  const catBySlug = new Map(catDocs.map((c) => [c.slug, c._id]));
  const medDocs = await M.Medicine.insertMany(
    medicines.map(({ categorySlug, ...m }) => ({ ...m, category: catBySlug.get(categorySlug) }))
  );
  const medsBySlug = new Map(medDocs.map((m) => [m.slug, m]));
  await M.Template.insertMany(
    templates.map((t) => ({
      ...t,
      items: t.items.map(([slug, quantity]) => {
        const med = medsBySlug.get(slug);
        if (!med) throw new Error(`Template "${t.slug}" references unknown medicine slug: ${slug}`);
        return { medicine: med._id, quantity };
      }),
    }))
  );
  log(`Catalog: ${catDocs.length} categories, ${medDocs.length} medicines, ${templates.length} templates`);

  // Admin
  await createUser(admin, ROLES.ADMIN, passwordHash);
  summary.push({ app: 'Admin (Postman)', role: 'ADMIN', name: admin.name, email: admin.email, status: '—' });

  // Customers + addresses
  const customerByEmail = new Map();
  for (const c of customers) {
    const user = await createUser(c, ROLES.CUSTOMER, passwordHash);
    const addresses = await M.Address.insertMany(
      c.addresses.map((a) => ({ ...a, user: user._id, fullName: c.name, phone: c.phone, isDefault: Boolean(a.isDefault) }))
    );
    customerByEmail.set(c.email, { user, defaultAddress: addresses.find((a) => a.isDefault) });
    summary.push({ app: 'customer-app', role: 'CUSTOMER', name: c.name, email: c.email, status: '—' });
  }

  // Pharmacies + inventory
  const pharmacyByLicense = new Map();
  let inventoryCount = 0;
  for (const p of pharmacies) {
    const owner = await createUser(p.owner, ROLES.PHARMACY, passwordHash);
    const pharmacy = await M.Pharmacy.create({
      owner: owner._id,
      name: p.name,
      licenseNumber: p.licenseNumber,
      gstin: p.gstin,
      phone: p.phone,
      address: { ...p.address, fullName: p.name, phone: p.phone },
      servicePincodes: p.servicePincodes,
      isOnline: p.isOnline,
      accountStatus: p.accountStatus,
      statusUpdatedAt: p.accountStatus === ACCOUNT_STATUS.PENDING ? undefined : new Date(),
    });
    const inv = buildInventory(p.stockProfile, pharmacy._id, medDocs, rand);
    await M.Inventory.insertMany(inv);
    inventoryCount += inv.length;
    pharmacyByLicense.set(p.licenseNumber, pharmacy);
    summary.push({
      app: 'pharmacy-app',
      role: 'PHARMACY',
      name: `${p.owner.name} — ${p.name}`,
      email: p.owner.email,
      status: `${p.accountStatus}${p.accountStatus === 'APPROVED' ? (p.isOnline ? ', online' : ', offline') : ''}`,
    });
  }
  log(`Pharmacies: ${pharmacies.length} (inventory rows: ${inventoryCount})`);

  // Riders
  const riderDocs = [];
  for (const r of riders) {
    const user = await createUser(r.user, ROLES.RIDER, passwordHash);
    const { user: _u, ...profile } = r;
    const rider = await M.Rider.create({ ...profile, user: user._id });
    riderDocs.push(rider);
    summary.push({
      app: 'rider-app',
      role: 'RIDER',
      name: r.user.name,
      email: r.user.email,
      status: `${r.accountStatus}${r.accountStatus === 'APPROVED' ? (r.isOnline ? ', online' : ', offline') : ''}`,
    });
  }
  log(`Riders: ${riderDocs.length}`);

  // Past delivered orders (chronological so order numbers increase with time)
  const approvedRiders = riderDocs.filter((r) => r.accountStatus === ACCOUNT_STATUS.APPROVED);
  const sortedPast = [...pastOrders].sort((a, b) => b[2] - a[2]);
  for (const spec of sortedPast) {
    const { user, defaultAddress } = customerByEmail.get(spec[0]);
    const pharmacy = pharmacyByLicense.get(spec[1]);
    const rider = approvedRiders.find((r) => r.servicePincodes.includes(pharmacy.address.pincode));
    if (!rider) throw new Error(`No seed rider serves pickup pincode ${pharmacy.address.pincode}`);
    await createPastOrder({ customer: user, address: defaultAddress, pharmacy, rider, medsBySlug, spec });
  }
  await recomputeRatings();
  log(`Past orders: ${sortedPast.length} delivered`);

  let accountsFile;
  if (writeFileOut) {
    accountsFile = await writeAccountsFile(seedPassword, summary);
    log(`Login details written to ${path.relative(process.cwd(), accountsFile)}`);
  }
  return { password: seedPassword, summary, accountsFile };
}

// CLI entry: `node seed/seed.js`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await connectDB(env.MONGODB_URI);
    await runSeed();
    console.log('Seed complete.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
