import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotAuthorizedPage } from '../pages/NotAuthorized';
import { FullPageSpinner } from './guards';
import type { Role } from '../types';

/** State passed to /login so it can return the user and explain why. */
export interface LoginRedirectState {
  from?: string;
  reason?: 'expired';
}

/**
 * Signed-in only. Visitors (and users whose session expired) go to /login and
 * return to the requested page afterwards. Because the check runs on every
 * render, the back button cannot reopen a page after logout.
 */
export const RequireAuth: React.FC = () => {
  const { user, isLoading, sessionExpired } = useAuth();
  const location = useLocation();
  if (!user) {
    if (isLoading && localStorage.getItem('civiclink_access_token')) {
      return <FullPageSpinner label="Checking your session" />;
    }
    const state: LoginRedirectState = {
      from: location.pathname + location.search,
      ...(sessionExpired ? { reason: 'expired' as const } : {}),
    };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
};

/** Role gate. The backend enforces the same rules; this only avoids showing pages that would fail. */
export const RequireRole: React.FC<{ roles: Role[] }> = ({ roles }) => {
  const { user } = useAuth();
  if (!user) return null;
  return roles.includes(user.role) ? <Outlet /> : <NotAuthorizedPage />;
};
