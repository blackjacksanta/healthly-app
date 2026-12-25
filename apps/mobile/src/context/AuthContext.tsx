import type { UserSummary } from '@healthy/shared-types';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { mobileApi } from '@/lib/api';

interface AuthContextValue {
  user: UserSummary | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  signInGuest: () => Promise<void>;
  signInSso: (provider: 'google' | 'apple', idToken: string, name?: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await mobileApi.getMe();
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const signInGuest = useCallback(async () => {
    const res = await mobileApi.startGuestSession();
    setUser({
      ...res.user,
      image: res.user.image ?? null,
      created_at: new Date().toISOString(),
    });
  }, []);

  const signInSso = useCallback(
    async (provider: 'google' | 'apple', idToken: string, name?: string) => {
      const res = await mobileApi.signInWithSso({
        provider,
        id_token: idToken,
        name,
      });
      setUser({
        ...res.user,
        image: res.user.image ?? null,
        created_at: new Date().toISOString(),
      });
    },
    [],
  );

  const signOut = useCallback(async () => {
    await mobileApi.logout();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await mobileApi.deleteAccount();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, signInGuest, signInSso, signOut, deleteAccount }}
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
