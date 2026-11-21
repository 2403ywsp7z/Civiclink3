import React from 'react';

/** Placeholder block shown while content loads. Pulse is disabled by the global reduced-motion rule. */
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-lg bg-card-muted ${className}`} />
);

/** A few card-shaped skeletons with an accessible loading label. */
export const SkeletonList: React.FC<{ rows?: number; label?: string }> = ({ rows = 3, label = 'Loading' }) => (
  <div role="status" aria-live="polite" className="space-y-3">
    <span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="rounded-xl border border-line bg-card p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-3 h-3 w-full" />
        <Skeleton className="mt-2 h-3 w-2/3" />
      </div>
    ))}
  </div>
);

/** Route-level fallback while a lazily loaded page downloads. */
export const PageSkeleton: React.FC = () => (
  <div role="status" aria-live="polite" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <span className="sr-only">Loading page</span>
    <Skeleton className="h-28 w-full rounded-2xl" />
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
    <Skeleton className="mt-6 h-64 w-full rounded-2xl" />
  </div>
);
