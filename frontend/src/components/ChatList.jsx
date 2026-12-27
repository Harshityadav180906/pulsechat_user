import React, { useState } from 'react';
import {
  Search,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Video,
  MessageSquarePlus,
  Loader2,
  Users,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatChatListTime } from '../utils/format';
import Avatar from './Avatar';

const ChatList = ({
  conversations,
  groups = [],
  selectedPeerId,
  selectedGroupId,
  typingMap,
  groupTypingMap = {},
  loading,
  onSelectChat,
  onSelectGroup,
  onOpenCreateGroup,
  onSwitchToPeople,
}) => {
  const { user } = useAuth();
  const { isOnline } = useSocket();
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();

  const filteredConvs = conversations.filter((conv) => {
    if (!q) return true;
    return conv.peer.name.toLowerCase().includes(q) || conv.peer.username.toLowerCase().includes(q);
  });

  const filteredGroups = groups.filter((group) => {
    if (!q) return true;
    return group.name.toLowerCase().includes(q);
  });

  const renderDirectPreview = (conv) => {
    if (typingMap[conv.peer._id]) {
      return <span className="text-[#e4acfb] font-medium">typing...</span>;
    }
    const msg = conv.lastMessage;
    if (!msg) {
      return <span className="italic text-[#c1a4d1]/65">Tap to start chatting</span>;
    }
    const isMine = msg.sender === user?._id || msg.sender?._id === user?._id;
    return (
      <span className="flex items-center gap-1 truncate">
        {isMine && (
          <span className="shrink-0">
            {msg.status === 'read' ? (
              <CheckCheck className="w-3.5 h-3.5 text-[#e4acfb]" />
            ) : msg.status === 'delivered' ? (
              <CheckCheck className="w-3.5 h-3.5 text-[#c1a4d1]" />
            ) : (
              <Check className="w-3.5 h-3.5 text-[#c1a4d1]" />
            )}
          </span>
        )}
        {msg.type === 'image' && <ImageIcon className="w-3.5 h-3.5 shrink-0 text-[#c1a4d1]" />}
        {msg.type === 'video' && <Video className="w-3.5 h-3.5 shrink-0 text-[#c1a4d1]" />}
        <span className="truncate">
          {msg.text || (msg.type === 'image' ? 'Photo' : msg.type === 'video' ? 'Video' : '')}
        </span>
      </span>
    );
  };

  const renderGroupPreview = (group) => {
    if (groupTypingMap[group._id]) {
      return <span className="text-[#e4acfb] font-medium">{groupTypingMap[group._id]}</span>;
    }
    const msg = group.lastMessage;
    if (!msg) {
      return (
        <span className="italic text-[#c1a4d1]/65">
          {group.memberCount || group.members?.length || 0} members
        </span>
      );
    }
    const senderName =
      typeof msg.sender === 'object'
        ? msg.sender?._id === user?._id
          ? 'You'
          : msg.sender?.name?.split(' ')[0]
        : '';
    return (
      <span className="flex items-center gap-1 truncate">
        {senderName && <span className="text-[#e4acfb]/90 font-medium shrink-0">{senderName}:</span>}
        {msg.type === 'image' && <ImageIcon className="w-3.5 h-3.5 shrink-0 text-[#c1a4d1]" />}
        {msg.type === 'video' && <Video className="w-3.5 h-3.5 shrink-0 text-[#c1a4d1]" />}
        <span className="truncate">
          {msg.text || (msg.type === 'image' ? 'Photo' : msg.type === 'video' ? 'Video' : '')}
        </span>
      </span>
    );
  };

  const hasNothing = filteredConvs.length === 0 && filteredGroups.length === 0;

  return (
    <div className="flex flex-col h-full bg-[#0b1929] pb-safe">
      {/* Search + New Group button */}
      <div className="p-2.5 border-b border-[#252d3e] flex items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#c1a4d1] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats & groups..."
            className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#112236] border border-[#252d3e] text-base sm:text-sm text-[#f1f5f9] placeholder:text-[#c1a4d1]/65 focus:outline-none focus:ring-2 focus:ring-[#0e6ddd]/50 focus:border-[#0e6ddd]"
          />
        </div>
        <button
          type="button"
          onClick={onOpenCreateGroup}
          className="h-10 px-3 rounded-xl bg-[#0e6ddd] hover:bg-[#0b5cbd] text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0 shadow-sm"
          title="Create new group"
          aria-label="Create new group"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden xs:inline sm:inline">Group</span>
        </button>
      </div>

      {/* Unified list: Groups + Direct chats */}
      <div className="flex-1 overflow-y-auto custom-scroll">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-14 text-[#c1a4d1]">
            <Loader2 className="w-6 h-6 animate-spin text-[#0e6ddd]" />
          </div>
        ) : hasNothing ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center text-[#c1a4d1]">
            <MessageSquarePlus className="w-10 h-10 opacity-40 mb-3 text-[#e4acfb]" />
            <p className="text-sm font-medium text-[#f1f5f9]">
              {conversations.length === 0 && groups.length === 0
                ? 'No chats or groups yet'
                : 'No matching chats'}
            </p>
            <p className="text-xs mt-1 leading-relaxed text-[#c1a4d1]/85">
              {conversations.length === 0 && groups.length === 0
                ? 'Head to the People tab to follow each other, start 1-on-1 chats, or create a private group.'
                : 'Try a different search query.'}
            </p>
            {conversations.length === 0 && groups.length === 0 && (
              <button
                type="button"
                onClick={onSwitchToPeople}
                className="mt-4 px-4 py-2.5 rounded-full bg-[#0e6ddd] hover:bg-[#0b5cbd] text-white text-xs font-semibold transition"
              >
                Discover People
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Groups section (only visible to members) */}
            {filteredGroups.length > 0 && (
              <div>
                <div className="px-4 pt-3 pb-1.5 flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e4acfb]/90 flex items-center gap-1.5">
                    <Users className="w-3 h-3" />
                    Groups ({filteredGroups.length})
                  </span>
                </div>
                <div className="divide-y divide-[#252d3e]/50">
                  {filteredGroups.map((group) => {
                    const active = selectedGroupId === group._id;
                    return (
                      <button
                        key={group._id}
                        type="button"
                        onClick={() => onSelectGroup(group)}
                        className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition ${
                          active
                            ? 'bg-[#0e6ddd]/20 border-l-2 border-[#e4acfb]'
                            : 'hover:bg-[#3a3f50]/35 border-l-2 border-transparent'
                        }`}
                      >
                        <Avatar
                          user={{ _id: group._id, name: group.name, avatar: group.avatar }}
                          size="md"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[15px] font-medium text-[#f1f5f9] truncate flex items-center gap-1.5">
                              <span className="truncate">{group.name}</span>
                              <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-[#8c648c]/35 text-[#e4acfb] shrink-0">
                                {group.memberCount || group.members?.length || 0}
                              </span>
                            </p>
                            <span className="text-[11px] shrink-0 text-[#c1a4d1]">
                              {group.lastMessage
                                ? formatChatListTime(group.lastMessage.createdAt)
                                : ''}
                            </span>
                          </div>
                          <div className="text-xs text-[#c1a4d1] truncate mt-0.5">
                            {renderGroupPreview(group)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Direct Chats section */}
            {filteredConvs.length > 0 && (
              <div>
                {filteredGroups.length > 0 && (
                  <div className="px-4 pt-3 pb-1.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#c1a4d1]">
                      Direct Chats ({filteredConvs.length})
                    </span>
                  </div>
                )}
                <div className="divide-y divide-[#252d3e]/50">
                  {filteredConvs.map((conv) => {
                    const active = selectedPeerId === conv.peer._id;
                    const online = isOnline(conv.peer._id);

                    return (
                      <button
                        key={conv.peer._id}
                        type="button"
                        onClick={() => onSelectChat(conv.peer)}
                        className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition ${
                          active
                            ? 'bg-[#0e6ddd]/20 border-l-2 border-[#0e6ddd]'
                            : 'hover:bg-[#3a3f50]/35 border-l-2 border-transparent'
                        }`}
                      >
                        <Avatar user={conv.peer} size="md" online={online} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[15px] font-medium text-[#f1f5f9] truncate">
                              {conv.peer.name}
                            </p>
                            <span
                              className={`text-[11px] shrink-0 ${
                                conv.unreadCount > 0
                                  ? 'text-[#e4acfb] font-semibold'
                                  : 'text-[#c1a4d1]'
                              }`}
                            >
                              {conv.lastMessage
                                ? formatChatListTime(conv.lastMessage.createdAt)
                                : ''}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <div className="text-xs text-[#c1a4d1] truncate flex-1">
                              {renderDirectPreview(conv)}
                            </div>
                            {conv.unreadCount > 0 && (
                              <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-[#0e6ddd] text-white text-[11px] font-semibold flex items-center justify-center">
                                {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ChatList;
