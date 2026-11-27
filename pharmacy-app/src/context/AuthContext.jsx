import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, pharmacyApi } from '../api/index.js';
import { onAccountBlocked, onUnauthorized, TOKEN_KEY } from '../api/client.js';
import { storage } from '../utils/storage.js';

const AuthContext = createContext(null);

/**
 * Signed-in pharmacy owner + their pharmacy profile. The profile's accountStatus
 * decides whether the dashboard or the "awaiting approval" screen is shown.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [pharmacy, setPharmacy] = useState(null);
  const [status, setStatus] = useState(storage.get(TOKEN_KEY) ? 'checking' : 'guest');
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    storage.remove(TOKEN_KEY);
    setUser(null);
    setPharmacy(null);
    setStatus('guest');
  }, []);

  useEffect(() => {
    if (status !== 'checking') return;
    authApi
      .me()
      .then((d) => {
        setUser(d.user);
        setPharmacy(d.pharmacy);
        setStatus('authenticated');
      })
      .catch(() => logout());
  }, [status, logout]);

  const refreshPharmacy = useCallback(async () => {
    const p = await pharmacyApi.me();
    setPharmacy(p);
    return p;
  }, []);

  useEffect(() => {
    const offA = onUnauthorized(() => {
      setSessionExpired(true);
      logout();
    });
    // If an admin suspends the account mid-session, re-read the profile so the gate shows.
    const offB = onAccountBlocked(() => refreshPharmacy().catch(() => {}));
    return () => {
      offA();
      offB();
    };
  }, [logout, refreshPharmacy]);

  const startSession = useCallback((d) => {
    storage.set(TOKEN_KEY, d.token);
    setUser(d.user);
    setPharmacy(d.pharmacy);
    setStatus('authenticated');
    setSessionExpired(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      pharmacy,
      setPharmacy,
      refreshPharmacy,
      isAuthenticated: status === 'authenticated',
      isChecking: status === 'checking',
      isApproved: pharmacy?.accountStatus === 'APPROVED',
      sessionExpired,
      login: async (body) => startSession(await authApi.login(body)),
      register: async (body) => startSession(await authApi.register(body)),
      logout,
    }),
    [user, pharmacy, status, sessionExpired, refreshPharmacy, startSession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
