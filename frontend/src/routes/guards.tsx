import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldX, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/layout/AppShell';
import { PublicLayout } from '../components/layout/PublicLayout';
import { ROLE_HOME } from '../components/layout/navConfig';
import type { Role } from '../types';

export const FullPageSpinner: React.FC<{ label?: string }> = ({ label = 'Loading' }) => (
  <div className="flex min-h-[50vh] items-center justify-center bg-page" role="status" aria-live="polite">
    <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
    <span className="sr-only">{label}</span>
  </div>
);

/** Signed-in only. Unauthenticated visitors go to /login and come back afterwards. */
export const RequireAuth: React.FC = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (!user) {
    if (isLoading) return <FullPageSpinner label="Checking your session" />;
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
};

/** Role gate. The backend enforces the same rules; this only avoids showing pages that would fail. */
export const RequireRole: React.FC<{ roles: Role[] }> = ({ roles }) => {
  const { user } = useAuth();
  if (!user) return null;
  return roles.includes(user.role) ? <Outlet /> : <NotAuthorizedPage />;
};

/** Login/register: already signed-in users are sent to their dashboard. */
export const PublicOnly: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/' ? from : ROLE_HOME[user.role]} replace />;
  }
  return <Outlet />;
};

/** Public pages: inside the app shell when signed in, public layout otherwise. */
export const AdaptiveLayout: React.FC = () => {
  const { user } = useAuth();
  return user ? <AppShell /> : <PublicLayout />;
};

/** "/" shows the landing page to visitors and the dashboard to signed-in users. */
export const HomeRoute: React.FC<{ landing: React.ReactNode }> = ({ landing }) => {
  const { user } = useAuth();
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return <PublicLayout>{landing}</PublicLayout>;
};

export const NotAuthorizedPage: React.FC = () => {
  const { user } = useAuth();
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <ShieldX className="h-12 w-12 text-danger" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-bold text-fg">Not authorized</h1>
      <p className="mt-2 text-sm text-fg-secondary">Your account does not have access to this page.</p>
      {user && (
        <Link to={ROLE_HOME[user.role]} className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          Go to my dashboard
        </Link>
      )}
    </div>
  );
};

export const NotFoundPage: React.FC = () => (
  <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
    <h1 className="text-2xl font-bold text-fg">Page not found</h1>
    <p className="mt-2 text-sm text-fg-secondary">The page you requested does not exist.</p>
    <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
      Go home
    </Link>
  </div>
);
