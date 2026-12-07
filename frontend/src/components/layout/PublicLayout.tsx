import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RouteContent } from './RouteContent';
import { Layers, Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const FOOTER_LINKS = [
  { to: '/#services', label: 'Citizen Services' },
  { to: '/track', label: 'Track Complaints' },
  { to: '/wards', label: 'Ward Information' },
  { to: '/projects', label: 'Projects' },
  { to: '/reels', label: 'Development Reels' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/cleaning', label: 'Cleaning Schedule' },
  { to: '/directory', label: 'Directory' },
  { to: '/emergency', label: 'Emergency Services' },
  { to: '/aaple-sarkar', label: 'Aaple Sarkar' },
  { to: '/#about', label: 'About CivicLink' },
];

const HEADER_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/#services', label: 'Citizen Services' },
  { to: '/services/ROADS_POTHOLES', label: 'Report an Issue' },
  { to: '/track', label: 'Track Complaints' },
  { to: '/preview/complaints', label: 'Workflow Preview' },
  { to: '/wards', label: 'Ward Information' },
  { to: '/emergency', label: 'Emergency Services' },
  { to: '/aaple-sarkar', label: 'Aaple Sarkar' },
  { to: '/#about', label: 'About CivicLink' },
];

/** Public layout while account access is temporarily unavailable. */
export const PublicLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname, location.hash]);

  return (
    <div className="flex min-h-screen flex-col bg-page text-fg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-fg focus:shadow-lg"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-header/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-3 rounded-lg" aria-label="CivicLink home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-fg">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-extrabold tracking-tight text-fg">CivicLink</span>
          </Link>
          <nav className="hidden items-center gap-1 xl:flex" aria-label="Main navigation">
            {HEADER_LINKS.map((item) => (
              <Link key={item.label} to={item.to} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-fg-secondary transition-colors hover:bg-card-muted hover:text-fg">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-fg-secondary hover:bg-card-muted hover:text-fg"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
            </button>
            <Link to="/login" className="inline-flex h-10 items-center rounded-lg px-3 text-xs font-semibold text-fg hover:bg-card-muted sm:px-4 sm:text-sm">Sign in</Link>
            <Link to="/register" className="inline-flex h-10 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-fg hover:bg-primary-hover sm:px-4 sm:text-sm">Sign up</Link>
            <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-fg-secondary hover:bg-card-muted hover:text-fg xl:hidden">
              {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {menuOpen && <nav className="border-t border-line bg-header px-4 py-2 xl:hidden" aria-label="Main navigation">
          <ul className="mx-auto grid max-w-7xl grid-cols-1 gap-1 sm:grid-cols-2">
            {HEADER_LINKS.map((item) => <li key={item.label}><Link to={item.to} onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-fg-secondary hover:bg-card-muted hover:text-fg">{item.label}</Link></li>)}
            <li className="flex gap-2 px-3 py-2"><Link to="/login" className="flex min-h-10 flex-1 items-center justify-center rounded-lg border border-line text-sm font-semibold text-fg">Sign in</Link><Link to="/register" className="flex min-h-10 flex-1 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-fg">Sign up</Link></li>
          </ul>
        </nav>}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <RouteContent>{children}</RouteContent>
      </main>

      <footer className="border-t border-line bg-sidebar">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-fg">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-extrabold text-fg">CivicLink</span>
            </div>
            <p className="text-sm text-fg-muted">
              Report civic issues, follow municipal projects and find public services.
            </p>
          </div>
          <nav aria-label="Public pages">
            <ul className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
              {FOOTER_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="inline-flex min-h-[44px] items-center text-fg-secondary hover:text-link">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-fg-muted sm:px-6 lg:px-8">© 2026 CivicLink</p>
        </div>
      </footer>
    </div>
  );
};
