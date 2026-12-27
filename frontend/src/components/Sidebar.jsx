import React, { useState } from 'react';
import { MessageSquare, CircleDashed, Users, LogOut, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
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
  onToast,
  children,
}) => {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const [showProfile, setShowProfile] = useState(false);

  if (showProfile) {
    return (
      <aside className="flex flex-col h-full w-full bg-white border-r border-wa-border">
        <ProfilePanel onClose={() => setShowProfile(false)} onToast={onToast} />
      </aside>
    );
  }

  return (
    <aside className="flex flex-col h-full w-full bg-white border-r border-wa-border">
      {/* Top User Header */}
      <header className="h-[64px] px-4 bg-wa-panel border-b border-wa-border flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setShowProfile(true)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-lg p-1 -ml-1 hover:bg-black/5 transition"
          title="View profile"
          aria-label="Open profile details"
        >
          <Avatar user={user} size="md" online={connected} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-wa-text truncate">{user?.name}</p>
            <p className="text-[11px] text-wa-muted flex items-center gap-1 truncate">
              {connected ? (
                <>
                  <Wifi className="w-3 h-3 text-wa-green shrink-0" />
                  <span className="truncate">@{user?.username}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-500 shrink-0" />
                  <span>Reconnecting...</span>
                </>
              )}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={logout}
          className="p-2 rounded-full text-wa-muted hover:text-red-600 hover:bg-black/5 transition shrink-0"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      {/* Navigation Tabs: Chats | Status | People */}
      <nav className="grid grid-cols-3 border-b border-wa-border bg-white shrink-0" aria-label="Main sections">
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
                  ? 'border-wa-green text-wa-greenDark bg-wa-green/5'
                  : 'border-transparent text-wa-muted hover:text-wa-text hover:bg-wa-panel/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.id === 'chats' && totalUnread > 0 && (
                <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-wa-green text-white text-[10px] font-bold flex items-center justify-center">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
              {tab.id === 'status' && hasUnviewedStatus && (
                <span className="w-2 h-2 rounded-full bg-wa-green" />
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
