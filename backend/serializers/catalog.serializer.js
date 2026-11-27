/** Customer-facing catalog DTOs. Internal fields (orderCount, pharmacyPrice, ...) are never exposed. */

const discountPercent = (mrp, price) => (mrp > 0 && price < mrp ? Math.round(((mrp - price) / mrp) * 100) : 0);

export const serializeCategory = (c) =>
  c && { id: String(c._id), name: c.name, slug: c.slug, description: c.description, icon: c.icon };

/**
 * @param m medicine (lean, category optionally populated)
 * @param availability { inStock, maxQuantity } or undefined when no pincode was given
 * @param detail include long description
 */
export function serializeMedicine(m, availability, { detail = false } = {}) {
  const category =
    m.category && typeof m.category === 'object' && m.category.slug
      ? { id: String(m.category._id), name: m.category.name, slug: m.category.slug }
      : { id: String(m.category) };

  const dto = {
    id: String(m._id),
    name: m.name,
    slug: m.slug,
    genericName: m.genericName,
    manufacturer: m.manufacturer,
    category,
    form: m.form,
    packSize: m.packSize,
    mrp: m.mrp,
    sellingPrice: m.sellingPrice,
    discountPercent: discountPercent(m.mrp, m.sellingPrice),
    requiresPrescription: m.requiresPrescription,
    images: m.images ?? [],
    tags: m.tags ?? [],
    isActive: m.isActive,
    // null = unknown (no location given); frontend asks the customer to pick an address/pincode.
    availability: availability ?? null,
  };
  if (detail) {
    dto.description = m.description;
    dto.gstRate = m.gstRate;
  }
  return dto;
}

export function serializeTemplate(t, { detail = false, availability } = {}) {
  const items = (t.items ?? []).filter((i) => i.medicine && typeof i.medicine === 'object');
  const activeItems = items.filter((i) => i.medicine.isActive);
  const estimatedTotal = activeItems.reduce((s, i) => s + i.medicine.sellingPrice * i.quantity, 0);
  const estimatedMrp = activeItems.reduce((s, i) => s + i.medicine.mrp * i.quantity, 0);

  const dto = {
    id: String(t._id),
    name: t.name,
    slug: t.slug,
    description: t.description,
    image: t.image,
    itemCount: activeItems.length,
    estimatedTotal: Math.round(estimatedTotal * 100) / 100,
    estimatedMrp: Math.round(estimatedMrp * 100) / 100,
    disclaimer: 'A shopping list for convenience — not a prescription or medical recommendation.',
  };
  if (detail) {
    dto.items = activeItems.map((i) => ({
      quantity: i.quantity,
      medicine: serializeMedicine(i.medicine, availability?.get(String(i.medicine._id))),
    }));
  }
  return dto;
}

/** Public pharmacy card (featured pharmacies). No license/GST/owner data. */
export const serializePublicPharmacy = (p) => ({
  id: String(p._id),
  name: p.name,
  area: p.address?.landmark ? `${p.address.landmark}, ${p.address.city}` : p.address?.city,
  pincode: p.address?.pincode,
  ratingAvg: p.ratingAvg,
  ratingCount: p.ratingCount,
  isOnline: p.isOnline,
});
