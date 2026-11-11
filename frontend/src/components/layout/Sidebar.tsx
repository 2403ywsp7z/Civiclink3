import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Layers } from 'lucide-react';
import type { User } from '../../types';
import { NAV_BY_ROLE, ROLE_HOME, ROLE_LABEL } from './navConfig';

interface SidebarProps {
  user: User;
  collapsed: boolean;
  /** Called after a link is activated (used to close the mobile drawer). */
  onNavigate?: () => void;
  id?: string;
}

interface TooltipState {
  label: string;
  top: number;
}

/**
 * Role-filtered sidebar. When collapsed it shows icons only; labels are then
 * exposed through aria-label and a fixed-position tooltip (fixed so the
 * scrollable nav cannot clip it).
 */
export const Sidebar: React.FC<SidebarProps> = ({ user, collapsed, onNavigate, id }) => {
  const groups = NAV_BY_ROLE[user.role] ?? [];
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const showTip = (label: string) => (e: React.SyntheticEvent<HTMLElement>) => {
    if (!collapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({ label, top: rect.top + rect.height / 2 });
  };
  const hideTip = () => setTooltip(null);

  return (
    <aside
      id={id}
      aria-label="Main navigation"
      className={`flex h-full flex-col bg-sidebar border-r border-line transition-[width] duration-200 ease-out motion-reduce:transition-none ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Logo */}
      <NavLink
        to={ROLE_HOME[user.role]}
        onClick={onNavigate}
        className={`flex h-16 shrink-0 items-center gap-3 border-b border-line ${collapsed ? 'justify-center px-0' : 'px-5'}`}
        aria-label="CivicLink home"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
          <Layers className="h-5 w-5" aria-hidden="true" />
        </span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="block text-base font-extrabold tracking-tight text-fg">CivicLink</span>
            <span className="block text-[11px] text-fg-muted">Municipal services</span>
          </span>
        )}
      </NavLink>

      {/* Scrollable nav */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4" onScroll={hideTip}>
        {groups.map((group, gi) => (
          <div key={group.label} className={gi > 0 ? 'mt-5' : ''}>
            {collapsed ? (
              gi > 0 && <div className="mx-2 mb-3 border-t border-line" aria-hidden="true" />
            ) : (
              <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                {group.label}
              </div>
            )}
            <ul className="space-y-1" aria-label={collapsed ? group.label : undefined}>
              {group.items.map((navItem) => {
                const Icon = navItem.icon;
                return (
                  <li key={navItem.path}>
                    <NavLink
                      to={navItem.path}
                      end
                      onClick={onNavigate}
                      aria-label={collapsed ? navItem.label : undefined}
                      onMouseEnter={showTip(navItem.label)}
                      onMouseLeave={hideTip}
                      onFocus={showTip(navItem.label)}
                      onBlur={hideTip}
                      className={({ isActive }) =>
                        `group relative flex min-h-[44px] items-center gap-3 rounded-lg text-sm font-medium transition-colors ${
                          collapsed ? 'justify-center px-0' : 'px-3'
                        } ${
                          isActive
                            ? 'bg-primary/10 text-fg'
                            : 'text-fg-secondary hover:bg-card-muted hover:text-fg'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-primary"
                              aria-hidden="true"
                            />
                          )}
                          <Icon
                            className={`h-5 w-5 shrink-0 ${isActive ? 'text-primary' : 'text-fg-muted group-hover:text-fg'}`}
                            aria-hidden="true"
                          />
                          {!collapsed && <span className="truncate">{navItem.label}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer: who is signed in */}
      <div className={`shrink-0 border-t border-line p-3 ${collapsed ? 'flex justify-center' : ''}`}>
        <div className={`flex items-center gap-3 ${collapsed ? '' : 'px-2'}`} title={collapsed ? `${user.full_name} · ${ROLE_LABEL[user.role]}` : undefined}>
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card-muted text-sm font-bold text-fg"
            aria-hidden="true"
          >
            {user.full_name.charAt(0).toUpperCase()}
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-fg">{user.full_name}</div>
              <div className="truncate text-xs text-fg-muted">{ROLE_LABEL[user.role]}</div>
            </div>
          )}
          {collapsed && <span className="sr-only">{`${user.full_name}, ${ROLE_LABEL[user.role]}`}</span>}
        </div>
      </div>

      {collapsed && tooltip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[70] -translate-y-1/2 whitespace-nowrap rounded-md border border-line bg-card px-2.5 py-1.5 text-xs font-medium text-fg shadow-lg"
          style={{ top: tooltip.top, left: 80 }}
        >
          {tooltip.label}
        </div>
      )}
    </aside>
  );
};
