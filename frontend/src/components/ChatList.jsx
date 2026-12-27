import React, { useState } from 'react';
import {
  Search,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Video,
  MessageSquarePlus,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatChatListTime } from '../utils/format';
import Avatar from './Avatar';

const ChatList = ({
  conversations,
  selectedPeerId,
  typingMap,
  loading,
  onSelectChat,
  onSwitchToPeople,
}) => {
  const { user } = useAuth();
  const { isOnline } = useSocket();
  const [search, setSearch] = useState('');

  const filtered = conversations.filter((conv) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      conv.peer.name.toLowerCase().includes(q) ||
      conv.peer.username.toLowerCase().includes(q)
    );
  });

  const renderPreview = (conv) => {
    if (typingMap[conv.peer._id]) {
      return <span className="text-wa-green font-medium">typing...</span>;
    }

    const msg = conv.lastMessage;
    if (!msg) {
      return <span className="italic text-wa-muted/80">Tap to start chatting</span>;
    }

    const isMine = msg.sender === user?._id || msg.sender?._id === user?._id;

    return (
      <span className="flex items-center gap-1 truncate">
        {isMine && (
          <span className="shrink-0">
            {msg.status === 'read' ? (
              <CheckCheck className="w-3.5 h-3.5 text-wa-blue" />
            ) : msg.status === 'delivered' ? (
              <CheckCheck className="w-3.5 h-3.5 text-wa-muted" />
            ) : (
              <Check className="w-3.5 h-3.5 text-wa-muted" />
            )}
          </span>
        )}
        {msg.type === 'image' && <ImageIcon className="w-3.5 h-3.5 shrink-0 text-wa-muted" />}
        {msg.type === 'video' && <Video className="w-3.5 h-3.5 shrink-0 text-wa-muted" />}
        <span className="truncate">
          {msg.text || (msg.type === 'image' ? 'Photo' : msg.type === 'video' ? 'Video' : '')}
        </span>
      </span>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Search bar */}
      <div className="p-2.5 border-b border-wa-border">
        <div className="relative">
          <Search className="w-4 h-4 text-wa-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-wa-panel text-sm text-wa-text placeholder:text-wa-muted focus:outline-none focus:ring-2 focus:ring-wa-green/30"
          />
        </div>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto custom-scroll divide-y divide-wa-border/60">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-14 text-wa-muted">
            <Loader2 className="w-6 h-6 animate-spin text-wa-green" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center text-wa-muted">
            <MessageSquarePlus className="w-10 h-10 opacity-30 mb-3" />
            <p className="text-sm font-medium text-wa-text">
              {conversations.length === 0 ? 'No mutual contacts yet' : 'No matching chats'}
            </p>
            <p className="text-xs mt-1 leading-relaxed">
              {conversations.length === 0
                ? 'Head to the People tab to find users and follow each other to start messaging.'
                : 'Try a different search query.'}
            </p>
            {conversations.length === 0 && (
              <button
                type="button"
                onClick={onSwitchToPeople}
                className="mt-4 px-4 py-2 rounded-full bg-wa-green hover:bg-wa-greenDark text-white text-xs font-semibold transition"
              >
                Discover People
              </button>
            )}
          </div>
        ) : (
          filtered.map((conv) => {
            const active = selectedPeerId === conv.peer._id;
            const online = isOnline(conv.peer._id);

            return (
              <button
                key={conv.peer._id}
                type="button"
                onClick={() => onSelectChat(conv.peer)}
                className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition ${
                  active ? 'bg-[#f0f2f5]' : 'hover:bg-[#f5f6f6]'
                }`}
              >
                <Avatar user={conv.peer} size="md" online={online} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[15px] font-medium text-wa-text truncate">
                      {conv.peer.name}
                    </p>
                    <span
                      className={`text-[11px] shrink-0 ${
                        conv.unreadCount > 0 ? 'text-wa-green font-semibold' : 'text-wa-muted'
                      }`}
                    >
                      {conv.lastMessage ? formatChatListTime(conv.lastMessage.createdAt) : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <div className="text-xs text-wa-muted truncate flex-1">{renderPreview(conv)}</div>
                    {conv.unreadCount > 0 && (
                      <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-wa-green text-white text-[11px] font-semibold flex items-center justify-center">
                        {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ChatList;
