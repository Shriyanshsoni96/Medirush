import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/client.js';

/**
 * Runs an async loader on mount and whenever `deps` change.
 * Returns { data, error, loading, reload, setData }. Stale responses are ignored.
 * Pass `{ skip: true }` to wait (e.g. until a pincode is known).
 */
export function useAsync(loader, deps = [], { skip = false, initial = null } = {}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const callId = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async ({ silent = false } = {}) => {
    const id = ++callId.current;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const result = await loader();
      if (id === callId.current) setData(result);
      return result;
    } catch (err) {
      if (id === callId.current) setError(errorMessage(err));
      return undefined;
    } finally {
      if (id === callId.current) setLoading(false);
    }
  }, deps);

  useEffect(() => {
    if (skip) {
      setLoading(false);
      return;
    }
    run();
  }, [run, skip]);

  return { data, error, loading, reload: run, setData };
}
