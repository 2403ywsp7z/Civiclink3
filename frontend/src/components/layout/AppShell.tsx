import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { RouteContent } from './RouteContent';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

const COLLAPSE_KEY = 'civiclink_sidebar_collapsed';
const SIDEBAR_ID = 'app-sidebar';

/**
 * Layout for signed-in pages: sidebar + slim header + content.
 *  - >= 1280px: sidebar expanded by default; the user's collapse choice persists.
 *  - 768-1279px: sidebar collapsed (icons) by default; can be expanded for the session.
 *  - < 768px: sidebar is an off-canvas drawer opened from the header.
 */
export const AppShell: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const isDesktop = useMediaQuery('(min-width: 1280px)');
  const isMobile = !useMediaQuery('(min-width: 768px)');

  const [desktopCollapsed, setDesktopCollapsed] = useState<boolean>(
    () => localStorage.getItem(COLLAPSE_KEY) === '1',
  );
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const collapsed = isDesktop ? desktopCollapsed : !tabletExpanded;

  const toggleSidebar = () => {
    if (isMobile) {
      setDrawerOpen((o) => !o);
    } else if (isDesktop) {
      setDesktopCollapsed((c) => {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
        return !c;
      });
    } else {
      setTabletExpanded((e) => !e);
    }
  };

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    toggleRef.current?.focus();
  }, []);

  // Drawer: Esc closes, body scroll locked, focus moved inside.
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    document.addEventListener('keydown', onKey);
    drawerRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen, closeDrawer]);

  // Leaving the mobile breakpoint or changing route closes the drawer.
  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);
  useEffect(() => {
    setDrawerOpen(false);
    setTabletExpanded(false);
  }, [location.pathname]);

  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-page text-fg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-fg focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Static sidebar (tablet/desktop) */}
      {!isMobile && (
        <div className="sticky top-0 h-screen shrink-0">
          <Sidebar id={SIDEBAR_ID} user={user} collapsed={collapsed} />
        </div>
      )}

      {/* Mobile drawer */}
      {isMobile && drawerOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={closeDrawer} aria-hidden="true" />
          <div ref={drawerRef} className="absolute inset-y-0 left-0 flex animate-slide-in-left motion-reduce:animate-none">
            <Sidebar id={SIDEBAR_ID} user={user} collapsed={false} onNavigate={() => setDrawerOpen(false)} />
            <button
              type="button"
              onClick={closeDrawer}
              className="ml-2 mt-3 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-card text-fg shadow-lg"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          user={user}
          isMobile={isMobile}
          sidebarExpanded={isMobile ? drawerOpen : !collapsed}
          onToggleSidebar={toggleSidebar}
          sidebarId={SIDEBAR_ID}
          toggleRef={toggleRef}
        />
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <RouteContent>{children}</RouteContent>
        </main>
      </div>
    </div>
  );
};
