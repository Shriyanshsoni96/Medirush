import { createContext, useContext, useEffect, useState } from 'react';
import { configApi } from '../api/index.js';

/** Safe defaults until /config/public responds (the server values always win). */
const DEFAULTS = { currency: 'INR', pricesIncludeGst: true, deliveryFee: 25, freeDeliveryAbove: 499, maxQtyPerItem: 10 };
const ConfigContext = createContext(DEFAULTS);

/** Business values (delivery fee, thresholds) come from the backend — never hardcoded in the UI. */
export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULTS);
  useEffect(() => {
    configApi
      .public()
      .then((c) => setConfig((prev) => ({ ...prev, ...c })))
      .catch(() => {});
  }, []);
  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export const useConfig = () => useContext(ConfigContext);
