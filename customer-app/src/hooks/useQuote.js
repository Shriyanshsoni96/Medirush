import { useEffect, useState } from 'react';
import { orderApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useDebounce } from './useDebounce.js';

/**
 * Server-priced quote for the current cart and delivery location (signed-in customers).
 * Debounced so quantity clicks don't spam the API; also refreshes cart display prices.
 */
export function useQuote({ addressId, pincode }) {
  const { isAuthenticated } = useAuth();
  const { items, syncPrices } = useCart();
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const payloadItems = items.map((l) => ({ medicineId: l.medicineId, quantity: l.quantity }));
  const key = useDebounce(JSON.stringify({ payloadItems, addressId, pincode, version }), 350);

  useEffect(() => {
    const { payloadItems: cart, addressId: aid, pincode: pin } = JSON.parse(key);
    if (!isAuthenticated || cart.length === 0 || (!aid && !pin)) {
      setQuote(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    orderApi
      .quote({ items: cart, ...(aid ? { addressId: aid } : { pincode: pin }) })
      .then((q) => {
        if (cancelled) return;
        setQuote(q);
        syncPrices(q.items);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [key, isAuthenticated, syncPrices]);

  return { quote, loading, error, refresh: () => setVersion((v) => v + 1) };
}
