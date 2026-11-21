import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { NotificationItem } from '../types';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  /** True when the last fetch failed; the UI then hides the unread badge. */
  notificationsError: boolean;
  showToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [notificationsError, setNotificationsError] = useState(false);

  const fetchNotifications = async () => {
    if (!isAuthenticated) return;
    try {
      const items = await api.getNotifications();
      setNotifications(items);
      setNotificationsError(false);
    } catch (e) {
      setNotificationsError(true);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchNotifications();
      // Poll only while the tab is visible; catch up as soon as it is shown again.
      const interval = setInterval(() => { if (!document.hidden) fetchNotifications(); }, 15000);
      const onVisible = () => { if (!document.hidden) fetchNotifications(); };
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        clearInterval(interval);
        document.removeEventListener('visibilitychange', onVisible);
      };
    }
    // Signed out: drop the previous user's notifications.
    setNotifications([]);
    setNotificationsError(false);
  }, [isAuthenticated]);

  const showToast = (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const markAsRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (e) {
      // ignore
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (e) {
      // ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        notificationsError,
        showToast,
        markAsRead,
        markAllAsRead,
        fetchNotifications,
      }}
    >
      {children}

      {/* Toast Notification Overlay */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-xl backdrop-blur-lg transition-all transform animate-in slide-in-from-bottom-2 ${
              t.type === 'success'
                ? 'bg-card/90 border-success/40 text-success '
                : t.type === 'error'
                ? 'bg-card/90 border-danger/40 text-danger '
                : t.type === 'warning'
                ? 'bg-card/90 border-warning/40 text-warning '
                : 'bg-card/90 border-primary/40 text-primary '
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-success" />}
              {t.type === 'error' && <AlertCircle className="w-5 h-5 text-danger" />}
              {t.type === 'warning' && <AlertTriangle className="w-5 h-5 text-warning" />}
              {t.type === 'info' && <Info className="w-5 h-5 text-primary" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm leading-tight text-fg">{t.title}</div>
              <div className="text-xs text-fg-secondary mt-1 line-clamp-2">{t.message}</div>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-fg-muted hover:text-fg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
