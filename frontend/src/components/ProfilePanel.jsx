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
} from 'lucide-react';
import { authAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';

const ProfilePanel = ({ onClose, onToast }) => {
  const { user, logout, followPolicy, refreshUser } = useAuth();
  const { connected } = useSocket();
  const [copiedField, setCopiedField] = useState('');

  // Change password state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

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

  // Keep followers/following counts fresh when opening the profile panel
  useEffect(() => {
    refreshUser?.();
  }, [refreshUser]);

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
    {
      key: 'name',
      label: 'Full Name',
      value: user?.name || '—',
      icon: User,
      copyable: false,
    },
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
    {
      key: 'joined',
      label: 'Member Since',
      value: joinedDate,
      icon: Calendar,
      copyable: false,
    },
  ];

  return (
    <div className="flex flex-col h-full w-full bg-[#f0f2f5]">
      {/* Header matching Sidebar height */}
      <header className="h-[64px] px-4 bg-wa-greenDark text-white flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 -ml-1.5 rounded-full hover:bg-white/15 transition"
          aria-label="Back"
          title="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-semibold tracking-wide">Profile</h2>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto custom-scroll">
        {/* Large circular avatar banner */}
        <div className="bg-white py-7 px-6 flex flex-col items-center text-center border-b border-wa-border">
          <Avatar user={user} size="2xl" online={connected} />
          <h3 className="mt-4 text-lg font-semibold text-wa-text break-words max-w-full">
            {user?.name || 'User'}
          </h3>
          {user?.username && (
            <p className="text-sm text-wa-muted mt-0.5">@{user.username}</p>
          )}
          <span
            className={`mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
              connected
                ? 'bg-wa-green/15 text-wa-greenDark'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                connected ? 'bg-wa-green' : 'bg-amber-500'
              }`}
            />
            {connected ? 'Online' : 'Reconnecting...'}
          </span>

          {/* Followers / Following summary */}
          <div className="mt-5 w-full max-w-[260px] grid grid-cols-2 rounded-xl bg-wa-panel/80 border border-wa-border overflow-hidden">
            <div className="py-2.5 px-3 border-r border-wa-border">
              <p className="text-base font-bold text-wa-text leading-none">
                {user?.followersCount ?? 0}
              </p>
              <p className="text-[11px] text-wa-muted mt-1">Followers</p>
            </div>
            <div className="py-2.5 px-3">
              <p className="text-base font-bold text-wa-text leading-none">
                {user?.followingCount ?? 0}
              </p>
              <p className="text-[11px] text-wa-muted mt-1">Following</p>
            </div>
          </div>
        </div>

        {/* Account Details section */}
        <div className="mt-2.5 bg-white border-y border-wa-border divide-y divide-wa-border/70">
          {infoRows.map((row) => {
            const Icon = row.icon;
            const isCopied = copiedField === row.label;
            return (
              <div
                key={row.key}
                className="px-5 py-3.5 flex items-center gap-4 hover:bg-[#f7f8fa] transition"
              >
                <div className="w-9 h-9 rounded-full bg-wa-panel text-wa-greenDark flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-wa-muted">
                    {row.label}
                  </p>
                  <p className="text-sm font-medium text-wa-text mt-0.5 break-all">
                    {row.value}
                  </p>
                </div>
                {row.copyable && (
                  <button
                    type="button"
                    onClick={() => handleCopy(row.label, row.copyValue || row.value)}
                    className="p-2 rounded-full text-wa-muted hover:text-wa-greenDark hover:bg-wa-panel transition shrink-0"
                    title={`Copy ${row.label}`}
                    aria-label={`Copy ${row.label}`}
                  >
                    {isCopied ? (
                      <Check className="w-4 h-4 text-wa-green" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            );
          })}

          {/* Follow Privacy Policy Row */}
          <div className="px-5 py-3.5 flex items-center gap-4">
            <div className="w-9 h-9 rounded-full bg-wa-panel text-wa-greenDark flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-wa-muted">
                Privacy Gate
              </p>
              <p className="text-xs text-wa-text mt-0.5 leading-snug">
                {followPolicy === 'mutual'
                  ? 'Mutual follow required for messages, calls & statuses'
                  : 'One-way follow required for messages, calls & statuses'}
              </p>
            </div>
          </div>
        </div>

        {/* Account ID helper row (compact) */}
        {user?._id && (
          <div className="mt-2.5 bg-white border-y border-wa-border px-5 py-3 flex items-center gap-4">
            <div className="w-9 h-9 rounded-full bg-wa-panel text-wa-muted flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-wa-muted">
                Account ID
              </p>
              <p className="text-xs font-mono text-wa-muted mt-0.5 truncate">{user._id}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('Account ID', user._id)}
              className="p-2 rounded-full text-wa-muted hover:text-wa-greenDark hover:bg-wa-panel transition shrink-0"
              title="Copy Account ID"
              aria-label="Copy Account ID"
            >
              {copiedField === 'Account ID' ? (
                <Check className="w-4 h-4 text-wa-green" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        {/* Change Password section */}
        <div className="mt-2.5 bg-white border-y border-wa-border">
          <button
            type="button"
            onClick={() => {
              setShowPasswordForm((prev) => {
                if (prev) resetPasswordForm();
                return !prev;
              });
            }}
            className="w-full px-5 py-3.5 flex items-center gap-4 hover:bg-[#f7f8fa] transition text-left"
            aria-expanded={showPasswordForm}
          >
            <div className="w-9 h-9 rounded-full bg-wa-panel text-wa-greenDark flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-wa-text">Change Password</p>
              <p className="text-xs text-wa-muted">Update your account password</p>
            </div>
            {showPasswordForm ? (
              <ChevronUp className="w-4 h-4 text-wa-muted shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-wa-muted shrink-0" />
            )}
          </button>

          {showPasswordForm && (
            <form
              onSubmit={handlePasswordSubmit}
              className="px-5 pb-4 pt-1 space-y-3 border-t border-wa-border/60"
            >
              {pwdError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  {pwdError}
                </div>
              )}

              <div>
                <label
                  htmlFor="current-password"
                  className="block text-[11px] font-medium uppercase tracking-wide text-wa-muted mb-1"
                >
                  Current Password
                </label>
                <div className="relative">
                  <input
                    id="current-password"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full pl-3 pr-9 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-wa-green/40 focus:border-wa-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-wa-muted hover:text-wa-text"
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="block text-[11px] font-medium uppercase tracking-wide text-wa-muted mb-1"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-3 pr-9 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-wa-green/40 focus:border-wa-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-wa-muted hover:text-wa-text"
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-[11px] font-medium uppercase tracking-wide text-wa-muted mb-1"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full pl-3 pr-9 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-wa-green/40 focus:border-wa-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-wa-muted hover:text-wa-text"
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="flex-1 py-2 px-3 rounded-lg bg-wa-green hover:bg-wa-greenDark text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 disabled:opacity-60"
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
                  className="py-2 px-3 rounded-lg bg-wa-panel hover:bg-gray-200 text-wa-text text-xs font-medium transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Log out button matching screenshot */}
        <div className="mt-2.5 mb-6 bg-white border-y border-wa-border">
          <button
            type="button"
            onClick={logout}
            className="w-full px-5 py-3.5 flex items-center gap-4 text-wa-danger hover:bg-red-50 transition text-left"
          >
            <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4 text-wa-danger" />
            </div>
            <span className="text-sm font-semibold">Log out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfilePanel;
