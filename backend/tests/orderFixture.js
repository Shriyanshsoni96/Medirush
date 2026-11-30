/**
 * Shared fixture for order tests: seeded DB + logged-in actors.
 * Aarav's home (452010) is served by two online pharmacies: Sanjeevani and Rajwada.
 * Tests never assume which one is offered first (ranking depends on load) — they ask
 * `holder(orderId)` who currently holds the offer.
 */
import { bearer, startTestApp } from './helpers.js';

export async function setupOrderWorld() {
  const { request } = await startTestApp();
  const M = await import('../models/index.js');
  const { runSeed } = await import('../seed/seed.js');
  const { password } = await runSeed({ log: () => {}, writeFileOut: false });

  const login = async (app, email) =>
    (await request().post(`/api/v1/auth/${app}/login`).send({ email, password })).body.data;

  const aarav = await login('customer', 'aarav.mehta@example.com');
  const rohan = await login('customer', 'rohan.joshi@example.com');
  const sanjeevani = await login('pharmacy', 'sanjeevani.vijaynagar@example.com');
  const rajwada = await login('pharmacy', 'rajwada.wellness@example.com');
  const rider = await login('rider', 'rahul.shinde@example.com');

  const pharmacies = {
    [sanjeevani.pharmacy.id]: { name: 'sanjeevani', h: bearer(sanjeevani.token), id: sanjeevani.pharmacy.id },
    [rajwada.pharmacy.id]: { name: 'rajwada', h: bearer(rajwada.token), id: rajwada.pharmacy.id },
  };

  const med = {};
  for (const m of await M.Medicine.find().lean()) med[m.slug] = String(m._id);

  const aaravHome = (await request().get('/api/v1/addresses').set(bearer(aarav.token))).body.data.find((a) => a.isDefault).id;

  const api = (p) => `/api/v1${p}`;
  const world = {
    request,
    M,
    api,
    med,
    login,
    customer: bearer(aarav.token),
    otherCustomer: bearer(rohan.token),
    riderH: bearer(rider.token),
    pharmacies,
    sanjeevani: pharmacies[sanjeevani.pharmacy.id],
    rajwada: pharmacies[rajwada.pharmacy.id],

    item: (slug, quantity = 1) => ({ medicineId: med[slug], quantity }),

    place: (items, paymentMethod = 'COD', h = world.customer, addressId = aaravHome) =>
      request().post(api('/orders')).set(h).send({ items, addressId, paymentMethod }),

    /** Pharmacy currently holding the offer for an order, plus the other one. */
    async holder(orderId) {
      const o = await M.Order.findById(orderId).lean();
      const id = o.dispatch.currentOffer?.pharmacy && String(o.dispatch.currentOffer.pharmacy);
      const p = id ? pharmacies[id] : null;
      const other = Object.values(pharmacies).find((x) => x.id !== id);
      return { holder: p, other, order: o };
    },

    stock: async (pharmacyId, slug) =>
      (await M.Inventory.findOne({ pharmacy: pharmacyId, medicine: med[slug] }).lean())?.stock,

    getOrder: (id, h = world.customer) => request().get(api(`/orders/${id}`)).set(h),
  };
  return world;
}
