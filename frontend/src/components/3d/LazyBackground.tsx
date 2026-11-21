import React, { lazy, Suspense } from 'react';

// Three.js (~500 kB) is downloaded only on the landing page, and never when
// the user prefers reduced motion (the static backdrop needs no WebGL).
const AntigravityImpl = lazy(() => import('./AntigravityBackground').then((m) => ({ default: m.AntigravityBackground })));

type Props = React.ComponentProps<typeof AntigravityImpl>;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const AntigravityBackground: React.FC<Props> = (props) => {
  if (reducedMotion()) {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-page">
        <div className="absolute left-1/4 top-1/4 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-info/10 blur-3xl" />
      </div>
    );
  }
  return (
    <Suspense fallback={null}>
      <AntigravityImpl {...props} />
    </Suspense>
  );
};
