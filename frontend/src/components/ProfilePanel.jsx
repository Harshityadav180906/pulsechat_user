import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  User,
  AtSign,
  Mail,
  Calendar,
  Users,
  Copy,
  Check,
  LogOut,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Bell,
  BellOff,
} from 'lucide-react';
import { authAPI, notificationsAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useTheme } from '../context/ThemeContext';
import {
  getNotificationPermission,
  getExistingSubscription,
  enablePushNotifications,
  disablePushNotifications,
  syncPushSubscriptionIfGranted,
  showLocalNotification,
} from '../utils/notifications';
import { ringtone } from '../utils/ringtone';
import Avatar from './Avatar';

const ProfilePanel = ({ onClose, onToast }) => {
  const { user, logout, followPolicy, refreshUser } = useAuth();
  const { connected } = useSocket();
  const { isDark, toggleTheme } = useTheme();
  const [copiedField, setCopiedField] = useState('');

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // Notifications & bell state
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);

  useEffect(() => {
    refreshUser?.();
    const perm = getNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      syncPushSubscriptionIfGranted().then((res) => {
        if (res.synced) setPushSubscribed(true);
        else getExistingSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
      });
    } else {
      getExistingSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
    }
  }, [refreshUser]);

  const handleToggleNotifications = async () => {
    setNotifBusy(true);
    try {
      if (notifPerm === 'granted' && pushSubscribed) {
        await disablePushNotifications();
        setPushSubscribed(false);
        onToast?.('Phone push notifications disabled for this device.', 'info');
      } else {
        const res = await enablePushNotifications();
        setNotifPerm('granted');
        setPushSubscribed(res.mode === 'push');
        ringtone.playMessageBell();
        onToast?.(res.message, 'success');
      }
    } catch (err) {
      setNotifPerm(getNotificationPermission());
      onToast?.(err.message || 'Could not update notifications.', 'error');
    } finally {
      setNotifBusy(false);
    }
  };

  const handleTestNotification = async () => {
    ringtone.playMessageBell();
    showLocalNotification('PulseChat', 'Bell & notifications are working!', false);
    try {
      const { data: keyInfo } = await notificationsAPI.vapidPublicKey();
      if (keyInfo?.enabled && pushSubscribed) {
        const { data } = await notificationsAPI.test();
        onToast?.(data.message || 'Test notification sent!', 'success');
        return;
      }
      onToast?.('Bell & notification test triggered!', 'success');
    } catch (_err) {
      onToast?.('Bell & notification test triggered!', 'success');
    }
  };

  const resetPasswordForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setPwdError('');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setPwdError('New password must be different from your current password.');
      return;
    }

    setSavingPwd(true);
    try {
      const { data } = await authAPI.changePassword({ currentPassword, newPassword });
      onToast?.(data.message || 'Password updated successfully.', 'success');
      resetPasswordForm();
      setShowPasswordForm(false);
    } catch (err) {
      setPwdError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleCopy = async (label, value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      onToast?.(`${label} copied to clipboard.`, 'success');
      setTimeout(() => setCopiedField(''), 1800);
    } catch (_err) {
      onToast?.(`Could not copy ${label.toLowerCase()}.`, 'error');
    }
  };

  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString([], {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  const infoRows = [
    { key: 'name', label: 'Full Name', value: user?.name || '—', icon: User, copyable: false },
    {
      key: 'username',
      label: 'Username',
      value: user?.username ? `@${user.username}` : '—',
      copyValue: user?.username || '',
      icon: AtSign,
      copyable: Boolean(user?.username),
    },
    {
      key: 'email',
      label: 'Email ID',
      value: user?.email || '—',
      copyValue: user?.email || '',
      icon: Mail,
      copyable: Boolean(user?.email),
    },
    { key: 'joined', label: 'Member Since', value: joinedDate, icon: Calendar, copyable: false },
  ];

  return (
    <div className="flex flex-col h-full w-full bg-theme-canvas">
      <header className="h-[64px] pt-safe px-4 bg-theme-header border-b border-theme-border text-theme-text flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="p-2 -ml-1.5 rounded-full text-theme-muted hover:text-theme-text hover:bg-theme-hover/60 transition"
          aria-label="Back"
          title="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-semibold tracking-wide">Profile</h2>
      </header>

      <div className="flex-1 overflow-y-auto custom-scroll pb-safe">
        <div className="bg-theme-surface py-7 px-6 flex flex-col items-center text-center border-b border-theme-border">
          <Avatar user={user} size="2xl" online={connected} />
          <h3 className="mt-4 text-lg font-semibold text-theme-text break-words max-w-full">
            {user?.name || 'User'}
          </h3>
          {user?.username && (
            <p className="text-sm text-theme-muted mt-0.5">@{user.username}</p>
          )}
          <span
            className={`mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
              connected
                ? 'bg-theme-primary/20 text-theme-accent border border-theme-primary/40'
                : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                connected ? 'bg-theme-primary' : 'bg-amber-400'
              }`}
            />
            {connected ? 'Online' : 'Reconnecting...'}
          </span>

          <div className="mt-5 w-full max-w-[260px] grid grid-cols-2 rounded-xl bg-theme-input border border-theme-borderStrong overflow-hidden">
            <div className="py-2.5 px-3 border-r border-theme-borderStrong">
              <p className="text-base font-bold text-theme-accent leading-none">
                {user?.followersCount ?? 0}
              </p>
              <p className="text-[11px] text-theme-muted mt-1">Followers</p>
            </div>
            <div className="py-2.5 px-3">
              <p className="text-base font-bold text-theme-accent leading-none">
                {user?.followingCount ?? 0}
              </p>
              <p className="text-[11px] text-theme-muted mt-1">Following</p>
            </div>
          </div>
        </div>

        {/* Account details */}
        <div className="mt-2.5 bg-theme-surface border-y border-theme-border divide-y divide-theme-border/70">
          {infoRows.map((row) => {
            const Icon = row.icon;
            const isCopied = copiedField === row.label;
            return (
              <div
                key={row.key}
                className="px-5 py-3.5 flex items-center gap-4 hover:bg-theme-hover/25 transition"
              >
                <div className="w-9 h-9 rounded-full bg-theme-hover/60 text-theme-accent flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-theme-muted">
                    {row.label}
                  </p>
                  <p className="text-sm font-medium text-theme-text mt-0.5 break-all">
                    {row.value}
                  </p>
                </div>
                {row.copyable && (
                  <button
                    type="button"
                    onClick={() => handleCopy(row.label, row.copyValue || row.value)}
                    className="p-2 rounded-full text-theme-muted hover:text-theme-accent hover:bg-theme-hover/60 transition shrink-0"
                    title={`Copy ${row.label}`}
                    aria-label={`Copy ${row.label}`}
                  >
                    {isCopied ? (
                      <Check className="w-4 h-4 text-theme-accent" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            );
          })}

          <div className="px-5 py-3.5 flex items-center gap-4">
            <div className="w-9 h-9 rounded-full bg-theme-hover/60 text-theme-accent flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-theme-muted">
                Privacy Gate
              </p>
              <p className="text-xs text-theme-text/90 mt-0.5 leading-snug">
                {followPolicy === 'mutual'
                  ? 'Mutual follow required for messages, calls & statuses'
                  : 'One-way follow required for messages, calls & statuses'}
              </p>
            </div>
          </div>
        </div>

        {/* Account ID */}
        {user?._id && (
          <div className="mt-2.5 bg-theme-surface border-y border-theme-border px-5 py-3 flex items-center gap-4">
            <div className="w-9 h-9 rounded-full bg-theme-hover/60 text-theme-muted flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-theme-muted">
                Account ID
              </p>
              <p className="text-xs font-mono text-theme-muted/85 mt-0.5 truncate">{user._id}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('Account ID', user._id)}
              className="p-2 rounded-full text-theme-muted hover:text-theme-accent hover:bg-theme-hover/60 transition shrink-0"
              title="Copy Account ID"
              aria-label="Copy Account ID"
            >
              {copiedField === 'Account ID' ? (
                <Check className="w-4 h-4 text-theme-accent" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        {/* Appearance / Theme Toggle */}
        <div className="mt-2.5 bg-theme-surface border-y border-theme-border divide-y divide-theme-border/70">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full px-5 py-3.5 flex items-center gap-4 hover:bg-theme-hover/25 transition text-left"
          >
            <div className="w-9 h-9 rounded-full bg-theme-primary/15 text-theme-accent flex items-center justify-center shrink-0">
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-theme-text">Appearance</p>
              <p className="text-xs text-theme-muted">
                {isDark ? 'Dark mode · Blue & Lavender' : 'Light mode · Classic Green'}
              </p>
            </div>
            <span
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                isDark ? 'bg-theme-primary justify-end' : 'bg-theme-borderStrong justify-start'
              }`}
              aria-hidden="true"
            >
              <span className="w-5 h-5 rounded-full bg-white shadow" />
            </span>
          </button>

          {/* Phone Notifications & Bell */}
          <div className="px-5 py-3.5 space-y-3">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-full bg-theme-primary/15 text-theme-accent flex items-center justify-center shrink-0">
                {notifPerm === 'denied' ? (
                  <BellOff className="w-4 h-4 text-theme-danger" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-theme-text">Notifications &amp; Bell</p>
                <p className="text-xs text-theme-muted leading-snug">
                  {notifPerm === 'unsupported'
                    ? 'On iPhone, tap Share → Add to Home Screen first to enable phone alerts.'
                    : notifPerm === 'denied'
                    ? 'Blocked — tap the lock/info icon in your browser bar → Notifications → Allow.'
                    : pushSubscribed
                    ? 'Active for calls & chats (even when offline).'
                    : notifPerm === 'granted'
                    ? 'Browser bell is allowed. Tap below to sync phone push.'
                    : 'Allow alerts & bell sound for calls and messages.'}
                </p>
              </div>
              {notifPerm === 'granted' && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={handleToggleNotifications}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 disabled:opacity-50 ${
                    pushSubscribed || notifPerm === 'granted'
                      ? 'bg-theme-primary justify-end'
                      : 'bg-theme-borderStrong justify-start'
                  }`}
                  title={pushSubscribed ? 'Disable push notifications' : 'Notifications enabled'}
                  aria-label={pushSubscribed ? 'Disable push notifications' : 'Notifications enabled'}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              )}
            </div>

            <div className="pl-[52px] flex flex-wrap items-center gap-2">
              {notifPerm !== 'granted' && notifPerm !== 'unsupported' && notifPerm !== 'denied' && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={handleToggleNotifications}
                  className="px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-sm disabled:opacity-60"
                >
                  {notifBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )}
                  <span>{notifBusy ? 'Enabling...' : 'Allow Notifications'}</span>
                </button>
              )}

              {notifPerm === 'granted' && !pushSubscribed && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={handleToggleNotifications}
                  className="px-3.5 py-2 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
                >
                  {notifBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )}
                  <span>Enable Phone Push</span>
                </button>
              )}

              {notifPerm === 'granted' && (
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="px-3 py-2 rounded-xl bg-theme-primary/15 hover:bg-theme-primary/25 text-xs font-medium text-theme-accent inline-flex items-center gap-1.5 transition"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Test bell &amp; notification</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Change Password section */}
        <div className="mt-2.5 bg-theme-surface border-y border-theme-border">
          <button
            type="button"
            onClick={() => {
              setShowPasswordForm((prev) => {
                if (prev) resetPasswordForm();
                return !prev;
              });
            }}
            className="w-full px-5 py-3.5 flex items-center gap-4 hover:bg-theme-hover/25 transition text-left"
            aria-expanded={showPasswordForm}
          >
            <div className="w-9 h-9 rounded-full bg-theme-primary/20 text-theme-accent flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-theme-text">Change Password</p>
              <p className="text-xs text-theme-muted">Update your account password</p>
            </div>
            {showPasswordForm ? (
              <ChevronUp className="w-4 h-4 text-theme-muted shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-theme-muted shrink-0" />
            )}
          </button>

          {showPasswordForm && (
            <form
              onSubmit={handlePasswordSubmit}
              className="px-5 pb-4 pt-2 space-y-3 border-t border-theme-border/70"
            >
              {pwdError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-theme-danger/15 border border-theme-danger/40 text-xs text-theme-danger"
                >
                  {pwdError}
                </div>
              )}

              {[
                {
                  id: 'current-password',
                  label: 'Current Password',
                  value: currentPassword,
                  setter: setCurrentPassword,
                  show: showCurrent,
                  toggle: () => setShowCurrent((s) => !s),
                  placeholder: 'Enter current password',
                  autoComplete: 'current-password',
                },
                {
                  id: 'new-password',
                  label: 'New Password',
                  value: newPassword,
                  setter: setNewPassword,
                  show: showNew,
                  toggle: () => setShowNew((s) => !s),
                  placeholder: 'At least 6 characters',
                  autoComplete: 'new-password',
                },
                {
                  id: 'confirm-password',
                  label: 'Confirm New Password',
                  value: confirmPassword,
                  setter: setConfirmPassword,
                  show: showConfirm,
                  toggle: () => setShowConfirm((s) => !s),
                  placeholder: 'Re-enter new password',
                  autoComplete: 'new-password',
                },
              ].map((field) => (
                <div key={field.id}>
                  <label
                    htmlFor={field.id}
                    className="block text-[11px] font-medium uppercase tracking-wide text-theme-muted mb-1"
                  >
                    {field.label}
                  </label>
                  <div className="relative">
                    <input
                      id={field.id}
                      type={field.show ? 'text' : 'password'}
                      autoComplete={field.autoComplete}
                      value={field.value}
                      onChange={(e) => field.setter(e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full pl-3 pr-9 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/55 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary"
                    />
                    <button
                      type="button"
                      onClick={field.toggle}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-muted hover:text-theme-text"
                      aria-label={field.show ? 'Hide password' : 'Show password'}
                    >
                      {field.show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {savingPwd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingPwd ? 'Updating...' : 'Update Password'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetPasswordForm();
                    setShowPasswordForm(false);
                  }}
                  disabled={savingPwd}
                  className="py-2.5 px-3 rounded-xl bg-theme-hover/70 hover:bg-theme-hover text-theme-text text-xs font-medium transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Log out button */}
        <div className="mt-2.5 mb-6 bg-theme-surface border-y border-theme-border">
          <button
            type="button"
            onClick={logout}
            className="w-full px-5 py-3.5 flex items-center gap-4 text-theme-danger hover:bg-theme-danger/10 transition text-left"
          >
            <div className="w-9 h-9 rounded-full bg-theme-danger/15 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4 text-theme-danger" />
            </div>
            <span className="text-sm font-semibold">Log out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfilePanel;
