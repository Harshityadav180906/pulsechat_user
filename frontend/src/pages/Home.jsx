import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MessageCircle, Lock } from 'lucide-react';
import { messagesAPI, statusAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import Sidebar from '../components/Sidebar';
import ChatList from '../components/ChatList';
import ChatWindow from '../components/ChatWindow';
import StatusList from '../components/StatusList';
import StatusUploader from '../components/StatusUploader';
import StatusViewer from '../components/StatusViewer';
import PeopleList from '../components/PeopleList';

const Home = ({ onToast }) => {
  const { user, gateMessage, refreshUser } = useAuth();
  const { socket } = useSocket();
  const { startCall } = useCall();

  const [activeTab, setActiveTab] = useState('chats'); // 'chats' | 'status' | 'people'
  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);

  const [selectedPeer, setSelectedPeer] = useState(null);
  const [peerAllowed, setPeerAllowed] = useState(true);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [typingMap, setTypingMap] = useState({});
  const [followVersion, setFollowVersion] = useState(0);

  // Status state
  const [myStatuses, setMyStatuses] = useState([]);
  const [contactStatuses, setContactStatuses] = useState([]);
  const [loadingStatuses, setLoadingStatuses] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [viewingStory, setViewingStory] = useState(null); // { owner, statuses, isMine }

  const selectedPeerRef = useRef(null);
  useEffect(() => {
    selectedPeerRef.current = selectedPeer;
  }, [selectedPeer]);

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

  // Initial data load
  useEffect(() => {
    loadConversations();
    loadStatuses();
  }, [loadConversations, loadStatuses]);

  const openChat = useCallback(
    async (peer) => {
      if (!peer?._id) return;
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

  // Merge a newly sent or received message into local state & conversation list
  const ingestMessage = useCallback(
    (msg) => {
      const myId = user?._id;
      const peerId = msg.sender === myId ? msg.receiver : msg.sender;
      const currentOpen = selectedPeerRef.current?._id === peerId;

      if (currentOpen) {
        setMessages((prev) =>
          prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]
        );
        if (msg.receiver === myId && socket) {
          socket.emit('message:read', { peerId });
        }
      }

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.peer._id === peerId);
        if (idx === -1) {
          // New conversation — refresh from server to grab peer details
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

  // Real-time Socket.io listeners for messages, read receipts, typing, follow gate & statuses
  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (msg) => {
      ingestMessage(msg);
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

    const handleFollowUpdated = ({ peerId, relationship, action }) => {
      setFollowVersion((v) => v + 1);
      loadConversations();
      loadStatuses();
      refreshUser?.();

      // Immediately enforce gate on currently open chat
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
          if (action === 'unfollow') {
            onToast?.(gateMessage, 'info');
          }
        } else {
          // Mutual follow just completed — reload chat history
          openChat(selectedPeerRef.current);
        }
      }

      // Immediately close story viewer if viewing the unfollowed user's status
      setViewingStory((current) => {
        if (current && !current.isMine && current.owner?._id === peerId && !relationship?.canCommunicate) {
          onToast?.('Status hidden because follow relationship ended.', 'info');
          return null;
        }
        return current;
      });
    };

    const handleStatusUpdated = () => {
      loadStatuses();
    };

    const handleForbidden = ({ peerId, message }) => {
      if (selectedPeerRef.current?._id === peerId) {
        setPeerAllowed(false);
      }
      onToast?.(message || gateMessage, 'error');
    };

    socket.on('message:new', handleNewMessage);
    socket.on('message:read', handleRead);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('follow:updated', handleFollowUpdated);
    socket.on('status:updated', handleStatusUpdated);
    socket.on('error:forbidden', handleForbidden);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:read', handleRead);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('follow:updated', handleFollowUpdated);
      socket.off('status:updated', handleStatusUpdated);
      socket.off('error:forbidden', handleForbidden);
    };
  }, [socket, ingestMessage, loadConversations, loadStatuses, openChat, gateMessage, onToast, refreshUser]);

  const handleStartCall = (peer, type) => {
    startCall(peer, type);
  };

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const hasUnviewedStatus = contactStatuses.some((g) => g.hasUnviewed);

  return (
    <div className="h-screen w-screen bg-[#eae6df] flex items-center justify-center md:p-4 overflow-hidden relative">
      {/* Classic WhatsApp Web top accent stripe */}
      <div className="hidden md:block fixed top-0 left-0 right-0 h-32 bg-wa-greenDark z-0" />

      {/* Main Split-Pane App Shell */}
      <main className="relative z-10 w-full h-full max-w-[1600px] bg-white md:rounded-lg shadow-2xl overflow-hidden flex border border-black/5">
        {/* Sidebar (full screen on mobile when no chat selected) */}
        <div
          className={`w-full md:w-[360px] lg:w-[390px] shrink-0 h-full ${
            selectedPeer ? 'hidden md:flex' : 'flex'
          }`}
        >
          <Sidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            totalUnread={totalUnread}
            hasUnviewedStatus={hasUnviewedStatus}
            onToast={onToast}
          >
            {activeTab === 'chats' && (
              <ChatList
                conversations={conversations}
                selectedPeerId={selectedPeer?._id}
                typingMap={typingMap}
                loading={loadingConvs}
                onSelectChat={openChat}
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
                onStartCall={handleStartCall}
                followVersion={followVersion}
                onToast={onToast}
              />
            )}
          </Sidebar>
        </div>

        {/* Main Content Area */}
        <section
          className={`flex-1 h-full min-w-0 ${
            selectedPeer ? 'flex' : 'hidden md:flex'
          }`}
        >
          {selectedPeer ? (
            <ChatWindow
              peer={selectedPeer}
              messages={messages}
              loading={loadingMessages}
              canCommunicate={peerAllowed}
              isTyping={Boolean(typingMap[selectedPeer._id])}
              onBack={() => setSelectedPeer(null)}
              onMessageSent={ingestMessage}
              onStartCall={handleStartCall}
              onToast={onToast}
            />
          ) : (
            <div className="flex-1 h-full bg-[#f0f2f5] border-b-[6px] border-wa-green flex flex-col items-center justify-center px-8 text-center">
              <div className="w-20 h-20 rounded-full bg-wa-green/10 text-wa-green flex items-center justify-center mb-6">
                <MessageCircle className="w-10 h-10" />
              </div>
              <h1 className="text-2xl font-light text-wa-text">PulseChat Web</h1>
              <p className="mt-3 max-w-md text-sm text-wa-muted leading-relaxed">
                Send text messages, photos, and videos in real time, share 24-hour status updates,
                and place peer-to-peer WebRTC voice &amp; video calls.
              </p>
              <div className="mt-6 px-4 py-2 rounded-full bg-white border border-wa-border text-xs text-wa-muted flex items-center gap-2 shadow-sm">
                <Lock className="w-3.5 h-3.5 text-wa-greenDark" />
                <span>{gateMessage}</span>
              </div>
            </div>
          )}
        </section>
      </main>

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
    </div>
  );
};

export default Home;
