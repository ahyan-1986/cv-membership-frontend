import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { authApi } from '@/api/auth';
import { tokenStorage, userStorage } from '@/api/client';
import type { AuthUser, AuthTokens } from '@/types';

interface TwoFAChallenge {
  twoFAToken: string;
  email: string;
}

interface AuthContextType {
  user: AuthUser | null;
  userRole: string | null;   // global platform role: 'super_admin' | 'user' | null
  isAuthenticated: boolean;
  isLoading: boolean;
  twoFAChallenge: TwoFAChallenge | null;
  login: (email: string, password: string) => Promise<AuthUser | null>;
  verify2FA: (code: string) => Promise<AuthUser | null>;
  clear2FAChallenge: () => void;
  establishSession: (tokens: AuthTokens, emailHint?: string) => Promise<AuthUser | null>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

async function fetchGlobalRole(): Promise<string | null> {
  try {
    const res = await authApi.getCustomClaim('role');
    return (res.data as any)?.data?.role ?? null;
  } catch {
    return null;
  }
}

async function fetchFullProfile(restoreDefault = false): Promise<Partial<AuthUser>> {
  try {
    const res = await authApi.getProfile();
    const d = (res.data as any)?.data ?? {};
    // Only restore default project on explicit login, not on every page refresh
    if (restoreDefault && d.defaultProjectId) {
      tokenStorage.setDefaultProjectId(d.defaultProjectId);
    }
    return {
      id: d.id ?? '',
      email: d.email ?? '',
      firstName: d.firstName ?? '',
      lastName: d.lastName ?? '',
      avatarUrl: d.avatarUrl ?? '',
      emailVerified: !!d.emailVerified,
      uiTheme: d.uiTheme ?? 'indigo',
      totpEnabled: !!d.totpEnabled,
      phone: d.phone ?? '',
      dateOfBirth: d.dateOfBirth ?? '',
      gender: d.gender ?? '',
      identityNumber: d.identityNumber ?? '',
      incomeTaxNo: d.incomeTaxNo ?? '',
      nationality: d.nationality ?? '',
      subscriptionPeriod: d.subscriptionPeriod ?? '',
      subscriptionStartedAt: d.subscriptionStartedAt ?? '',
      subscriptionExpiresAt: d.subscriptionExpiresAt ?? '',
    };
  } catch {
    return {};
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [twoFAChallenge, setTwoFAChallenge] = useState<TwoFAChallenge | null>(null);

  useEffect(() => {
    const token = tokenStorage.getToken();
    if (token) {
      const cached = userStorage.get();
      setUser({ id: '', email: cached?.email ?? '', appProjectList: [] });
      Promise.all([fetchGlobalRole(), fetchFullProfile()]).then(([role, profile]) => {
        setUserRole(role);
        setUser(prev => prev ? { ...prev, ...profile } : null);
      });
    }
    setIsLoading(false);
  }, []);

  const refreshProfile = async () => {
    const profile = await fetchFullProfile();
    setUser(prev => prev ? { ...prev, ...profile } : null);
  };

  const establishSession = async (tokens: AuthTokens, emailHint?: string) => {
    tokenStorage.setTokens(tokens.token, tokens.refreshToken);
    userStorage.set({ email: emailHint ?? '', appProjectList: [] });
    const [role, profile] = await Promise.all([fetchGlobalRole(), fetchFullProfile(true)]);
    setUserRole(role);
    const fullUser: AuthUser = {
      id: profile.id ?? '',
      email: profile.email ?? emailHint ?? '',
      firstName: profile.firstName,
      lastName: profile.lastName,
      avatarUrl: profile.avatarUrl,
      emailVerified: profile.emailVerified,
      appProjectList: [],
      phone: profile.phone,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
      identityNumber: profile.identityNumber,
      incomeTaxNo: profile.incomeTaxNo,
      nationality: profile.nationality,
      subscriptionPeriod: profile.subscriptionPeriod,
      subscriptionStartedAt: profile.subscriptionStartedAt,
      subscriptionExpiresAt: profile.subscriptionExpiresAt,
    };
    setUser(fullUser);
    return fullUser;
  };

  const login = async (email: string, password: string) => {
    const res = await authApi.login({
      identifierType: 'EMAIL',
      identifier: email,
      password,
    });
    const resData = res.data as any;
    const body = resData?.data ?? resData;

    // If 2FA is required, store the challenge and return null (no session yet)
    if (body?.requires2FA) {
      setTwoFAChallenge({ twoFAToken: body.twoFAToken, email });
      return null;
    }

    const tokens: AuthTokens = body?.token
      ? { token: body.token, refreshToken: body.refreshToken }
      : body;
    return establishSession(tokens, email);
  };

  const verify2FA = async (code: string) => {
    if (!twoFAChallenge) throw new Error('No 2FA challenge pending');
    const res = await authApi.verify2FA(twoFAChallenge.twoFAToken, code);
    const tokens = (res.data as any)?.data ?? res.data;
    const email = twoFAChallenge.email;
    setTwoFAChallenge(null);
    return establishSession(tokens, email);
  };

  const clear2FAChallenge = () => setTwoFAChallenge(null);

  const logout = () => {
    tokenStorage.clear();
    userStorage.clear();
    setUser(null);
    setUserRole(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, userRole, isAuthenticated: !!user, isLoading, twoFAChallenge, login, verify2FA, clear2FAChallenge, establishSession, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
