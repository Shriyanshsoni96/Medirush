import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { addressApi } from '../api/index.js';
import { storage } from '../utils/storage.js';
import { useAuth } from './AuthContext.jsx';

const KEY = 'medirush.customer.location';
const LocationContext = createContext(null);

/**
 * The delivery location drives catalog availability and the bill.
 *  - signed in: one of the saved addresses (default first)
 *  - guest: just a pincode the customer typed
 */
export function LocationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [saved, setSaved] = useState(() => storage.getJSON(KEY, { pincode: null, addressId: null }));
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);

  const persist = useCallback((next) => {
    setSaved(next);
    storage.setJSON(KEY, next);
  }, []);

  const refreshAddresses = useCallback(async () => {
    if (!isAuthenticated) return [];
    setLoadingAddresses(true);
    try {
      const list = await addressApi.list();
      setAddresses(list);
      return list;
    } finally {
      setLoadingAddresses(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) refreshAddresses().catch(() => {});
    else setAddresses([]);
  }, [isAuthenticated, refreshAddresses]);

  // Keep the selected address valid: fall back to the default address when needed.
  const selectedAddress = useMemo(() => {
    if (!isAuthenticated || addresses.length === 0) return null;
    return addresses.find((a) => a.id === saved.addressId) ?? addresses.find((a) => a.isDefault) ?? addresses[0];
  }, [isAuthenticated, addresses, saved.addressId]);

  const pincode = selectedAddress?.pincode ?? saved.pincode ?? null;

  const value = useMemo(
    () => ({
      pincode,
      selectedAddress,
      addresses,
      loadingAddresses,
      refreshAddresses,
      selectAddress: (address) => persist({ addressId: address.id, pincode: address.pincode }),
      setPincode: (pin) => persist({ addressId: null, pincode: pin }),
    }),
    [pincode, selectedAddress, addresses, loadingAddresses, refreshAddresses, persist]
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

/** Named "delivery location" to avoid clashing with react-router's useLocation. */
export const useDeliveryLocation = () => {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useDeliveryLocation must be used inside <LocationProvider>');
  return ctx;
};
