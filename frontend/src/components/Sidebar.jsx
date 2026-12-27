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
      <aside className="flex flex-col h-full w-full bg-[#0b1929] border-r border-[#252d3e]">
        <ProfilePanel onClose={() => setShowProfile(false)} onToast={onToast} />
      </aside>
    );
  }

  return (
    <aside className="flex flex-col h-full w-full bg-[#0b1929] border-r border-[#252d3e]">
      {/* Top User Header */}
      <header className="h-[64px] pt-safe px-3.5 sm:px-4 bg-[#091522] border-b border-[#252d3e] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setShowProfile(true)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-xl p-1 -ml-1 hover:bg-[#3a3f50]/45 transition"
          title="View profile"
          aria-label="Open profile details"
        >
          <Avatar user={user} size="md" online={connected} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#f1f5f9] truncate">{user?.name}</p>
            <p className="text-[11px] text-[#c1a4d1] flex items-center gap-1 truncate">
              {connected ? (
                <>
                  <Wifi className="w-3 h-3 text-[#e4acfb] shrink-0" />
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

        <button
          type="button"
          onClick={logout}
          className="p-2.5 rounded-full text-[#c1a4d1] hover:text-[#f43f5e] hover:bg-[#f43f5e]/15 transition shrink-0"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      {/* Navigation Tabs: Chats | Status | People */}
      <nav
        className="grid grid-cols-3 border-b border-[#252d3e] bg-[#091522]/75 shrink-0"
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
                  ? 'border-[#0e6ddd] text-[#e4acfb] bg-[#0e6ddd]/15'
                  : 'border-transparent text-[#c1a4d1] hover:text-[#f1f5f9] hover:bg-[#3a3f50]/30'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.id === 'chats' && totalUnread > 0 && (
                <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0e6ddd] text-white text-[10px] font-bold flex items-center justify-center">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
              {tab.id === 'status' && hasUnviewedStatus && (
                <span className="w-2 h-2 rounded-full bg-[#e4acfb]" />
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
