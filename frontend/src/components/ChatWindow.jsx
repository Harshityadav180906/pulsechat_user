import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  Video,
  Paperclip,
  Send,
  ArrowLeft,
  Check,
  CheckCheck,
  Lock,
  X,
  Loader2,
  Image as ImageIcon,
  Film,
  Maximize2,
} from 'lucide-react';
import { getMediaUrl, messagesAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatDateDivider, formatLastSeen, formatTime } from '../utils/format';
import Avatar from './Avatar';
import Lightbox from './Lightbox';

const ChatWindow = ({
  peer,
  messages,
  loading,
  canCommunicate,
  isTyping,
  onBack,
  onMessageSent,
  onStartCall,
  onToast,
}) => {
  const { user, gateMessage } = useAuth();
  const { socket, isOnline, lastSeenMap } = useSocket();

  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [mediaIsVideo, setMediaIsVideo] = useState(false);
  const [sending, setSending] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);

  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingEmittedRef = useRef(false);

  const online = isOnline(peer._id);
  const lastSeen = lastSeenMap[peer._id] || peer.lastSeen;

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isTyping, peer._id]);

  // Reset draft when switching peers
  useEffect(() => {
    setText('');
    clearAttachment();
  }, [peer._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearAttachment = () => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaPreview('');
    setMediaFile(null);
    setMediaIsVideo(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const emitTypingStop = () => {
    if (socket && isTypingEmittedRef.current) {
      socket.emit('typing:stop', { to: peer._id });
      isTypingEmittedRef.current = false;
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    if (!socket || !canCommunicate) return;

    if (val.trim() && !isTypingEmittedRef.current) {
      socket.emit('typing:start', { to: peer._id });
      isTypingEmittedRef.current = true;
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop();
    }, 1800);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/');

    if (!isImg && !isVid) {
      onToast?.('Only image and video files are supported.', 'error');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      onToast?.('File size must be under 50 MB.', 'error');
      return;
    }

    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setMediaIsVideo(isVid);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!canCommunicate) {
      onToast?.(gateMessage, 'error');
      return;
    }

    const trimmed = text.trim();
    if (!trimmed && !mediaFile) return;

    emitTypingStop();
    setSending(true);

    try {
      if (mediaFile) {
        const formData = new FormData();
        formData.append('receiverId', peer._id);
        formData.append('text', trimmed);
        formData.append('media', mediaFile);
        const { data } = await messagesAPI.sendMedia(formData);
        onMessageSent?.(data.message);
        setText('');
        clearAttachment();
      } else if (socket?.connected) {
        await new Promise((resolve, reject) => {
          socket.emit('message:send', { to: peer._id, text: trimmed }, (ack) => {
            if (ack?.ok) {
              onMessageSent?.(ack.message);
              setText('');
              resolve();
            } else {
              reject(new Error(ack?.message || 'Could not send message.'));
            }
          });
        });
      } else {
        const { data } = await messagesAPI.sendText(peer._id, trimmed);
        onMessageSent?.(data.message);
        setText('');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to send message.';
      onToast?.(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Group messages with date dividers
  const items = [];
  let lastDateStr = '';
  for (const msg of messages) {
    const dStr = new Date(msg.createdAt).toDateString();
    if (dStr !== lastDateStr) {
      items.push({ kind: 'divider', key: `div-${dStr}`, label: formatDateDivider(msg.createdAt) });
      lastDateStr = dStr;
    }
    items.push({ kind: 'msg', key: msg._id, message: msg });
  }

  return (
    <div className="flex flex-col h-full w-full bg-wa-chatBg relative">
      {/* Chat Header */}
      <header className="h-[64px] px-3 sm:px-4 bg-wa-panel border-b border-wa-border flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="md:hidden p-1.5 -ml-1 rounded-full hover:bg-black/5 text-wa-muted"
            aria-label="Back to chats"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Avatar user={peer} size="md" online={online && canCommunicate} />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-wa-text truncate">{peer.name}</h2>
            <p className="text-xs text-wa-muted truncate">
              {!canCommunicate ? (
                <span className="text-amber-700">Follow required to communicate</span>
              ) : isTyping ? (
                <span className="text-wa-green font-medium">typing...</span>
              ) : online ? (
                <span className="text-wa-green font-medium">online</span>
              ) : (
                formatLastSeen(lastSeen)
              )}
            </p>
          </div>
        </div>

        {/* Voice & Video Call Buttons — strictly disabled unless follow rule satisfied */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!canCommunicate}
            onClick={() => onStartCall(peer, 'audio')}
            title={canCommunicate ? 'Voice call' : gateMessage}
            aria-label="Voice call"
            className={`p-2.5 rounded-full transition ${
              canCommunicate
                ? 'text-wa-muted hover:text-wa-greenDark hover:bg-black/5'
                : 'text-gray-300 cursor-not-allowed'
            }`}
          >
            <Phone className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!canCommunicate}
            onClick={() => onStartCall(peer, 'video')}
            title={canCommunicate ? 'Video call' : gateMessage}
            aria-label="Video call"
            className={`p-2.5 rounded-full transition ${
              canCommunicate
                ? 'text-wa-muted hover:text-wa-greenDark hover:bg-black/5'
                : 'text-gray-300 cursor-not-allowed'
            }`}
          >
            <Video className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto custom-scroll wa-chat-wallpaper px-3 sm:px-6 md:px-12 py-4 space-y-1.5">
        {!canCommunicate ? (
          <div className="h-full flex items-center justify-center">
            <div className="max-w-sm bg-white/95 backdrop-blur rounded-2xl shadow-sm border border-wa-border p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-wa-text">{gateMessage}</h3>
              <p className="text-xs text-wa-muted mt-1.5 leading-relaxed">
                You and <span className="font-medium text-wa-text">{peer.name}</span> are not
                mutually following each other right now. Messaging, calls, and statuses are
                immediately blocked until both users follow each other.
              </p>
            </div>
          </div>
        ) : loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-wa-green" />
          </div>
        ) : items.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="px-4 py-2 rounded-lg bg-white/85 shadow-sm text-xs text-wa-muted">
              No messages yet. Say hi to {peer.name}!
            </div>
          </div>
        ) : (
          <>
            {items.map((item) => {
              if (item.kind === 'divider') {
                return (
                  <div key={item.key} className="flex justify-center my-3">
                    <span className="px-3 py-1 rounded-lg bg-white/90 shadow-sm text-[11px] font-medium text-wa-muted">
                      {item.label}
                    </span>
                  </div>
                );
              }

              const msg = item.message;
              const isMine = msg.sender === user?._id || msg.sender?._id === user?._id;
              const mediaFullUrl = msg.mediaUrl ? getMediaUrl(msg.mediaUrl) : '';

              return (
                <div
                  key={item.key}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] sm:max-w-[68%] rounded-xl shadow-[0_1px_1px_rgba(11,20,26,0.12)] ${
                      msg.type === 'text' ? 'px-3 py-2' : 'p-1.5'
                    } ${
                      isMine
                        ? 'bg-wa-greenLight rounded-tr-none'
                        : 'bg-white rounded-tl-none'
                    }`}
                  >
                    {/* Image Message */}
                    {msg.type === 'image' && mediaFullUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxItem({ url: mediaFullUrl, caption: msg.text || peer.name })
                        }
                        className="block relative group overflow-hidden rounded-lg"
                      >
                        <img
                          src={mediaFullUrl}
                          alt={msg.text || 'Shared photo'}
                          className="max-h-72 max-w-full w-auto object-cover rounded-lg"
                          loading="lazy"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition flex items-center justify-center">
                          <Maximize2 className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition drop-shadow" />
                        </span>
                      </button>
                    )}

                    {/* Video Message */}
                    {msg.type === 'video' && mediaFullUrl && (
                      <video
                        src={mediaFullUrl}
                        controls
                        preload="metadata"
                        className="max-h-80 max-w-full rounded-lg bg-black"
                      />
                    )}

                    {/* Text / Caption */}
                    {msg.text && (
                      <p
                        className={`text-[14.2px] leading-snug text-wa-text whitespace-pre-wrap break-words ${
                          msg.type !== 'text' ? 'px-1.5 pt-1.5' : ''
                        }`}
                      >
                        {msg.text}
                      </p>
                    )}

                    {/* Timestamp & Read Receipts */}
                    <div
                      className={`flex items-center justify-end gap-1 mt-1 ${
                        msg.type !== 'text' ? 'px-1.5 pb-0.5' : ''
                      }`}
                    >
                      <span className="text-[10.5px] text-wa-muted leading-none">
                        {formatTime(msg.createdAt)}
                      </span>
                      {isMine && (
                        <span>
                          {msg.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-wa-blue" />
                          ) : msg.status === 'delivered' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-wa-muted" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-wa-muted" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isTyping && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-xl rounded-tl-none bg-white shadow-sm flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-wa-muted typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-wa-muted typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-wa-muted typing-dot" />
                </div>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Media Preview Bar before sending */}
      {mediaPreview && canCommunicate && (
        <div className="px-4 py-2.5 bg-[#e9edef] border-t border-wa-border flex items-center gap-3">
          <div className="w-14 h-14 rounded-lg overflow-hidden bg-black shrink-0 flex items-center justify-center">
            {mediaIsVideo ? (
              <Film className="w-6 h-6 text-white/80" />
            ) : (
              <img src={mediaPreview} alt="Attachment preview" className="w-full h-full object-cover" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-wa-text truncate flex items-center gap-1.5">
              {mediaIsVideo ? <Film className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
              {mediaFile?.name}
            </p>
            <p className="text-[11px] text-wa-muted">
              {mediaFile ? `${(mediaFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to send` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={clearAttachment}
            className="p-1.5 rounded-full hover:bg-black/10 text-wa-muted"
            aria-label="Remove attachment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Composer */}
      <footer className="px-3 sm:px-4 py-2.5 bg-wa-panel border-t border-wa-border shrink-0">
        {canCommunicate ? (
          <form onSubmit={handleSend} className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-full text-wa-muted hover:text-wa-text hover:bg-black/5 transition shrink-0"
              title="Attach photo or video"
              aria-label="Attach photo or video"
            >
              <Paperclip className="w-5 h-5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/ogg,video/quicktime"
              onChange={handleFileSelect}
              className="hidden"
            />

            <textarea
              rows={1}
              value={text}
              onChange={handleTextChange}
              onKeyDown={handleKeyDown}
              placeholder={mediaFile ? 'Add a caption...' : 'Type a message'}
              className="flex-1 max-h-28 px-4 py-2.5 rounded-xl bg-white text-sm text-wa-text placeholder:text-wa-muted focus:outline-none focus:ring-2 focus:ring-wa-green/30 resize-none"
            />

            <button
              type="submit"
              disabled={sending || (!text.trim() && !mediaFile)}
              className="p-2.5 rounded-full bg-wa-green hover:bg-wa-greenDark text-white transition shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
              aria-label="Send message"
            >
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        ) : (
          <div className="py-2 px-4 rounded-xl bg-white/80 text-center text-xs font-medium text-wa-muted flex items-center justify-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>{gateMessage}</span>
          </div>
        )}
      </footer>

      {/* Photo Lightbox */}
      <Lightbox
        imageUrl={lightboxItem?.url}
        caption={lightboxItem?.caption}
        onClose={() => setLightboxItem(null)}
      />
    </div>
  );
};

export default ChatWindow;
