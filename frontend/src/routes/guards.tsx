import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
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

/** A return path is used only if it is not another role's dashboard. */
function canReturnTo(role: Role, path: string): boolean {
  if (path === '/' || path.startsWith('/login') || path.startsWith('/register')) return false;
  return !(Object.entries(ROLE_HOME) as [Role, string][]).some(
    ([r, home]) => r !== role && (path === home || path.startsWith(`${home}/`)),
  );
}

/** Login/register: already signed-in users are sent to their dashboard. */
export const PublicOnly: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && canReturnTo(user.role, from) ? from : ROLE_HOME[user.role]} replace />;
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

export const NotFoundPage: React.FC = () => (
  <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
    <h1 className="text-2xl font-bold text-fg">Page not found</h1>
    <p className="mt-2 text-sm text-fg-secondary">The page you requested does not exist.</p>
    <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
      Go home
    </Link>
  </div>
);
