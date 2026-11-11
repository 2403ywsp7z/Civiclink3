/**
 * Read a design token (see index.css) as a CSS colour string, for places that
 * cannot use Tailwind classes (Leaflet markers, canvas, confetti, SVG built in JS).
 * The value follows the active theme at the time of the call.
 */
export type TokenName =
  | 'page' | 'card' | 'card-muted' | 'line' | 'line-strong'
  | 'fg' | 'fg-secondary' | 'fg-muted'
  | 'primary' | 'primary-fg' | 'success' | 'warning' | 'danger' | 'info';

export function tokenColor(name: TokenName, alpha = 1): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim();
  if (!raw) return 'currentColor';
  const [r, g, b] = raw.split(/\s+/);
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
