import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, stopTestApp } from './helpers.js';

let request;

before(async () => {
  ({ request } = await startTestApp());
  const { runSeed } = await import('../seed/seed.js');
  await runSeed({ log: () => {}, writeFileOut: false });
});
after(stopTestApp);

const get = (url) => request().get(`/api/v1${url}`);

describe('categories & search', () => {
  test('lists the 6 categories in display order', async () => {
    const res = await get('/categories');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((c) => c.slug),
      ['pain-relief', 'cold-and-cough', 'vitamins-and-supplements', 'first-aid', 'digestive-health', 'personal-care']
    );
  });

  test('word-prefix search: "dol" finds Dolo 650 first', async () => {
    const res = await get('/medicines?search=dol');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.items[0].slug, 'dolo-650-tablet');
  });

  test('search also matches generic names and tags', async () => {
    const generic = await get('/medicines?search=paracetamol&limit=50');
    assert.ok(generic.body.data.total >= 5);
    const tag = await get('/medicines?search=sore%20throat');
    assert.ok(tag.body.data.items.some((m) => m.slug === 'strepsils-honey-and-lemon-lozenges'));
  });

  test('regex special characters in search are safe', async () => {
    const res = await get(`/medicines?search=${encodeURIComponent('(.*')}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total, 0);
  });

  test('category filter + pagination', async () => {
    const res = await get('/medicines?category=first-aid&limit=4&page=2');
    assert.equal(res.body.data.total, 10);
    assert.equal(res.body.data.items.length, 4);
    assert.equal(res.body.data.page, 2);
    assert.equal(res.body.data.totalPages, 3);
    assert.ok(res.body.data.items.every((m) => m.category.slug === 'first-aid'));
  });

  test('unknown category returns an empty page, not an error', async () => {
    const res = await get('/medicines?category=nope');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total, 0);
  });

  test('rx=false hides prescription-only items', async () => {
    const all = await get('/medicines?limit=50');
    const otc = await get('/medicines?rx=false&limit=50');
    assert.equal(all.body.data.total, 60);
    assert.equal(otc.body.data.total, 57);
  });

  test('price sort and discount percent', async () => {
    const res = await get('/medicines?sort=price_asc&limit=3');
    const prices = res.body.data.items.map((m) => m.sellingPrice);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
    const dolo = (await get('/medicines/dolo-650-tablet')).body.data;
    assert.equal(dolo.discountPercent, 10); // 34 → 30.5
  });

  test('internal fields are never exposed', async () => {
    const res = await get('/medicines?limit=50&pincode=452010');
    const body = JSON.stringify(res.body);
    assert.equal(body.includes('orderCount'), false);
    assert.equal(body.includes('pharmacyPrice'), false);
    assert.equal(body.includes('_discount'), false);
  });

  test('invalid query params are rejected', async () => {
    assert.equal((await get('/medicines?pincode=12')).status, 422);
    assert.equal((await get('/medicines?limit=500')).status, 422);
    assert.equal((await get('/medicines?sort=random')).status, 422);
  });
});

describe('availability by pincode', () => {
  test('no pincode → availability is null (unknown)', async () => {
    const res = await get('/medicines/dolo-650-tablet');
    assert.equal(res.body.data.availability, null);
  });

  test('Vijay Nagar (452010): in stock, capped at the per-item limit', async () => {
    const res = await get('/medicines/dolo-650-tablet?pincode=452010');
    assert.deepEqual(res.body.data.availability, { inStock: true, maxQuantity: 10 });
  });

  test('Malharganj (452003): only Rajwada is online there and it lacks Volini', async () => {
    const volini = await get('/medicines/volini-pain-relief-spray?pincode=452003');
    assert.equal(volini.body.data.availability.inStock, false);
    const volini2 = await get('/medicines/volini-pain-relief-spray?pincode=452010');
    assert.equal(volini2.body.data.availability.inStock, true);
  });

  test('Nipania (452016): only a PENDING pharmacy → nothing in stock', async () => {
    const res = await get('/medicines?pincode=452016&inStock=true');
    assert.equal(res.body.data.total, 0);
    const one = await get('/medicines/dolo-650-tablet?pincode=452016');
    assert.equal(one.body.data.availability.inStock, false);
  });

  test('inStock filter at Malharganj hides the items Rajwada lacks', async () => {
    const res = await get('/medicines?pincode=452003&inStock=true&limit=50');
    assert.ok(res.body.data.total > 40 && res.body.data.total < 60);
    assert.ok(res.body.data.items.every((m) => m.availability.inStock));
  });
});

describe('popular, templates, pharmacies', () => {
  test('popular medicines come from delivered orders', async () => {
    const res = await get('/medicines/popular?limit=3');
    assert.equal(res.body.data[0].slug, 'electral-ors-powder');
    assert.equal(res.body.data.length, 3);
  });

  test('template list shows estimated totals and a non-prescription disclaimer', async () => {
    const res = await get('/templates');
    assert.equal(res.body.data.length, 3);
    const fa = res.body.data.find((t) => t.slug === 'first-aid-essentials');
    assert.equal(fa.itemCount, 7);
    assert.ok(fa.estimatedTotal > 0 && fa.estimatedTotal < fa.estimatedMrp);
    assert.match(fa.disclaimer, /not a prescription/i);
  });

  test('template detail includes items with availability', async () => {
    const res = await get('/templates/daily-healthcare-essentials?pincode=452010');
    assert.equal(res.status, 200);
    const ors = res.body.data.items.find((i) => i.medicine.slug === 'electral-ors-powder');
    assert.equal(ors.quantity, 3);
    assert.equal(ors.medicine.availability.inStock, true);
  });

  test('unknown slugs return 404', async () => {
    assert.equal((await get('/templates/nope')).status, 404);
    assert.equal((await get('/medicines/nope')).status, 404);
  });

  test('featured pharmacies: approved only, online first, no private data', async () => {
    const res = await get('/pharmacies/featured?pincode=452003');
    const names = res.body.data.map((p) => p.name);
    assert.deepEqual(names, ['Rajwada Wellness Pharmacy', 'Malharganj Lifeline Pharmacy']);
    const body = JSON.stringify(res.body);
    assert.equal(body.includes('licenseNumber'), false);
    assert.equal(body.includes('gstin'), false);

    const all = await get('/pharmacies/featured');
    assert.equal(all.body.data.some((p) => p.name === 'Nipania Health Point'), false, 'pending pharmacy hidden');
  });
});
