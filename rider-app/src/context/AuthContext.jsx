import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, riderApi } from '../api/index.js';
import { onAccountBlocked, onUnauthorized, TOKEN_KEY } from '../api/client.js';
import { storage } from '../utils/storage.js';

const AuthContext = createContext(null);

/** Signed-in rider + rider profile (account status, online state, active delivery flag). */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [rider, setRider] = useState(null);
  const [status, setStatus] = useState(storage.get(TOKEN_KEY) ? 'checking' : 'guest');
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    storage.remove(TOKEN_KEY);
    setUser(null);
    setRider(null);
    setStatus('guest');
  }, []);

  useEffect(() => {
    if (status !== 'checking') return;
    authApi
      .me()
      .then((d) => {
        setUser(d.user);
        setRider(d.rider);
        setStatus('authenticated');
      })
      .catch(() => logout());
  }, [status, logout]);

  const refreshRider = useCallback(async () => {
    const r = await riderApi.me();
    setRider(r);
    return r;
  }, []);

  useEffect(() => {
    const a = onUnauthorized(() => {
      setSessionExpired(true);
      logout();
    });
    const b = onAccountBlocked(() => refreshRider().catch(() => {}));
    return () => {
      a();
      b();
    };
  }, [logout, refreshRider]);

  const startSession = useCallback((d) => {
    storage.set(TOKEN_KEY, d.token);
    setUser(d.user);
    setRider(d.rider);
    setStatus('authenticated');
    setSessionExpired(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      rider,
      setRider,
      refreshRider,
      isAuthenticated: status === 'authenticated',
      isChecking: status === 'checking',
      isApproved: rider?.accountStatus === 'APPROVED',
      sessionExpired,
      login: async (body) => startSession(await authApi.login(body)),
      register: async (body) => startSession(await authApi.register(body)),
      logout,
    }),
    [user, rider, status, sessionExpired, refreshRider, startSession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
