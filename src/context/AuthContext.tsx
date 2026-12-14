import React, { createContext, useCallback, useContext, useState } from 'react';
import { api, setApiAuthToken } from '../services/api';
import type { CommutePreference, SafeUser } from '../types/transit';

interface AuthContextValue {
  user: SafeUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<SafeUser>;
  register: (data: {
    name: string;
    email: string;
    password: string;
    role: 'passenger' | 'driver';
  }) => Promise<SafeUser>;
  claimAdmin: (data: {
    name: string;
    email: string;
    password: string;
    passcode?: string;
  }) => Promise<SafeUser>;
  startDemoSession: (role: 'passenger' | 'driver') => Promise<SafeUser>;
  updateProfile: (patch: {
    name?: string;
    commutePreference?: CommutePreference;
    favoriteRouteIds?: string[];
  }) => Promise<SafeUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);

  const establishSession = useCallback((token: string, nextUser: SafeUser) => {
    setApiAuthToken(token);
    setUser(nextUser);
    return nextUser;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      return establishSession(res.token, res.user);
    },
    [establishSession]
  );

  const register = useCallback(
    async (data: { name: string; email: string; password: string; role: 'passenger' | 'driver' }) => {
      const res = await api.register(data);
      return establishSession(res.token, res.user);
    },
    [establishSession]
  );

  const claimAdmin = useCallback(
    async (data: { name: string; email: string; password: string; passcode?: string }) => {
      const res = await api.bootstrapAdmin(data);
      return establishSession(res.token, res.user);
    },
    [establishSession]
  );

  const startDemoSession = useCallback(
    async (role: 'passenger' | 'driver') => {
      const res = await api.startDemoSession(role);
      return establishSession(res.token, res.user);
    },
    [establishSession]
  );

  const updateProfile = useCallback(
    async (patch: {
      name?: string;
      commutePreference?: CommutePreference;
      favoriteRouteIds?: string[];
    }) => {
      const res = await api.updateProfile(patch);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        login,
        register,
        claimAdmin,
        startDemoSession,
        updateProfile,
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
