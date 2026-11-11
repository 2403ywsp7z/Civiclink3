import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Role } from '../types';
import { api, ApiError, SESSION_EXPIRED_EVENT } from '../services/api';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  /** True until the stored session has been checked with /auth/me. */
  isLoading: boolean;
  /** Set when a signed-in session could not be renewed; cleared on the next sign-in. */
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: Parameters<typeof api.register>[0]) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (roles: Role | Role[]) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_KEY = 'civiclink_user';

function readCachedUser(): User | null {
  if (!localStorage.getItem('civiclink_access_token')) return null;
  try {
    const saved = localStorage.getItem(USER_KEY);
    return saved ? (JSON.parse(saved) as User) : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // The cached user lets a page reload render immediately; /auth/me then confirms it.
  const [user, setUser] = useState<User | null>(readCachedUser);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      if (!localStorage.getItem('civiclink_access_token')) {
        setUser(null);
        return;
      }
      const u = await api.getCurrentUser();
      setUser(u);
      localStorage.setItem(USER_KEY, JSON.stringify(u));
    } catch (err) {
      // 401 is handled by the session-expired event. A deactivated or deleted
      // account (403/404) signs out; a network or server error keeps the
      // cached session so a brief outage does not log the user out.
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        api.clearTokens();
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setSessionExpired(false);
    setUser(res.user);
  };

  const register = async (data: Parameters<typeof api.register>[0]) => {
    const res = await api.register(data);
    setSessionExpired(false);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      api.clearTokens();
      setSessionExpired(false);
      setUser(null);
    }
  };

  const hasRole = (roles: Role | Role[]): boolean => {
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    return Array.isArray(roles) ? roles.includes(user.role) : user.role === roles;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        sessionExpired,
        login,
        register,
        logout,
        hasRole,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
