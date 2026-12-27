import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Paperclip,
  Send,
  X,
  Loader2,
  Image as ImageIcon,
  Film,
  Maximize2,
  Users,
  Info,
} from 'lucide-react';
import { getMediaUrl, groupsAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatDateDivider, formatTime } from '../utils/format';
import Avatar from './Avatar';
import Lightbox from './Lightbox';
import GroupInfoPanel from './GroupInfoPanel';

const GroupChatWindow = ({
  group,
  messages,
  loading,
  typingText,
  contacts,
  onBack,
  onMessageSent,
  onGroupUpdated,
  onLeftGroup,
  onToast,
}) => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [mediaIsVideo, setMediaIsVideo] = useState(false);
  const [sending, setSending] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [showInfo, setShowInfo] = useState(false);

  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingEmittedRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingText, group._id]);

  useEffect(() => {
    setText('');
    setShowInfo(false);
    clearAttachment();
  }, [group._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearAttachment = () => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaPreview('');
    setMediaFile(null);
    setMediaIsVideo(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const emitTypingStop = () => {
    if (socket && isTypingEmittedRef.current) {
      socket.emit('group:typing:stop', { groupId: group._id });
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
    if (!socket) return;

    if (val.trim() && !isTypingEmittedRef.current) {
      socket.emit('group:typing:start', { groupId: group._id });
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
    const trimmed = text.trim();
    if (!trimmed && !mediaFile) return;

    emitTypingStop();
    setSending(true);
    try {
      if (mediaFile) {
        const formData = new FormData();
        formData.append('text', trimmed);
        formData.append('media', mediaFile);
        const { data } = await groupsAPI.sendMedia(group._id, formData);
        onMessageSent?.(data.message);
        setText('');
        clearAttachment();
      } else if (socket?.connected) {
        await new Promise((resolve, reject) => {
          socket.emit('group:message:send', { groupId: group._id, text: trimmed }, (ack) => {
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
        const { data } = await groupsAPI.sendText(group._id, trimmed);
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

  // Date dividers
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
    <div className="flex h-full w-full min-w-0 bg-theme-canvas relative overflow-hidden">
      <div className="flex flex-col flex-1 h-full min-w-0">
        {/* Header */}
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
            <button
              type="button"
              onClick={() => setShowInfo((s) => !s)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-xl p-1 hover:bg-theme-hover/35 transition"
            >
              <Avatar
                user={{ _id: group._id, name: group.name, avatar: group.avatar }}
                size="md"
              />
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-theme-text truncate">{group.name}</h2>
                <p className="text-xs text-theme-muted truncate">
                  {typingText ? (
                    <span className="text-theme-accent font-medium">{typingText}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 shrink-0" />
                      {group.members?.length || group.memberCount || 0} members · tap for info
                    </span>
                  )}
                </p>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowInfo((s) => !s)}
            className={`p-2.5 rounded-full transition shrink-0 ${
              showInfo
                ? 'bg-theme-primary/25 text-theme-accent'
                : 'text-theme-muted hover:text-theme-text hover:bg-theme-hover/60'
            }`}
            title="Group info"
            aria-label="Group info"
          >
            <Info className="w-5 h-5" />
          </button>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto custom-scroll wa-chat-wallpaper px-3 sm:px-6 md:px-10 py-4 space-y-2">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-theme-primary" />
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="px-4 py-2.5 rounded-xl bg-theme-surface/90 border border-theme-borderStrong/70 text-xs text-theme-muted text-center max-w-xs">
                Group created! Messages here are visible only to members of{' '}
                <span className="text-theme-accent font-medium">{group.name}</span>.
              </div>
            </div>
          ) : (
            items.map((item) => {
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
              const senderObj = typeof msg.sender === 'object' ? msg.sender : null;
              const senderId = senderObj?._id || msg.sender;
              const isMine = senderId === user?._id;
              const mediaFullUrl = msg.mediaUrl ? getMediaUrl(msg.mediaUrl) : '';

              return (
                <div
                  key={item.key}
                  className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMine && (
                    <Avatar user={senderObj || { name: 'User' }} size="xs" className="mb-1 shrink-0" />
                  )}
                  <div
                    className={`max-w-[82%] sm:max-w-[68%] rounded-2xl shadow-sm ${
                      msg.type === 'text' ? 'px-3.5 py-2' : 'p-1.5'
                    } ${
                      isMine
                        ? 'bg-theme-bubbleOut text-theme-bubbleOutText rounded-br-sm'
                        : 'bg-theme-bubbleIn text-theme-text rounded-bl-sm border border-theme-border'
                    }`}
                  >
                    {!isMine && senderObj?.name && (
                      <p
                        className={`text-[11px] font-semibold text-theme-accent mb-0.5 ${
                          msg.type !== 'text' ? 'px-1.5 pt-0.5' : ''
                        }`}
                      >
                        {senderObj.name}
                      </p>
                    )}

                    {msg.type === 'image' && mediaFullUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxItem({
                            url: mediaFullUrl,
                            caption: msg.text || senderObj?.name || group.name,
                          })
                        }
                        className="block relative group overflow-hidden rounded-xl"
                      >
                        <img
                          src={mediaFullUrl}
                          alt={msg.text || 'Group photo'}
                          className="max-h-72 max-w-full w-auto object-cover rounded-xl"
                          loading="lazy"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition flex items-center justify-center">
                          <Maximize2 className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition" />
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
                      className={`flex items-center justify-end mt-1 ${
                        msg.type !== 'text' ? 'px-1.5 pb-0.5' : ''
                      }`}
                    >
                      <span
                        className={`text-[10px] leading-none ${
                          isMine ? 'text-theme-bubbleOutMeta' : 'text-theme-muted'
                        }`}
                      >
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Media preview bar */}
        {mediaPreview && (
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
                {mediaFile ? `${(mediaFile.size / (1024 * 1024)).toFixed(2)} MB` : ''}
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
              placeholder={mediaFile ? 'Add a caption...' : `Message ${group.name}...`}
              className="flex-1 max-h-28 px-4 py-2.5 rounded-2xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/60 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary resize-none"
            />
            <button
              type="submit"
              disabled={sending || (!text.trim() && !mediaFile)}
              className="p-2.5 rounded-full bg-theme-primary hover:bg-theme-primaryHover text-white transition shrink-0 disabled:opacity-45 shadow-md"
              aria-label="Send group message"
            >
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        </footer>
      </div>

      {/* Group Info Drawer */}
      {showInfo && (
        <GroupInfoPanel
          group={group}
          contacts={contacts}
          onClose={() => setShowInfo(false)}
          onGroupUpdated={onGroupUpdated}
          onLeftGroup={onLeftGroup}
          onToast={onToast}
        />
      )}

      <Lightbox
        imageUrl={lightboxItem?.url}
        caption={lightboxItem?.caption}
        onClose={() => setLightboxItem(null)}
      />
    </div>
  );
};

export default GroupChatWindow;
