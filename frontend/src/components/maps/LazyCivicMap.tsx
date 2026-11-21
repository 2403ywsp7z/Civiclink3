import React, { lazy, Suspense } from 'react';
import { Skeleton } from '../common/Skeleton';

// Leaflet (~150 kB) is downloaded only when a map is actually shown.
const LiveCivicMapImpl = lazy(() => import('./LiveCivicMap').then((m) => ({ default: m.LiveCivicMap })));

type Props = React.ComponentProps<typeof LiveCivicMapImpl>;

export const LiveCivicMap: React.FC<Props> = (props) => (
  <Suspense fallback={<div role="status" aria-label="Loading map"><Skeleton className="h-[520px] w-full rounded-2xl" /></div>}>
    <LiveCivicMapImpl {...props} />
  </Suspense>
);
