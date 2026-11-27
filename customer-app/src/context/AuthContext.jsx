import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/index.js';
import { onUnauthorized, TOKEN_KEY } from '../api/client.js';
import { storage } from '../utils/storage.js';

const AuthContext = createContext(null);

/**
 * Holds the signed-in customer. The JWT lives in localStorage under a customer-app
 * specific key; on load we validate it with /auth/me. Any 401 from the API signs out.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(storage.get(TOKEN_KEY) ? 'checking' : 'guest');
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    storage.remove(TOKEN_KEY);
    setUser(null);
    setStatus('guest');
  }, []);

  useEffect(() => {
    if (status !== 'checking') return;
    authApi
      .me()
      .then((d) => {
        setUser(d.user);
        setStatus('authenticated');
      })
      .catch(() => logout());
  }, [status, logout]);

  useEffect(
    () =>
      onUnauthorized(() => {
        setSessionExpired(true);
        logout();
      }),
    [logout]
  );

  const startSession = useCallback(({ token, user: u }) => {
    storage.set(TOKEN_KEY, token);
    setUser(u);
    setStatus('authenticated');
    setSessionExpired(false);
  }, []);

  const login = useCallback(async (credentials) => {
    const d = await authApi.login(credentials);
    startSession(d);
    return d.user;
  }, [startSession]);

  const register = useCallback(async (body) => {
    const d = await authApi.register(body);
    startSession(d);
    return d.user;
  }, [startSession]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      isChecking: status === 'checking',
      sessionExpired,
      login,
      register,
      logout,
      startSession,
      setUser,
    }),
    [user, status, sessionExpired, login, register, logout, startSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
