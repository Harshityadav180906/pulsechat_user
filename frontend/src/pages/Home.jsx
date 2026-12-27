import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MessageCircle, Lock, Users } from 'lucide-react';
import { messagesAPI, statusAPI, groupsAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import { ringtone } from '../utils/ringtone';
import {
  registerServiceWorker,
  syncPushSubscriptionIfGranted,
  showLocalNotification,
  isNotificationSupported,
  getNotificationPermission,
  areNotificationsActive,
} from '../utils/notifications';
import NotificationPromptModal from '../components/NotificationPromptModal';
import Sidebar from '../components/Sidebar';
import ChatList from '../components/ChatList';
import ChatWindow from '../components/ChatWindow';
import GroupChatWindow from '../components/GroupChatWindow';
import CreateGroupModal from '../components/CreateGroupModal';
import StatusList from '../components/StatusList';
import StatusUploader from '../components/StatusUploader';
import StatusViewer from '../components/StatusViewer';
import PeopleList from '../components/PeopleList';

const Home = ({ onToast }) => {
  const { user, gateMessage, refreshUser } = useAuth();
  const { socket } = useSocket();
  const { startCall, chatRequest, clearChatRequest } = useCall();

  const [activeTab, setActiveTab] = useState('chats'); // 'chats' | 'status' | 'people'
  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);

  // Direct chat state
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [peerAllowed, setPeerAllowed] = useState(true);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Group chat state (strictly member-only)
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupMessages, setGroupMessages] = useState([]);
  const [loadingGroupMessages, setLoadingGroupMessages] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  const [typingMap, setTypingMap] = useState({});
  const [groupTypingMap, setGroupTypingMap] = useState({});
  const [followVersion, setFollowVersion] = useState(0);

  // Status state
  const [myStatuses, setMyStatuses] = useState([]);
  const [contactStatuses, setContactStatuses] = useState([]);
  const [loadingStatuses, setLoadingStatuses] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [viewingStory, setViewingStory] = useState(null);
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);
  const [notifVersion, setNotifVersion] = useState(0);

  const selectedPeerRef = useRef(null);
  const selectedGroupRef = useRef(null);

  useEffect(() => {
    selectedPeerRef.current = selectedPeer;
  }, [selectedPeer]);

  useEffect(() => {
    selectedGroupRef.current = selectedGroup;
  }, [selectedGroup]);

  const loadConversations = useCallback(async () => {
    try {
      const { data } = await messagesAPI.conversations();
      setConversations(data.conversations || []);
    } catch (_err) {
      // ignore transient error
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  const loadGroups = useCallback(async () => {
    try {
      const { data } = await groupsAPI.list();
      setGroups(data.groups || []);
    } catch (_err) {
      // ignore transient error
    }
  }, []);

  const loadStatuses = useCallback(async () => {
    setLoadingStatuses(true);
    try {
      const { data } = await statusAPI.list();
      setMyStatuses(data.myStatuses || []);
      setContactStatuses(data.contactStatuses || []);
    } catch (_err) {
      // ignore transient error
    } finally {
      setLoadingStatuses(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    loadGroups();
    loadStatuses();
    registerServiceWorker().then(() => syncPushSubscriptionIfGranted());

    try {
      if (sessionStorage.getItem('pulsechat_prompt_notif') === '1') {
        sessionStorage.removeItem('pulsechat_prompt_notif');
        if (isNotificationSupported() && getNotificationPermission() === 'default') {
          setShowNotifPrompt(true);
        }
      }
    } catch (_err) {
      // ignore storage errors
    }
  }, [loadConversations, loadGroups, loadStatuses]);

  const openChat = useCallback(
    async (peer) => {
      if (!peer?._id) return;
      setSelectedGroup(null);
      setGroupMessages([]);
      setSelectedPeer(peer);
      setActiveTab('chats');
      setLoadingMessages(true);
      setPeerAllowed(true);

      try {
        const { data } = await messagesAPI.history(peer._id);
        setMessages(data.messages || []);
        setPeerAllowed(true);
        setSelectedPeer(data.peer || peer);
        setConversations((prev) =>
          prev.map((c) => (c.peer._id === peer._id ? { ...c, unreadCount: 0 } : c))
        );
      } catch (err) {
        if (err.response?.status === 403) {
          setMessages([]);
          setPeerAllowed(false);
        } else {
          onToast?.(err.response?.data?.message || 'Could not load chat.', 'error');
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    [onToast]
  );

  const openGroup = useCallback(
    async (group) => {
      if (!group?._id) return;
      setSelectedPeer(null);
      setMessages([]);
      setSelectedGroup(group);
      setActiveTab('chats');
      setLoadingGroupMessages(true);

      try {
        const { data } = await groupsAPI.messages(group._id);
        setSelectedGroup(data.group || group);
        setGroupMessages(data.messages || []);
      } catch (err) {
        if (err.response?.status === 403) {
          setSelectedGroup(null);
          setGroupMessages([]);
          loadGroups();
          onToast?.('You are no longer a member of this group.', 'error');
        } else {
          onToast?.(err.response?.data?.message || 'Could not load group messages.', 'error');
        }
      } finally {
        setLoadingGroupMessages(false);
      }
    },
    [loadGroups, onToast]
  );

  const ingestMessage = useCallback(
    (msg) => {
      const myId = user?._id;
      const peerId = msg.sender === myId ? msg.receiver : msg.sender;
      const currentOpen = selectedPeerRef.current?._id === peerId;

      if (currentOpen) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
        if (msg.receiver === myId && socket) {
          socket.emit('message:read', { peerId });
        }
      }

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.peer._id === peerId);
        if (idx === -1) {
          loadConversations();
          return prev;
        }
        const existing = prev[idx];
        const isDuplicate = existing.lastMessage?._id === msg._id;
        const updated = {
          ...existing,
          lastMessage: msg,
          unreadCount:
            !isDuplicate && msg.receiver === myId && !currentOpen
              ? (existing.unreadCount || 0) + 1
              : existing.unreadCount,
        };
        const rest = prev.filter((_, i) => i !== idx);
        return [updated, ...rest];
      });
    },
    [user?._id, socket, loadConversations]
  );

  const ingestGroupMessage = useCallback(
    (msg) => {
      const gId = msg.group;
      if (!gId) return;

      if (selectedGroupRef.current?._id === gId) {
        setGroupMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }

      setGroups((prev) => {
        const idx = prev.findIndex((g) => g._id === gId);
        if (idx === -1) {
          loadGroups();
          return prev;
        }
        const updated = { ...prev[idx], lastMessage: msg };
        return [updated, ...prev.filter((_, i) => i !== idx)];
      });
    },
    [loadGroups]
  );

  const handleGroupUpdatedLocal = useCallback((updatedGroup) => {
    if (!updatedGroup?._id) return;
    setGroups((prev) => {
      const exists = prev.some((g) => g._id === updatedGroup._id);
      if (!exists) return [updatedGroup, ...prev];
      return prev.map((g) => (g._id === updatedGroup._id ? { ...g, ...updatedGroup } : g));
    });
    if (selectedGroupRef.current?._id === updatedGroup._id) {
      setSelectedGroup((prev) => (prev ? { ...prev, ...updatedGroup } : updatedGroup));
    }
  }, []);

  const handleGroupRemovedLocal = useCallback((groupId) => {
    setGroups((prev) => prev.filter((g) => g._id !== groupId));
    if (selectedGroupRef.current?._id === groupId) {
      setSelectedGroup(null);
      setGroupMessages([]);
    }
  }, []);

  // Real-time Socket.io listeners
  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (msg) => {
      ingestMessage(msg);
      const isIncoming = msg.sender !== user?._id;
      const isDifferentChat = selectedPeerRef.current?._id !== msg.sender;
      if (isIncoming && areNotificationsActive() && (isDifferentChat || document.hidden)) {
        ringtone.playMessageBell();
        if (document.hidden) {
          const senderName =
            conversations.find((c) => c.peer._id === msg.sender)?.peer?.name || 'New message';
          const body =
            msg.text || (msg.type === 'image' ? 'Sent a photo' : msg.type === 'video' ? 'Sent a video' : 'New message');
          showLocalNotification(senderName, body, false);
        }
      }
    };
    const handleGroupMessage = (msg) => {
      ingestGroupMessage(msg);
      const senderId = typeof msg.sender === 'object' ? msg.sender?._id : msg.sender;
      const isIncoming = senderId !== user?._id;
      const isDifferentGroup = selectedGroupRef.current?._id !== msg.group;
      if (isIncoming && areNotificationsActive() && (isDifferentGroup || document.hidden)) {
        ringtone.playMessageBell();
        if (document.hidden) {
          const grpName = groups.find((g) => g._id === msg.group)?.name || 'Group message';
          const senderName = typeof msg.sender === 'object' ? msg.sender?.name : 'Someone';
          const body =
            msg.text || (msg.type === 'image' ? 'Sent a photo' : msg.type === 'video' ? 'Sent a video' : 'New message');
          showLocalNotification(grpName, `${senderName}: ${body}`, false);
        }
      }
    };

    const handleGroupUpdated = ({ group }) => {
      if (group) handleGroupUpdatedLocal(group);
      else loadGroups();
    };

    const handleGroupRemoved = ({ groupId, reason }) => {
      handleGroupRemovedLocal(groupId);
      if (reason === 'removed') {
        onToast?.('You were removed from the group.', 'info');
      }
    };

    const handleRead = ({ by, messageIds, readAt }) => {
      if (selectedPeerRef.current?._id === by) {
        const idSet = new Set(messageIds);
        setMessages((prev) =>
          prev.map((m) => (idSet.has(m._id) ? { ...m, status: 'read', readAt } : m))
        );
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.peer._id === by && c.lastMessage && messageIds.includes(c.lastMessage._id)
            ? { ...c, lastMessage: { ...c.lastMessage, status: 'read', readAt } }
            : c
        )
      );
    };

    const handleTypingStart = ({ from }) => {
      setTypingMap((prev) => ({ ...prev, [from]: true }));
    };
    const handleTypingStop = ({ from }) => {
      setTypingMap((prev) => {
        if (!prev[from]) return prev;
        const next = { ...prev };
        delete next[from];
        return next;
      });
    };

    const handleGroupTypingStart = ({ groupId, name }) => {
      setGroupTypingMap((prev) => ({ ...prev, [groupId]: `${name} is typing...` }));
    };
    const handleGroupTypingStop = ({ groupId }) => {
      setGroupTypingMap((prev) => {
        if (!prev[groupId]) return prev;
        const next = { ...prev };
        delete next[groupId];
        return next;
      });
    };

    const handleFollowUpdated = ({ peerId, relationship, action }) => {
      setFollowVersion((v) => v + 1);
      loadConversations();
      loadStatuses();
      refreshUser?.();

      if (selectedPeerRef.current?._id === peerId) {
        const allowed = Boolean(relationship?.canCommunicate);
        setPeerAllowed(allowed);
        if (!allowed) {
          setMessages([]);
          setTypingMap((prev) => {
            const next = { ...prev };
            delete next[peerId];
            return next;
          });
          if (action === 'unfollow') onToast?.(gateMessage, 'info');
        } else {
          openChat(selectedPeerRef.current);
        }
      }

      setViewingStory((current) => {
        if (
          current &&
          !current.isMine &&
          current.owner?._id === peerId &&
          !relationship?.canCommunicate
        ) {
          onToast?.('Status hidden because follow relationship ended.', 'info');
          return null;
        }
        return current;
      });
    };

    const handleStatusUpdated = () => loadStatuses();

    const handleForbidden = ({ peerId, message }) => {
      if (selectedPeerRef.current?._id === peerId) setPeerAllowed(false);
      onToast?.(message || gateMessage, 'error');
    };

    socket.on('message:new', handleNewMessage);
    socket.on('group:message:new', handleGroupMessage);
    socket.on('group:updated', handleGroupUpdated);
    socket.on('group:removed', handleGroupRemoved);
    socket.on('message:read', handleRead);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('group:typing:start', handleGroupTypingStart);
    socket.on('group:typing:stop', handleGroupTypingStop);
    socket.on('follow:updated', handleFollowUpdated);
    socket.on('status:updated', handleStatusUpdated);
    socket.on('error:forbidden', handleForbidden);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('group:message:new', handleGroupMessage);
      socket.off('group:updated', handleGroupUpdated);
      socket.off('group:removed', handleGroupRemoved);
      socket.off('message:read', handleRead);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('group:typing:start', handleGroupTypingStart);
      socket.off('group:typing:stop', handleGroupTypingStop);
      socket.off('follow:updated', handleFollowUpdated);
      socket.off('status:updated', handleStatusUpdated);
      socket.off('error:forbidden', handleForbidden);
    };
  }, [
    socket,
    user?._id,
    conversations,
    groups,
    ingestMessage,
    ingestGroupMessage,
    handleGroupUpdatedLocal,
    handleGroupRemovedLocal,
    loadConversations,
    loadGroups,
    loadStatuses,
    openChat,
    gateMessage,
    onToast,
    refreshUser,
  ]);

  // Open the 1-on-1 chat window when user taps "Message" inside an active call
  useEffect(() => {
    if (chatRequest?.peer?._id) {
      openChat(chatRequest.peer);
      clearChatRequest?.();
    }
  }, [chatRequest, openChat, clearChatRequest]);

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const hasUnviewedStatus = contactStatuses.some((g) => g.hasUnviewed);
  const mutualContacts = conversations.map((c) => c.peer);
  const hasActivePane = Boolean(selectedPeer || selectedGroup);

  return (
    <div className="h-[100dvh] w-screen app-shell-backdrop flex items-center justify-center md:p-3 lg:p-4 overflow-hidden relative">
      {/* Classic WhatsApp Web top bar in Light Mode only */}
      <div className="hidden md:block dark:hidden fixed top-0 left-0 right-0 h-32 bg-[#008069] z-0" />

      {/* Main Split-Pane App Shell */}
      <main className="relative z-10 w-full h-full max-w-[1600px] bg-theme-surface md:rounded-2xl shadow-2xl overflow-hidden flex border-0 md:border border-theme-borderStrong/70">
        {/* Sidebar */}
        <div
          className={`w-full md:w-[350px] lg:w-[385px] shrink-0 h-full ${
            hasActivePane ? 'hidden md:flex' : 'flex'
          }`}
        >
          <Sidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            totalUnread={totalUnread}
            hasUnviewedStatus={hasUnviewedStatus}
            notifVersion={notifVersion}
            onToast={onToast}
          >
            {activeTab === 'chats' && (
              <ChatList
                conversations={conversations}
                groups={groups}
                selectedPeerId={selectedPeer?._id}
                selectedGroupId={selectedGroup?._id}
                typingMap={typingMap}
                groupTypingMap={groupTypingMap}
                loading={loadingConvs}
                onSelectChat={openChat}
                onSelectGroup={openGroup}
                onOpenCreateGroup={() => setShowCreateGroup(true)}
                onSwitchToPeople={() => setActiveTab('people')}
              />
            )}

            {activeTab === 'status' && (
              <StatusList
                myStatuses={myStatuses}
                contactStatuses={contactStatuses}
                loading={loadingStatuses}
                onOpenUploader={() => setShowUploader(true)}
                onViewMyStatus={() =>
                  setViewingStory({
                    owner: user,
                    statuses: myStatuses,
                    isMine: true,
                  })
                }
                onViewContactStatus={(group) =>
                  setViewingStory({
                    owner: group.user,
                    statuses: group.statuses,
                    isMine: false,
                  })
                }
              />
            )}

            {activeTab === 'people' && (
              <PeopleList
                onOpenChat={openChat}
                onStartCall={(peer, type) => startCall(peer, type)}
                followVersion={followVersion}
                onToast={onToast}
              />
            )}
          </Sidebar>
        </div>

        {/* Main Content Area */}
        <section
          className={`flex-1 h-full min-w-0 ${hasActivePane ? 'flex' : 'hidden md:flex'}`}
        >
          {selectedGroup ? (
            <GroupChatWindow
              group={selectedGroup}
              messages={groupMessages}
              loading={loadingGroupMessages}
              typingText={groupTypingMap[selectedGroup._id]}
              contacts={mutualContacts}
              onBack={() => {
                setSelectedGroup(null);
                setGroupMessages([]);
              }}
              onMessageSent={ingestGroupMessage}
              onGroupUpdated={handleGroupUpdatedLocal}
              onLeftGroup={handleGroupRemovedLocal}
              onToast={onToast}
            />
          ) : selectedPeer ? (
            <ChatWindow
              peer={selectedPeer}
              messages={messages}
              loading={loadingMessages}
              canCommunicate={peerAllowed}
              isTyping={Boolean(typingMap[selectedPeer._id])}
              onBack={() => setSelectedPeer(null)}
              onMessageSent={ingestMessage}
              onStartCall={(peer, type) => startCall(peer, type)}
              onToast={onToast}
            />
          ) : (
            <div className="flex-1 h-full wa-chat-wallpaper border-b-4 border-theme-primary flex flex-col items-center justify-center px-8 text-center">
              <div className="w-20 h-20 rounded-2xl bg-theme-primary/20 border border-theme-accent/30 text-theme-accent flex items-center justify-center mb-6 shadow-lg">
                <MessageCircle className="w-10 h-10" />
              </div>
              <h1 className="text-2xl font-semibold text-theme-text">PulseChat</h1>
              <p className="mt-3 max-w-md text-sm text-theme-muted leading-relaxed">
                Real-time 1-on-1 &amp; private group messaging with photos and videos, 24-hour
                statuses, and direct WebRTC voice &amp; video calls.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <span className="px-3.5 py-1.5 rounded-full bg-theme-surface/90 border border-theme-borderStrong text-xs text-theme-accent flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-theme-primary" />
                  <span>{gateMessage}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(true)}
                  className="px-3.5 py-1.5 rounded-full bg-theme-primary hover:bg-theme-primaryHover text-white text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>New Group</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <CreateGroupModal
          contacts={mutualContacts}
          onClose={() => setShowCreateGroup(false)}
          onCreated={(group) => {
            handleGroupUpdatedLocal(group);
            openGroup(group);
          }}
          onToast={onToast}
        />
      )}

      {/* Status Uploader Modal */}
      {showUploader && (
        <StatusUploader
          onClose={() => setShowUploader(false)}
          onCreated={loadStatuses}
          onToast={onToast}
        />
      )}

      {/* Fullscreen Status Viewer */}
      {viewingStory && (
        <StatusViewer
          owner={viewingStory.owner}
          statuses={
            viewingStory.isMine
              ? myStatuses
              : contactStatuses.find((g) => g.user._id === viewingStory.owner?._id)?.statuses ||
                viewingStory.statuses
          }
          isMine={viewingStory.isMine}
          onClose={() => setViewingStory(null)}
          onDeleted={loadStatuses}
          onViewed={loadStatuses}
          onToast={onToast}
        />
      )}

      {/* Post-Signup Notification & Bell Prompt */}
      {showNotifPrompt && (
        <NotificationPromptModal
          onClose={() => {
            setNotifVersion((v) => v + 1);
            setShowNotifPrompt(false);
          }}
          onEnabled={() => setNotifVersion((v) => v + 1)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

export default Home;
