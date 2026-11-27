import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { stopTestApp } from './helpers.js';
import { setupOrderWorld } from './orderFixture.js';

/**
 * Concurrency tests: fire conflicting operations at the same time and check that
 * exactly one wins and the data stays consistent.
 */
let w;
before(async () => {
  w = await setupOrderWorld();
});
after(stopTestApp);

const accept = (p, id) => w.request().post(w.api(`/pharmacy/offers/${id}/accept`)).set(p.h);
const cancel = (id) => w.request().patch(w.api(`/orders/${id}/cancel`)).set(w.customer);
const statuses = (results) => results.map((r) => r.status).sort();

describe('races', () => {
  test('double-click accept: one succeeds, stock deducted exactly once', async () => {
    const o = (await w.place([w.item('dolo-650-tablet', 2)])).body.data;
    const { holder } = await w.holder(o.id);
    const before = await w.stock(holder.id, 'dolo-650-tablet');

    const results = await Promise.all([accept(holder, o.id), accept(holder, o.id), accept(holder, o.id)]);
    assert.deepEqual(statuses(results), [200, 409, 409]);
    assert.equal(await w.stock(holder.id, 'dolo-650-tablet'), before - 2);
  });

  test('customer cancel vs pharmacy accept: exactly one wins, state consistent', async () => {
    for (let round = 0; round < 3; round++) {
      const o = (await w.place([w.item('vicks-vaporub')])).body.data;
      const { holder } = await w.holder(o.id);
      const before = await w.stock(holder.id, 'vicks-vaporub');

      const [acc, can] = await Promise.all([accept(holder, o.id), cancel(o.id)]);
      const winners = [acc.status, can.status].filter((s) => s === 200).length;
      assert.equal(winners, 1, `round ${round}: exactly one winner (got ${acc.status}/${can.status})`);

      const final = await w.M.Order.findById(o.id).lean();
      const after = await w.stock(holder.id, 'vicks-vaporub');
      if (acc.status === 200) {
        assert.equal(final.status, 'PHARMACY_ACCEPTED');
        assert.equal(after, before - 1);
      } else {
        assert.equal(final.status, 'CANCELLED');
        assert.equal(after, before, 'cancelled order never touched stock');
      }
    }
  });

  test('two expiry job runs at once advance the order only once', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    await w.M.Order.updateOne({ _id: o.id }, { 'dispatch.currentOffer.expiresAt': new Date(Date.now() - 1000) });
    const { expireStaleOffers } = await import('../services/dispatch.service.js');

    const counts = await Promise.all([expireStaleOffers(), expireStaleOffers(), expireStaleOffers()]);
    assert.equal(counts.reduce((a, b) => a + b, 0), 1);

    const dbo = await w.M.Order.findById(o.id).lean();
    assert.equal(dbo.dispatch.attempts.length, 2);
    assert.equal(dbo.dispatch.attempts[0].outcome, 'EXPIRED');
    assert.ok(dbo.dispatch.currentOffer?.pharmacy, 'second pharmacy now holds it');
    await cancel(o.id);
  });

  test('accept racing the expiry job: never both', async () => {
    const o = (await w.place([w.item('dolo-650-tablet')])).body.data;
    const { holder } = await w.holder(o.id);
    // Expires "now": the accept checks expiresAt > now, the job checks <= now.
    await w.M.Order.updateOne({ _id: o.id }, { 'dispatch.currentOffer.expiresAt': new Date(Date.now() + 50) });
    const { expireStaleOffers } = await import('../services/dispatch.service.js');
    await new Promise((r) => setTimeout(r, 50));

    const [acc, expired] = await Promise.all([accept(holder, o.id), expireStaleOffers()]);
    const dbo = await w.M.Order.findById(o.id).lean();
    if (acc.status === 200) {
      assert.equal(dbo.status, 'PHARMACY_ACCEPTED');
      assert.equal(expired, 0);
    } else {
      assert.equal(dbo.status, 'PHARMACY_NOTIFIED');
      assert.equal(dbo.dispatch.attempts[0].outcome, 'EXPIRED');
      await cancel(o.id);
    }
  });

  test('parallel order placement yields unique, sequential order numbers', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => w.place([w.item('electral-ors-powder')])));
    assert.ok(results.every((r) => r.status === 201), `statuses: ${results.map((r) => r.status)}`);
    const numbers = results.map((r) => r.body.data.orderNumber);
    assert.equal(new Set(numbers).size, 6);
    await Promise.all(results.map((r) => cancel(r.body.data.id)));
  });
});
