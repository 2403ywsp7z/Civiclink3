import React, { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { PageSkeleton } from '../common/Skeleton';

/**
 * Page area for both layouts: lazily loaded pages show a skeleton while
 * their chunk downloads, and a render error is contained to the page
 * (cleared when the route changes).
 */
export const RouteContent: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageSkeleton />}>{children ?? <Outlet />}</Suspense>
    </ErrorBoundary>
  );
};
