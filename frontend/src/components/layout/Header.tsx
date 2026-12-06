import React, { useCallback, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { useDismiss } from '../../hooks/useDismiss';
import type { User } from '../../types';
import { breadcrumbFor, ROLE_HOME, ROLE_LABEL } from './navConfig';

interface HeaderProps {
  user: User;
  isMobile: boolean;
  sidebarExpanded: boolean;
  onToggleSidebar: () => void;
  sidebarId: string;
  toggleRef: React.RefObject<HTMLButtonElement>;
}

const iconBtn =
  'relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-fg-secondary hover:bg-card-muted hover:text-fg transition-colors';

export const Header: React.FC<HeaderProps> = ({
  user, isMobile, sidebarExpanded, onToggleSidebar, sidebarId, toggleRef,
}) => {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, notificationsError, markAsRead, markAllAsRead } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const crumbs = breadcrumbFor(user.role, location.pathname);

  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const bellBtnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBell = useCallback(() => setBellOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useDismiss(bellRef, bellOpen, closeBell, bellBtnRef);
  useDismiss(menuRef, menuOpen, closeMenu, menuBtnRef);

  const showBadge = !notificationsError && unreadCount > 0;

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-header/95 px-3 backdrop-blur sm:px-4">
      <button
        ref={toggleRef}
        type="button"
        onClick={onToggleSidebar}
        className={iconBtn}
        aria-label={isMobile ? 'Open navigation menu' : sidebarExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
        aria-expanded={sidebarExpanded}
        aria-controls={sidebarId}
      >
        {isMobile ? (
          <Menu className="h-5 w-5" aria-hidden="true" />
        ) : sidebarExpanded ? (
          <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
        ) : (
          <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {/* Title / breadcrumb */}
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <li key={`${c}-${i}`} className="flex min-w-0 items-center gap-1.5">
                {i > 0 && <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />}
                <span
                  className={last ? 'truncate text-base font-semibold text-fg' : 'hidden truncate text-fg-muted sm:inline'}
                  aria-current={last ? 'page' : undefined}
                >
                  {c}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Notifications */}
      <div className="relative" ref={bellRef}>
        <button
          ref={bellBtnRef}
          type="button"
          onClick={() => setBellOpen((o) => !o)}
          className={iconBtn}
          aria-label={showBadge ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          aria-haspopup="dialog"
          aria-expanded={bellOpen}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {showBadge && (
            <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-page">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
        {bellOpen && (
          <div
            role="dialog"
            aria-label="Notifications"
            className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-card p-3 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-sm font-semibold text-fg">Notifications</span>
              {showBadge && (
                <button type="button" onClick={markAllAsRead} className="rounded px-2 py-1 text-xs font-medium text-link hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto py-1">
              {notificationsError ? (
                <p className="px-2 py-6 text-center text-sm text-fg-muted">Notifications could not be loaded.</p>
              ) : notifications.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-fg-muted">No notifications yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!n.is_read) markAsRead(n.id);
                          if (n.link_url) {
                            navigate(ROLE_HOME[user.role]);
                            setBellOpen(false);
                          }
                        }}
                        className={`w-full rounded-lg px-2 py-2.5 text-left text-sm hover:bg-card-muted ${n.is_read ? '' : 'bg-primary/5'}`}
                      >
                        <span className="flex items-start gap-2">
                          {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                          <span className="min-w-0">
                            <span className="block font-medium text-fg">{n.title}</span>
                            <span className="block text-fg-secondary">{n.message}</span>
                            <span className="mt-0.5 block text-xs text-fg-muted">
                              {new Date(n.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Theme */}
      <button
        type="button"
        onClick={toggleTheme}
        className={iconBtn}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {theme === 'dark' ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
      </button>

      {/* Avatar menu */}
      <div className="relative" ref={menuRef}>
        <button
          ref={menuBtnRef}
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="flex h-11 items-center gap-2 rounded-lg pl-1.5 pr-2 hover:bg-card-muted"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Account menu for ${user.full_name}`}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-fg" aria-hidden="true">
            {user.full_name.charAt(0).toUpperCase()}
          </span>
          <ChevronDown className="hidden h-4 w-4 text-fg-muted sm:block" aria-hidden="true" />
        </button>
        {menuOpen && (
          <div role="menu" aria-label="Account" className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-line bg-card p-1.5 shadow-xl">
            <div className="border-b border-line px-3 py-2.5" role="presentation">
              <div className="truncate text-sm font-semibold text-fg">{user.full_name}</div>
              <div className="truncate text-xs text-fg-muted">{user.email}</div>
              <span className="mt-1.5 inline-block rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-fg">
                {ROLE_LABEL[user.role]}
              </span>
            </div>
            <Link
              role="menuitem"
              to="/profile"
              onClick={() => setMenuOpen(false)}
              className="mt-1 flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm text-fg hover:bg-card-muted"
            >
              <UserIcon className="h-4 w-4 text-fg-muted" aria-hidden="true" /> My Profile
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={handleLogout}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 text-sm text-danger hover:bg-card-muted"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
