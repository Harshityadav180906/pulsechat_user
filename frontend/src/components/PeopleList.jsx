import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  UserPlus,
  UserCheck,
  UserMinus,
  MessageSquare,
  Phone,
  Video,
  Lock,
  Loader2,
  Users,
} from 'lucide-react';
import { usersAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';

const PeopleList = ({ onOpenChat, onStartCall, followVersion, onToast }) => {
  const { gateMessage } = useAuth();
  const { isOnline } = useSocket();

  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchUsers = useCallback(
    async (searchText) => {
      try {
        const { data } = await usersAPI.search(searchText);
        setUsers(data.users || []);
      } catch (err) {
        onToast?.(err.response?.data?.message || 'Could not load users.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers(query.trim());
    }, 200);
    return () => clearTimeout(timer);
  }, [query, followVersion, fetchUsers]);

  const handleToggleFollow = async (target) => {
    setBusyId(target._id);
    try {
      const apiCall = target.isFollowing ? usersAPI.unfollow : usersAPI.follow;
      const { data } = await apiCall(target._id);
      setUsers((prev) =>
        prev.map((u) => (u._id === target._id ? { ...u, ...data.relationship } : u))
      );
      onToast?.(data.message, 'success');
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-theme-surface pb-safe">
      {/* Search input */}
      <div className="p-2.5 border-b border-theme-border">
        <div className="relative">
          <Search className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people by name or username..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-theme-input border border-theme-border text-base sm:text-sm text-theme-text placeholder:text-theme-muted/65 focus:outline-none focus:ring-2 focus:ring-theme-primary/50 focus:border-theme-primary"
          />
        </div>
        <p className="mt-2 px-1 text-[11px] text-theme-muted flex items-center gap-1.5">
          <Lock className="w-3 h-3 shrink-0 text-theme-accent" />
          <span>{gateMessage}</span>
        </p>
      </div>

      {/* Results list */}
      <div className="flex-1 overflow-y-auto custom-scroll divide-y divide-theme-border/60">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-14 text-theme-muted">
            <Loader2 className="w-6 h-6 animate-spin text-theme-primary" />
            <span className="text-xs mt-2">Loading people...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center text-theme-muted">
            <Users className="w-10 h-10 opacity-40 mb-3 text-theme-accent" />
            <p className="text-sm font-medium text-theme-text">No users found</p>
            <p className="text-xs mt-1">
              {query
                ? 'Try searching with a different name or username.'
                : 'Invite friends to register so you can connect.'}
            </p>
          </div>
        ) : (
          users.map((person) => {
            const online = isOnline(person._id);
            const isBusy = busyId === person._id;
            const allowed = person.canCommunicate;

            return (
              <div
                key={person._id}
                className="px-3.5 py-3 hover:bg-theme-hover/25 transition flex flex-col gap-2.5"
              >
                <div className="flex items-center gap-3">
                  <Avatar user={person} size="md" online={online} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-theme-text truncate">{person.name}</p>
                      {person.isMutual ? (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-theme-accent/15 text-theme-accent shrink-0">
                          Mutual
                        </span>
                      ) : person.isFollowedBy ? (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-theme-secondary/35 text-theme-accent shrink-0">
                          Follows you
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-theme-muted truncate">@{person.username}</p>
                  </div>

                  {/* Follow / Following / Unfollow button */}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleFollow(person)}
                    className={`group shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 border ${
                      person.isFollowing
                        ? 'bg-theme-hover/70 border-theme-secondary/50 text-theme-text hover:bg-theme-danger/20 hover:border-theme-danger/60 hover:text-theme-danger'
                        : 'bg-theme-primary border-theme-primary text-white hover:bg-theme-primaryHover'
                    } disabled:opacity-60`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : person.isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5 group-hover:hidden" />
                        <UserMinus className="w-3.5 h-3.5 hidden group-hover:inline" />
                        <span className="group-hover:hidden">Following</span>
                        <span className="hidden group-hover:inline">Unfollow</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Quick action row gated by follow rule */}
                <div className="flex items-center justify-between gap-2 pl-14">
                  {allowed ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenChat(person)}
                        className="px-3 py-1.5 rounded-lg bg-theme-primary/20 hover:bg-theme-primary/35 border border-theme-primary/40 text-xs font-medium text-theme-accent flex items-center gap-1.5 transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(person, 'audio')}
                        className="p-2 rounded-lg bg-theme-hover/70 hover:bg-theme-primary/30 text-theme-accent transition"
                        title="Voice Call"
                        aria-label={`Voice call ${person.name}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(person, 'video')}
                        className="p-2 rounded-lg bg-theme-hover/70 hover:bg-theme-primary/30 text-theme-accent transition"
                        title="Video Call"
                        aria-label={`Video call ${person.name}`}
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 w-full">
                      <button
                        type="button"
                        disabled
                        title={gateMessage}
                        className="px-2.5 py-1 rounded-lg bg-theme-hover/35 text-theme-muted/45 text-xs font-medium flex items-center gap-1.5 cursor-not-allowed"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Chat</span>
                      </button>
                      <button
                        type="button"
                        disabled
                        title={gateMessage}
                        className="p-1.5 rounded-lg bg-theme-hover/35 text-theme-muted/45 cursor-not-allowed"
                        aria-label="Voice call disabled"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled
                        title={gateMessage}
                        className="p-1.5 rounded-lg bg-theme-hover/35 text-theme-muted/45 cursor-not-allowed"
                        aria-label="Video call disabled"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] text-theme-muted/75 truncate">
                        {person.isFollowing ? 'Waiting for follow back' : 'Not mutual yet'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default PeopleList;
