import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react';
import { setAdminToken, getAdminToken } from '@/infra/httpServerClient';

interface AdminAuthState {
  isAuthenticated: boolean;
  login: (token: string) => void;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthState | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [authenticated, setAuthenticated] = useState(() => !!getAdminToken());

  const login = useCallback((token: string) => {
    setAdminToken(token);
    setAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    setAdminToken(null);
    setAuthenticated(false);
  }, []);

  const value = useMemo(
    () => ({ isAuthenticated: authenticated, login, logout }),
    [authenticated, login, logout],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthState {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
