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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isTyping, peer._id]);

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
    typingTimeoutRef.current = setTimeout(emitTypingStop, 1800);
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
      onToast?.(err.response?.data?.message || err.message || 'Failed to send message.', 'error');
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
    <div className="flex flex-col h-full w-full min-w-0 bg-theme-canvas relative">
      {/* Chat Header */}
      <header className="h-[64px] pt-safe px-2.5 sm:px-4 bg-theme-header border-b border-theme-border flex items-center justify-between gap-2 shrink-0 z-10">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="md:hidden p-2 -ml-1 rounded-full hover:bg-theme-hover/60 text-theme-muted shrink-0"
            aria-label="Back to chats"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Avatar user={peer} size="md" online={online && canCommunicate} />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-theme-text truncate">{peer.name}</h2>
            <p className="text-xs text-theme-muted truncate">
              {!canCommunicate ? (
                <span className="text-theme-accent">Follow required to communicate</span>
              ) : isTyping ? (
                <span className="text-theme-accent font-medium">typing...</span>
              ) : online ? (
                <span className="text-theme-primary font-medium">online</span>
              ) : (
                formatLastSeen(lastSeen)
              )}
            </p>
          </div>
        </div>

        {/* Voice & Video Call Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!canCommunicate}
            onClick={() => onStartCall(peer, 'audio')}
            title={canCommunicate ? 'Voice call' : gateMessage}
            aria-label="Voice call"
            className={`p-2.5 rounded-full transition ${
              canCommunicate
                ? 'text-theme-muted hover:text-theme-accent hover:bg-theme-hover/60'
                : 'text-theme-muted/35 cursor-not-allowed'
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
                ? 'text-theme-muted hover:text-theme-accent hover:bg-theme-hover/60'
                : 'text-theme-muted/35 cursor-not-allowed'
            }`}
          >
            <Video className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto custom-scroll wa-chat-wallpaper px-3 sm:px-6 md:px-10 py-4 space-y-1.5">
        {!canCommunicate ? (
          <div className="h-full flex items-center justify-center px-2">
            <div className="max-w-sm bg-theme-surface/95 border border-theme-borderStrong rounded-2xl shadow-xl p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-theme-secondary/25 text-theme-accent flex items-center justify-center mx-auto mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-theme-text">{gateMessage}</h3>
              <p className="text-xs text-theme-muted mt-1.5 leading-relaxed">
                You and <span className="font-medium text-theme-accent">{peer.name}</span> are not
                mutually following each other right now. Messaging, calls, and statuses are
                blocked until both users follow each other.
              </p>
            </div>
          </div>
        ) : loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-theme-primary" />
          </div>
        ) : items.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="px-4 py-2 rounded-full bg-theme-surface/90 border border-theme-borderStrong text-xs text-theme-muted">
              No messages yet. Say hi to {peer.name}!
            </div>
          </div>
        ) : (
          <>
            {items.map((item) => {
              if (item.kind === 'divider') {
                return (
                  <div key={item.key} className="flex justify-center my-3">
                    <span className="px-3 py-1 rounded-full bg-theme-hover/70 border border-theme-secondary/30 text-[11px] font-medium text-theme-accent">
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
                    className={`max-w-[82%] sm:max-w-[68%] rounded-2xl shadow-sm ${
                      msg.type === 'text' ? 'px-3.5 py-2' : 'p-1.5'
                    } ${
                      isMine
                        ? 'bg-theme-bubbleOut text-theme-bubbleOutText rounded-br-sm'
                        : 'bg-theme-bubbleIn text-theme-text rounded-bl-sm border border-theme-border'
                    }`}
                  >
                    {msg.type === 'image' && mediaFullUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxItem({ url: mediaFullUrl, caption: msg.text || peer.name })
                        }
                        className="block relative group overflow-hidden rounded-xl"
                      >
                        <img
                          src={mediaFullUrl}
                          alt={msg.text || 'Shared photo'}
                          className="max-h-72 max-w-full w-auto object-cover rounded-xl"
                          loading="lazy"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition flex items-center justify-center">
                          <Maximize2 className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition drop-shadow" />
                        </span>
                      </button>
                    )}

                    {msg.type === 'video' && mediaFullUrl && (
                      <video
                        src={mediaFullUrl}
                        controls
                        preload="metadata"
                        className="max-h-80 max-w-full rounded-xl bg-black"
                      />
                    )}

                    {msg.text && (
                      <p
                        className={`text-[14.2px] leading-snug whitespace-pre-wrap break-words ${
                          msg.type !== 'text' ? 'px-1.5 pt-1.5' : ''
                        }`}
                      >
                        {msg.text}
                      </p>
                    )}

                    <div
                      className={`flex items-center justify-end gap-1 mt-1 ${
                        msg.type !== 'text' ? 'px-1.5 pb-0.5' : ''
                      }`}
                    >
                      <span
                        className={`text-[10.5px] leading-none ${
                          isMine ? 'text-theme-bubbleOutMeta' : 'text-theme-muted'
                        }`}
                      >
                        {formatTime(msg.createdAt)}
                      </span>
                      {isMine && (
                        <span>
                          {msg.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-theme-tickRead" />
                          ) : msg.status === 'delivered' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-theme-bubbleOutMeta" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-theme-bubbleOutMeta" />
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
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-theme-bubbleIn border border-theme-border shadow-sm flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-theme-accent typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-theme-accent typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-theme-accent typing-dot" />
                </div>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Media Preview Bar */}
      {mediaPreview && canCommunicate && (
        <div className="px-3.5 py-2.5 bg-theme-surface border-t border-theme-border flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-black shrink-0 flex items-center justify-center">
            {mediaIsVideo ? (
              <Film className="w-5 h-5 text-theme-accent" />
            ) : (
              <img
                src={mediaPreview}
                alt="Attachment preview"
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-theme-text truncate flex items-center gap-1.5">
              {mediaIsVideo ? (
                <Film className="w-3.5 h-3.5 text-theme-accent" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-theme-accent" />
              )}
              {mediaFile?.name}
            </p>
            <p className="text-[11px] text-theme-muted">
              {mediaFile ? `${(mediaFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to send` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={clearAttachment}
            className="p-2 rounded-full hover:bg-theme-hover text-theme-muted"
            aria-label="Remove attachment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Composer */}
      <footer className="px-2.5 sm:px-4 pt-2.5 pb-safe bg-theme-header border-t border-theme-border shrink-0">
        {canCommunicate ? (
          <form onSubmit={handleSend} className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-full text-theme-muted hover:text-theme-accent hover:bg-theme-hover/60 transition shrink-0"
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
              className="flex-1 max-h-28 px-4 py-2.5 rounded-2xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/60 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary resize-none"
            />

            <button
              type="submit"
              disabled={sending || (!text.trim() && !mediaFile)}
              className="p-2.5 rounded-full bg-theme-primary hover:bg-theme-primaryHover text-white transition shrink-0 disabled:opacity-45 disabled:cursor-not-allowed shadow-md"
              aria-label="Send message"
            >
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        ) : (
          <div className="py-2.5 px-4 rounded-xl bg-theme-input border border-theme-borderStrong text-center text-xs font-medium text-theme-accent flex items-center justify-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{gateMessage}</span>
          </div>
        )}
      </footer>

      <Lightbox
        imageUrl={lightboxItem?.url}
        caption={lightboxItem?.caption}
        onClose={() => setLightboxItem(null)}
      />
    </div>
  );
};

export default ChatWindow;
