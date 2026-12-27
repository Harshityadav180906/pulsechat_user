import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  CircleDashed,
  Users,
  LogOut,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  Bell,
  BellOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useTheme } from '../context/ThemeContext';
import {
  isNotificationSupported,
  getNotificationPermission,
  getNotificationPref,
  enablePushNotifications,
  disablePushNotifications,
} from '../utils/notifications';
import { ringtone } from '../utils/ringtone';
import Avatar from './Avatar';
import ProfilePanel from './ProfilePanel';

const TABS = [
  { id: 'chats', label: 'Chats', icon: MessageSquare },
  { id: 'status', label: 'Status', icon: CircleDashed },
  { id: 'people', label: 'People', icon: Users },
];

const Sidebar = ({
  activeTab,
  onTabChange,
  totalUnread,
  hasUnviewedStatus,
  notifVersion = 0,
  onToast,
  children,
}) => {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const { isDark, toggleTheme } = useTheme();
  const [showProfile, setShowProfile] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [notifOn, setNotifOn] = useState(() => getNotificationPref());

  useEffect(() => {
    setNotifPerm(getNotificationPermission());
    setNotifOn(getNotificationPref());
  }, [showProfile, notifVersion]);

  const handleBellClick = async () => {
    if (!isNotificationSupported()) {
      onToast?.('Your browser does not support push notifications.', 'error');
      return;
    }
    if (notifPerm === 'granted' && notifOn) {
      await disablePushNotifications();
      setNotifOn(false);
      onToast?.('Notifications turned off.', 'info');
      return;
    }
    try {
      const res = await enablePushNotifications();
      setNotifPerm('granted');
      setNotifOn(true);
      ringtone.playMessageBell();
      onToast?.(res.message, 'success');
    } catch (err) {
      setNotifPerm(getNotificationPermission());
      setNotifOn(getNotificationPref());
      onToast?.(err.message || 'Could not enable notifications.', 'error');
    }
  };

  if (showProfile) {
    return (
      <aside className="flex flex-col h-full w-full bg-theme-surface border-r border-theme-border">
        <ProfilePanel onClose={() => setShowProfile(false)} onToast={onToast} />
      </aside>
    );
  }

  return (
    <aside className="flex flex-col h-full w-full bg-theme-surface border-r border-theme-border">
      {/* Top User Header */}
      <header className="h-[64px] pt-safe px-3.5 sm:px-4 bg-theme-header border-b border-theme-border flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setShowProfile(true)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-xl p-1 -ml-1 hover:bg-theme-hover/45 transition"
          title="View profile"
          aria-label="Open profile details"
        >
          <Avatar user={user} size="md" online={connected} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-theme-text truncate">{user?.name}</p>
            <p className="text-[11px] text-theme-muted flex items-center gap-1 truncate">
              {connected ? (
                <>
                  <Wifi className="w-3 h-3 text-theme-accent shrink-0" />
                  <span className="truncate">@{user?.username}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>Reconnecting...</span>
                </>
              )}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={handleBellClick}
              className={`p-2 rounded-full transition ${
                notifPerm === 'granted' && notifOn
                  ? 'text-theme-accent hover:bg-theme-hover/50'
                  : 'text-theme-muted hover:text-theme-accent hover:bg-theme-hover/50'
              }`}
              title={
                notifPerm === 'granted' && notifOn
                  ? 'Notifications on (tap to mute)'
                  : 'Turn on notifications & bell'
              }
              aria-label={
                notifPerm === 'granted' && notifOn
                  ? 'Turn off notifications'
                  : 'Turn on notifications'
              }
            >
              {notifPerm === 'denied' || (notifPerm === 'granted' && !notifOn) ? (
                <BellOff className={`w-4 h-4 ${notifPerm === 'denied' ? 'text-theme-danger' : ''}`} />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-full text-theme-muted hover:text-theme-accent hover:bg-theme-hover/50 transition"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-full text-theme-muted hover:text-theme-danger hover:bg-theme-danger/15 transition"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Navigation Tabs: Chats | Status | People */}
      <nav
        className="grid grid-cols-3 border-b border-theme-border bg-theme-header/75 shrink-0"
        aria-label="Main sections"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition ${
                active
                  ? 'border-theme-primary text-theme-accent bg-theme-primary/15'
                  : 'border-transparent text-theme-muted hover:text-theme-text hover:bg-theme-hover/30'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.id === 'chats' && totalUnread > 0 && (
                <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-theme-primary text-white text-[10px] font-bold flex items-center justify-center">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
              {tab.id === 'status' && hasUnviewedStatus && (
                <span className="w-2 h-2 rounded-full bg-theme-accent" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Active tab body */}
      <div className="flex-1 overflow-hidden">{children}</div>
    </aside>
  );
};

export default Sidebar;
