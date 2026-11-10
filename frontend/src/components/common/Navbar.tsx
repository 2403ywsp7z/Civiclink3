import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { StatusBadge } from './StatusBadge';
import {
  Layers, ShieldAlert, Bell, LogOut, User as UserIcon,
  Menu, X, Sparkles, Building2, Video, Megaphone,
  PhoneCall, Calendar, MapPin, Compass, Sun, Moon,
  HardHat, Wrench, Activity, Clock
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, setCurrentTab }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const getDashboardTabForRole = () => {
    if (!user) return 'landing';
    switch (user.role) {
      case 'ADMIN': return 'admin-dashboard';
      case 'NAGAR_SEVAK': return 'nagarsevak-dashboard';
      case 'OFFICER': return 'officer-dashboard';
      case 'ENGINEER': return 'engineer-dashboard';
      case 'CONTRACTOR': return 'contractor-dashboard';
      case 'CITIZEN':
      default: return 'citizen-dashboard';
    }
  };

  // Base navigation links
  const baseNavLinks = [
    { id: 'landing', label: 'Home', icon: Layers },
    { id: 'projects', label: 'Projects', icon: Building2 },
    { id: 'reels', label: 'Development Reels', icon: Video },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'emergency', label: 'Emergency Contacts', icon: PhoneCall, highlight: true },
    { id: 'cleaning', label: 'Cleaning', icon: Calendar },
    { id: 'directory', label: 'Directory', icon: Compass },
  ];

  // Role-specific quick dashboard links
  const getRoleSpecificLinks = () => {
    if (!isAuthenticated || !user) return baseNavLinks;

    switch (user.role) {
      case 'NAGAR_SEVAK':
        return [
          { id: 'nagarsevak-dashboard', label: user.ward_number ? `Ward ${user.ward_number} Hub` : 'Ward Hub (Ward not assigned)', icon: Building2 },
          { id: 'projects', label: 'Ward Projects', icon: Building2 },
          { id: 'reels', label: 'Ward Reels', icon: Video },
          { id: 'announcements', label: 'Announcements', icon: Megaphone },
          { id: 'cleaning', label: 'Sanitation', icon: Calendar },
          { id: 'emergency', label: 'Emergency Contacts', icon: PhoneCall, highlight: true },
        ];
      case 'OFFICER':
        return [
          { id: 'officer-dashboard', label: 'Dept Queue', icon: Clock },
          { id: 'projects', label: 'Projects', icon: Building2 },
          { id: 'cleaning', label: 'Cleaning Rosters', icon: Calendar },
          { id: 'emergency', label: 'Emergency Contacts', icon: PhoneCall, highlight: true },
          { id: 'directory', label: 'Directory', icon: Compass },
        ];
      case 'ENGINEER':
        return [
          { id: 'engineer-dashboard', label: 'Technical Audits', icon: Wrench },
          { id: 'projects', label: 'Capital Works', icon: Building2 },
          { id: 'reels', label: 'Progress Reels', icon: Video },
          { id: 'directory', label: 'Directory', icon: Compass },
        ];
      case 'CONTRACTOR':
        return [
          { id: 'contractor-dashboard', label: 'Work Orders', icon: HardHat },
          { id: 'projects', label: 'Contracts', icon: Building2 },
          { id: 'reels', label: 'Reels Feed', icon: Video },
          { id: 'directory', label: 'Directory', icon: Compass },
        ];
      case 'ADMIN':
        return [
          { id: 'admin-dashboard', label: 'Control Center', icon: Activity },
          { id: 'projects', label: 'All Projects', icon: Building2 },
          { id: 'reels', label: 'Reels', icon: Video },
          { id: 'announcements', label: 'Announcements', icon: Megaphone },
          { id: 'emergency', label: 'Emergency Contacts', icon: PhoneCall, highlight: true },
        ];
      case 'CITIZEN':
      default:
        return [
          { id: 'citizen-dashboard', label: 'My Grievances', icon: Layers },
          { id: 'projects', label: 'Ward Projects', icon: Building2 },
          { id: 'reels', label: 'Development Reels', icon: Video },
          { id: 'announcements', label: 'Announcements', icon: Megaphone },
          { id: 'emergency', label: 'Emergency Contacts', icon: PhoneCall, highlight: true },
          { id: 'cleaning', label: 'Cleaning', icon: Calendar },
          { id: 'directory', label: 'Directory', icon: Compass },
        ];
    }
  };

  const navLinks = getRoleSpecificLinks();

  return (
    <header className="sticky top-0 z-40 bg-[#090d16]/80 backdrop-blur-xl border-b border-cyan-500/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        {/* Brand Logo */}
        <div
          onClick={() => setCurrentTab(isAuthenticated ? getDashboardTabForRole() : 'landing')}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 via-blue-600 to-emerald-500 p-0.5 shadow-glow-cyan transition-transform group-hover:scale-105">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Layers className="w-5 h-5 text-cyan-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                CIVICLINK
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800/60 hidden md:inline">
                SMART OS
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block">Unified Municipal Governance</p>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = currentTab === link.id;
            return (
              <button
                key={link.id}
                onClick={() => setCurrentTab(link.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                    : link.highlight
                    ? 'text-rose-400 hover:bg-rose-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Right Actions, Theme Toggle & Profile */}
        <div className="flex items-center gap-2.5">
          {/* Light / Dark Mode Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 transition-colors flex items-center justify-center"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400 animate-in spin-in-90" />
            ) : (
              <Moon className="w-4 h-4 text-cyan-400 animate-in spin-in-90" />
            )}
          </button>

          {/* Notifications Dropdown */}
          {isAuthenticated && (
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-bold flex items-center justify-center animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-slate-900 border border-cyan-500/30 shadow-2xl backdrop-blur-2xl p-4 z-50 animate-in fade-in zoom-in-95">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div className="font-bold text-sm text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-cyan-400" /> Notifications
                      {unreadCount > 0 && (
                        <span className="text-xs bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded-full">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllAsRead}
                        className="text-[11px] text-cyan-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/60 my-2">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        No notifications yet
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markAsRead(n.id);
                            if (n.link_url) {
                              setCurrentTab(getDashboardTabForRole());
                              setShowNotifications(false);
                            }
                          }}
                          className={`p-3 rounded-lg text-xs cursor-pointer transition-colors ${
                            !n.is_read ? 'bg-cyan-950/40 text-slate-200' : 'text-slate-400 hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="font-semibold text-slate-200">{n.title}</div>
                          <div className="text-slate-400 mt-0.5">{n.message}</div>
                          <div className="text-[10px] text-slate-500 mt-1">
                            {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile / Login CTA */}
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentTab(getDashboardTabForRole())}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 transition-all text-left group"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                  {user.full_name.charAt(0)}
                </div>
                <div className="hidden sm:block">
                  <div className="text-xs font-bold text-slate-200 group-hover:text-cyan-400 transition-colors leading-tight line-clamp-1">
                    {user.full_name}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <StatusBadge status={user.role} type="role" size="sm" />
                    {user.ward_number && (
                      <span className="text-[10px] text-slate-400">W-{user.ward_number}</span>
                    )}
                  </div>
                </div>
              </button>

              <button
                onClick={logout}
                title="Sign Out"
                className="p-2 rounded-xl bg-slate-800/60 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-700 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentTab('auth-login')}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 transition-all"
              >
                Sign In
              </button>
              <button
                onClick={() => setCurrentTab('auth-register')}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 shadow-glow-cyan transition-all"
              >
                Register Citizen
              </button>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-slate-900 border-b border-cyan-500/20 px-4 pt-2 pb-6 space-y-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <button
                key={link.id}
                onClick={() => {
                  setCurrentTab(link.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentTab === link.id
                    ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {link.label}
              </button>
            );
          })}
          {isAuthenticated && (
            <button
              onClick={() => {
                setCurrentTab(getDashboardTabForRole());
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-bold bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 mt-3"
            >
              <UserIcon className="w-4 h-4" />
              My Portal ({user?.role})
            </button>
          )}
        </div>
      )}
    </header>
  );
};
