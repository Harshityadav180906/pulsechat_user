import React, { useState } from 'react';
import { Bell, PhoneCall, MessageSquare, Loader2, X } from 'lucide-react';
import { enablePushNotifications } from '../utils/notifications';
import { ringtone } from '../utils/ringtone';

const NotificationPromptModal = ({ onClose, onEnabled, onToast }) => {
  const [enabling, setEnabling] = useState(false);

  const handleEnable = async () => {
    setEnabling(true);
    try {
      const res = await enablePushNotifications();
      ringtone.playMessageBell();
      onToast?.(res.message, 'success');
      onEnabled?.();
      onClose();
    } catch (err) {
      onToast?.(err.message || 'Could not enable notifications.', 'error');
      onClose();
    } finally {
      setEnabling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-theme-surface border border-theme-borderStrong shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 pb-safe flex flex-col items-center text-center relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-full text-theme-muted hover:text-theme-text hover:bg-theme-hover/50 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-16 h-16 rounded-full bg-theme-primary/15 border border-theme-accent/30 text-theme-accent flex items-center justify-center mb-4 animate-ring-pulse">
            <Bell className="w-7 h-7" />
          </div>

          <h2 className="text-lg font-semibold text-theme-text">
            Enable Notifications &amp; Bell
          </h2>
          <p className="mt-2 text-xs text-theme-muted leading-relaxed">
            Get instant alerts and bell sound on your phone for incoming calls and messages—even
            when you&apos;re offline or have the app closed.
          </p>

          <div className="mt-4 w-full space-y-2 text-left bg-theme-header/80 border border-theme-border rounded-xl p-3">
            <div className="flex items-center gap-2.5 text-xs text-theme-text">
              <PhoneCall className="w-4 h-4 text-theme-accent shrink-0" />
              <span>Voice &amp; video call alerts with ring bell</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-theme-text">
              <MessageSquare className="w-4 h-4 text-theme-primary shrink-0" />
              <span>1-on-1 &amp; group message notifications</span>
            </div>
          </div>

          <div className="mt-5 w-full flex flex-col gap-2">
            <button
              type="button"
              disabled={enabling}
              onClick={handleEnable}
              className="w-full py-3 px-4 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white text-sm font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60 shadow-lg"
            >
              {enabling ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
              <span>{enabling ? 'Enabling...' : 'Allow Notifications'}</span>
            </button>
            <button
              type="button"
              disabled={enabling}
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-theme-hover/50 hover:bg-theme-hover text-theme-muted hover:text-theme-text text-xs font-medium transition"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationPromptModal;
