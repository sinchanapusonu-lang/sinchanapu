import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setApiToken } from '../services/api';
import type { BootstrapStatus, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  bootstrapStatus: BootstrapStatus | null;
  refreshBootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (input: {
    full_name: string;
    email: string;
    password: string;
    role: 'student' | 'faculty';
  }) => Promise<User>;
  setupAdmin: (input: {
    full_name: string;
    email: string;
    password: string;
    setupSecret?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);

  const refreshBootstrap = useCallback(async () => {
    try {
      const status = await api.auth.bootstrapStatus();
      setBootstrapStatus(status);
    } catch {
      // Ignore transient bootstrap error
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [boot, session] = await Promise.allSettled([
          api.auth.bootstrapStatus(),
          api.auth.me(),
        ]);

        if (!active) return;

        if (boot.status === 'fulfilled') {
          setBootstrapStatus(boot.value);
        }
        if (session.status === 'fulfilled') {
          setApiToken(session.value.token);
          setUser(session.value.user);
        } else {
          setApiToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login({ email, password });
    setApiToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (input: {
      full_name: string;
      email: string;
      password: string;
      role: 'student' | 'faculty';
    }) => {
      const res = await api.auth.register(input);
      setApiToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const setupAdmin = useCallback(
    async (input: {
      full_name: string;
      email: string;
      password: string;
      setupSecret?: string;
    }) => {
      const res = await api.auth.setupAdmin(input);
      setApiToken(res.token);
      setUser(res.user);
      await refreshBootstrap();
      return res.user;
    },
    [refreshBootstrap]
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setApiToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        bootstrapStatus,
        refreshBootstrap,
        login,
        register,
        setupAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function getDashboardPathForRole(role: User['role']): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'faculty') return '/faculty/dashboard';
  return '/student/dashboard';
}
