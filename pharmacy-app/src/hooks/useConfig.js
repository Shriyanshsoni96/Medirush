import { useEffect, useState } from 'react';
import { http, unwrap } from '../api/client.js';

const DEFAULTS = { pharmacyOfferTtlMin: 7, maxQtyPerItem: 10 };
let cache = null;

/** Public business config (offer window etc.) from the backend; cached for the session. */
export function useConfig() {
  const [config, setConfig] = useState(cache ?? DEFAULTS);
  useEffect(() => {
    if (cache) return;
    unwrap(http.get('/config/public'))
      .then((c) => {
        cache = { ...DEFAULTS, ...c };
        setConfig(cache);
      })
      .catch(() => {});
  }, []);
  return config;
}
