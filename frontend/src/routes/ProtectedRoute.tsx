import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotAuthorizedPage } from '../pages/NotAuthorized';
import { FullPageSpinner } from './guards';
import type { Role } from '../types';

/** Kept for the dormant auth page so it can be restored later. */
export interface LoginRedirectState {
  from?: string;
  reason?: 'expired';
}

/**
 * Signed-in only. Visitors return to the public home while account access is
 * unavailable. Because the check runs on every
 * render, the back button cannot reopen a page after logout.
 */
export const RequireAuth: React.FC = () => {
  const { user, isLoading } = useAuth();
  if (!user) {
    if (isLoading && localStorage.getItem('civiclink_access_token')) {
      return <FullPageSpinner label="Checking your session" />;
    }
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
};

/** Role gate. The backend enforces the same rules; this only avoids showing pages that would fail. */
export const RequireRole: React.FC<{ roles: Role[] }> = ({ roles }) => {
  const { user } = useAuth();
  if (!user) return null;
  return roles.includes(user.role) ? <Outlet /> : <NotAuthorizedPage />;
};
