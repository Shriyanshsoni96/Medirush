import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { storage } from '../utils/storage.js';
import { useConfig } from './ConfigContext.jsx';

const KEY = 'medirush.customer.cart';
const CartContext = createContext(null);

/**
 * Client-side cart (persisted in localStorage). Prices stored here are only for
 * display; the server re-prices everything in /orders/quote before checkout.
 * Line shape: { medicineId, slug, name, packSize, unitPrice, unitMrp, requiresPrescription, quantity }
 */
export function CartProvider({ children }) {
  const { maxQtyPerItem } = useConfig();
  const [items, setItems] = useState(() => storage.getJSON(KEY, []));

  useEffect(() => storage.setJSON(KEY, items), [items]);

  const clamp = useCallback((q) => Math.max(1, Math.min(maxQtyPerItem, q)), [maxQtyPerItem]);

  const toLine = (m, quantity) => ({
    medicineId: m.id ?? m.medicineId,
    slug: m.slug,
    name: m.name,
    packSize: m.packSize,
    unitPrice: m.sellingPrice ?? m.unitPrice,
    unitMrp: m.mrp ?? m.unitMrp,
    requiresPrescription: Boolean(m.requiresPrescription),
    categorySlug: m.category?.slug ?? m.categorySlug,
    form: m.form,
    quantity,
  });

  const add = useCallback(
    (medicine, quantity = 1) =>
      setItems((prev) => {
        const id = medicine.id ?? medicine.medicineId;
        const existing = prev.find((l) => l.medicineId === id);
        if (existing) return prev.map((l) => (l.medicineId === id ? { ...l, quantity: clamp(l.quantity + quantity) } : l));
        return [...prev, toLine(medicine, clamp(quantity))];
      }),
    [clamp]
  );

  /** Adds several lines at once (templates, reorder). */
  const addMany = useCallback(
    (lines) =>
      setItems((prev) => {
        const next = [...prev];
        for (const { medicine, quantity } of lines) {
          const id = medicine.id ?? medicine.medicineId;
          const i = next.findIndex((l) => l.medicineId === id);
          if (i >= 0) next[i] = { ...next[i], quantity: clamp(next[i].quantity + quantity) };
          else next.push(toLine(medicine, clamp(quantity)));
        }
        return next;
      }),
    [clamp]
  );

  const setQuantity = useCallback(
    (medicineId, quantity) =>
      setItems((prev) =>
        quantity <= 0 ? prev.filter((l) => l.medicineId !== medicineId) : prev.map((l) => (l.medicineId === medicineId ? { ...l, quantity: clamp(quantity) } : l))
      ),
    [clamp]
  );

  const remove = useCallback((medicineId) => setItems((prev) => prev.filter((l) => l.medicineId !== medicineId)), []);
  const clear = useCallback(() => setItems([]), []);

  /** Refreshes display prices from a server quote so the cart never shows stale prices. */
  const syncPrices = useCallback(
    (quoteItems) =>
      setItems((prev) => {
        let changed = false;
        const next = prev.map((l) => {
          const q = quoteItems.find((x) => x.medicineId === l.medicineId);
          if (q && (q.unitPrice !== l.unitPrice || q.unitMrp !== l.unitMrp)) {
            changed = true;
            return { ...l, unitPrice: q.unitPrice, unitMrp: q.unitMrp };
          }
          return l;
        });
        return changed ? next : prev;
      }),
    []
  );

  const value = useMemo(() => {
    const count = items.reduce((n, l) => n + l.quantity, 0);
    const quantityOf = (id) => items.find((l) => l.medicineId === id)?.quantity ?? 0;
    return { items, count, quantityOf, add, addMany, setQuantity, remove, clear, syncPrices, maxQtyPerItem };
  }, [items, add, addMany, setQuantity, remove, clear, syncPrices, maxQtyPerItem]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
};
