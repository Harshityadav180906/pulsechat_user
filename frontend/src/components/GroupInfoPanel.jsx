import React, { useState } from 'react';
import {
  ArrowLeft,
  Users,
  Shield,
  UserPlus,
  UserMinus,
  LogOut,
  Loader2,
  Check,
  Lock,
} from 'lucide-react';
import { groupsAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';

const GroupInfoPanel = ({
  group,
  contacts = [],
  onClose,
  onGroupUpdated,
  onLeftGroup,
  onToast,
}) => {
  const { user } = useAuth();
  const { isOnline } = useSocket();
  const [busyId, setBusyId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState([]);
  const [leaving, setLeaving] = useState(false);

  const isAdmin = group.admins?.some((a) => (a._id || a) === user?._id);
  const memberIdSet = new Set(group.members?.map((m) => (m._id || m)));
  const addableContacts = contacts.filter((c) => !memberIdSet.has(c._id));

  const toggleAdd = (id) => {
    setSelectedToAdd((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddMembers = async () => {
    if (selectedToAdd.length === 0) return;
    setBusyId('add');
    try {
      const { data } = await groupsAPI.addMembers(group._id, selectedToAdd);
      onGroupUpdated?.(data.group);
      setSelectedToAdd([]);
      setShowAdd(false);
      onToast?.('Members added to group.', 'success');
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Failed to add members.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (member) => {
    setBusyId(member._id);
    try {
      const { data } = await groupsAPI.removeMember(group._id, member._id);
      onGroupUpdated?.(data.group);
      onToast?.(`Removed ${member.name} from group.`, 'info');
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Failed to remove member.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await groupsAPI.removeMember(group._id, user._id);
      onToast?.(`You left "${group.name}".`, 'info');
      onLeftGroup?.(group._id);
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Failed to leave group.', 'error');
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 sm:inset-auto sm:relative sm:w-[320px] lg:w-[340px] h-full bg-theme-surface sm:border-l border-theme-border flex flex-col shrink-0">
      <header className="h-[64px] pt-safe px-4 bg-theme-header border-b border-theme-border flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="p-2 -ml-1.5 rounded-full text-theme-muted hover:text-theme-text hover:bg-theme-hover/60 transition"
          aria-label="Close group info"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h3 className="text-sm font-semibold text-theme-text">Group Info</h3>
      </header>

      <div className="flex-1 overflow-y-auto custom-scroll pb-safe">
        {/* Group Banner */}
        <div className="px-5 py-6 flex flex-col items-center text-center bg-theme-header/50 border-b border-theme-border">
          <Avatar user={{ _id: group._id, name: group.name, avatar: group.avatar }} size="2xl" />
          <h4 className="mt-4 text-lg font-semibold text-theme-text break-words max-w-full">
            {group.name}
          </h4>
          <p className="text-xs text-theme-muted mt-1 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>{group.members?.length || 0} members</span>
          </p>
          {group.description && (
            <p className="mt-3 text-xs text-theme-text/85 leading-relaxed">{group.description}</p>
          )}
          <div className="mt-3 px-3 py-1 rounded-full bg-theme-accent/10 border border-theme-accent/30 text-[11px] text-theme-accent flex items-center gap-1.5">
            <Lock className="w-3 h-3" />
            <span>Private · Members only</span>
          </div>
        </div>

        {/* Admin Add Members toggle */}
        {isAdmin && (
          <div className="border-b border-theme-border">
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="w-full px-5 py-3.5 flex items-center gap-3 text-theme-primary hover:bg-theme-hover/30 transition text-left"
            >
              <div className="w-9 h-9 rounded-full bg-theme-primary/15 flex items-center justify-center shrink-0">
                <UserPlus className="w-4 h-4 text-theme-primary" />
              </div>
              <span className="text-sm font-semibold text-theme-text">Add members</span>
            </button>

            {showAdd && (
              <div className="px-4 pb-4 space-y-2">
                {addableContacts.length === 0 ? (
                  <p className="text-xs text-theme-muted px-1">
                    All your mutual contacts are already in this group.
                  </p>
                ) : (
                  <>
                    <div className="max-h-44 overflow-y-auto custom-scroll rounded-xl border border-theme-border divide-y divide-theme-border/70 bg-theme-canvas/50">
                      {addableContacts.map((c) => {
                        const checked = selectedToAdd.includes(c._id);
                        return (
                          <button
                            key={c._id}
                            type="button"
                            onClick={() => toggleAdd(c._id)}
                            className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition ${
                              checked ? 'bg-theme-primary/20' : 'hover:bg-theme-hover/30'
                            }`}
                          >
                            <Avatar user={c} size="xs" />
                            <span className="text-xs text-theme-text flex-1 truncate">{c.name}</span>
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                checked ? 'bg-theme-primary border-theme-primary text-white' : 'border-theme-secondary'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      disabled={selectedToAdd.length === 0 || busyId === 'add'}
                      onClick={handleAddMembers}
                      className="w-full py-2 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {busyId === 'add' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Add selected ({selectedToAdd.length})
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Members List */}
        <div className="px-5 pt-4 pb-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-muted">
            Members ({group.members?.length || 0})
          </p>
        </div>
        <div className="divide-y divide-theme-border/60">
          {(group.members || []).map((member) => {
            const mId = member._id || member;
            const isMemberAdmin = group.admins?.some((a) => (a._id || a) === mId);
            const isMe = mId === user?._id;
            return (
              <div
                key={mId}
                className="px-5 py-2.5 flex items-center gap-3 hover:bg-theme-hover/25 transition"
              >
                <Avatar user={member} size="sm" online={isOnline(mId)} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-theme-text truncate">
                      {isMe ? 'You' : member.name}
                    </p>
                    {isMemberAdmin && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-theme-accent/15 text-theme-accent text-[10px] font-semibold shrink-0">
                        <Shield className="w-2.5 h-2.5" />
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-theme-muted truncate">@{member.username}</p>
                </div>

                {isAdmin && !isMe && (
                  <button
                    type="button"
                    disabled={busyId === mId}
                    onClick={() => handleRemoveMember(member)}
                    className="p-2 rounded-full text-theme-muted hover:text-theme-danger hover:bg-theme-danger/15 transition shrink-0"
                    title={`Remove ${member.name}`}
                    aria-label={`Remove ${member.name}`}
                  >
                    {busyId === mId ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserMinus className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Leave Group */}
        <div className="mt-4 border-t border-theme-border">
          <button
            type="button"
            disabled={leaving}
            onClick={handleLeave}
            className="w-full px-5 py-3.5 flex items-center gap-3 text-theme-danger hover:bg-theme-danger/10 transition text-left"
          >
            <div className="w-9 h-9 rounded-full bg-theme-danger/15 flex items-center justify-center shrink-0">
              {leaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
            </div>
            <span className="text-sm font-semibold">Leave group</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default GroupInfoPanel;
