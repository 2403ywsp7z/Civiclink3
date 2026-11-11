import {
  Activity, BarChart3, Building2, Calendar, ClipboardList, Compass,
  HardHat, KeyRound, Map, Megaphone, MessageSquare, PhoneCall,
  PlusCircle, Settings, ShieldAlert, User as UserIcon, Users, Video, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Role } from '../../types';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Landing route for each role after sign-in. */
export const ROLE_HOME: Record<Role, string> = {
  CITIZEN: '/citizen',
  NAGAR_SEVAK: '/nagarsevak',
  OFFICER: '/officer',
  ENGINEER: '/engineer',
  CONTRACTOR: '/contractor',
  ADMIN: '/admin',
};

export const ROLE_LABEL: Record<Role, string> = {
  CITIZEN: 'Citizen',
  NAGAR_SEVAK: 'Nagar Sevak',
  OFFICER: 'Officer',
  ENGINEER: 'Engineer',
  CONTRACTOR: 'Contractor',
  ADMIN: 'Administrator',
};

const PROFILE: NavGroup = {
  label: 'Account',
  items: [{ label: 'My Profile', path: '/profile', icon: UserIcon }],
};

const item = (label: string, path: string, icon: LucideIcon): NavItem => ({ label, path, icon });

const PROJECTS = item('Projects', '/projects', Building2);
const REELS = item('Development Reels', '/reels', Video);
const ANNOUNCEMENTS = item('Announcements', '/announcements', Megaphone);
const CLEANING = item('Cleaning Schedule', '/cleaning', Calendar);
const DIRECTORY = item('Directory', '/directory', Compass);
const EMERGENCY = item('Emergency', '/emergency', PhoneCall);

/**
 * Approved sidebar menu per role (Task 9, Phase 0). Every item points at an
 * existing page backed by an existing endpoint.
 */
export const NAV_BY_ROLE: Record<Role, NavGroup[]> = {
  CITIZEN: [
    {
      label: 'My Area',
      items: [
        item('My Complaints', '/citizen', ClipboardList),
        item('Report Issue', '/citizen/report', PlusCircle),
      ],
    },
    { label: 'City', items: [PROJECTS, REELS, ANNOUNCEMENTS, CLEANING, DIRECTORY, EMERGENCY] },
    PROFILE,
  ],
  NAGAR_SEVAK: [
    {
      label: 'Ward',
      items: [
        item('Overview', '/nagarsevak', Activity),
        item('Complaints', '/nagarsevak/complaints', ClipboardList),
        item('Projects', '/nagarsevak/projects', Building2),
        item('Reels', '/nagarsevak/reels', Video),
        item('Cleaning', '/nagarsevak/cleaning', Calendar),
        item('Announcements', '/nagarsevak/announcements', Megaphone),
        item('Feedback', '/nagarsevak/feedback', MessageSquare),
        item('Analytics', '/nagarsevak/analytics', BarChart3),
      ],
    },
    { label: 'City', items: [DIRECTORY, EMERGENCY] },
    PROFILE,
  ],
  OFFICER: [
    { label: 'Work', items: [item('Department Queue', '/officer', ClipboardList)] },
    { label: 'City', items: [PROJECTS, CLEANING, ANNOUNCEMENTS, DIRECTORY, EMERGENCY] },
    PROFILE,
  ],
  ENGINEER: [
    {
      label: 'Work',
      items: [
        item('Assigned Complaints', '/engineer', Wrench),
        item('My Projects', '/engineer/projects', Building2),
      ],
    },
    { label: 'City', items: [REELS, DIRECTORY] },
    PROFILE,
  ],
  CONTRACTOR: [
    { label: 'Work', items: [item('My Contracts', '/contractor', HardHat)] },
    { label: 'City', items: [REELS, DIRECTORY] },
    PROFILE,
  ],
  ADMIN: [
    {
      label: 'Control',
      items: [
        item('Overview', '/admin', BarChart3),
        item('Users', '/admin/users', Users),
        item('Roles & Permissions', '/admin/roles', KeyRound),
        item('Audit Log', '/admin/audit', ShieldAlert),
        item('City Map', '/admin/map', Map),
        item('Integrations', '/admin/integrations', Settings),
      ],
    },
    {
      label: 'Content',
      items: [item('Emergency Contacts', '/emergency', PhoneCall), PROJECTS, REELS, ANNOUNCEMENTS],
    },
    PROFILE,
  ],
};

/** Titles for routes that are not in a role's menu (e.g. public pages). */
const EXTRA_TITLES: Record<string, string> = {
  '/': 'Home',
  '/projects': 'Projects',
  '/reels': 'Development Reels',
  '/announcements': 'Announcements',
  '/cleaning': 'Cleaning Schedule',
  '/directory': 'Directory',
  '/emergency': 'Emergency Services',
  '/profile': 'My Profile',
  '/not-authorized': 'Not authorized',
};

/** Breadcrumb for the header: [group, page] when the page is in the menu. */
export function breadcrumbFor(role: Role | undefined, pathname: string): string[] {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (role) {
    for (const group of NAV_BY_ROLE[role]) {
      const hit = group.items.find((i) => i.path === path);
      if (hit) return group.label === 'Account' ? [hit.label] : [group.label, hit.label];
    }
  }
  return [EXTRA_TITLES[path] ?? 'CivicLink'];
}
