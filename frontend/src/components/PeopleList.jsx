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
    <div className="flex flex-col h-full bg-[#0b1929] pb-safe">
      {/* Search input */}
      <div className="p-2.5 border-b border-[#252d3e]">
        <div className="relative">
          <Search className="w-4 h-4 text-[#c1a4d1] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people by name or username..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#112236] border border-[#252d3e] text-base sm:text-sm text-[#f1f5f9] placeholder:text-[#c1a4d1]/65 focus:outline-none focus:ring-2 focus:ring-[#0e6ddd]/50 focus:border-[#0e6ddd]"
          />
        </div>
        <p className="mt-2 px-1 text-[11px] text-[#c1a4d1] flex items-center gap-1.5">
          <Lock className="w-3 h-3 shrink-0 text-[#e4acfb]" />
          <span>{gateMessage}</span>
        </p>
      </div>

      {/* Results list */}
      <div className="flex-1 overflow-y-auto custom-scroll divide-y divide-[#252d3e]/60">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-14 text-[#c1a4d1]">
            <Loader2 className="w-6 h-6 animate-spin text-[#0e6ddd]" />
            <span className="text-xs mt-2">Loading people...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center text-[#c1a4d1]">
            <Users className="w-10 h-10 opacity-40 mb-3 text-[#e4acfb]" />
            <p className="text-sm font-medium text-[#f1f5f9]">No users found</p>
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
                className="px-3.5 py-3 hover:bg-[#3a3f50]/25 transition flex flex-col gap-2.5"
              >
                <div className="flex items-center gap-3">
                  <Avatar user={person} size="md" online={online} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[#f1f5f9] truncate">{person.name}</p>
                      {person.isMutual ? (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#e4acfb]/15 text-[#e4acfb] shrink-0">
                          Mutual
                        </span>
                      ) : person.isFollowedBy ? (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#8c648c]/35 text-[#e4acfb] shrink-0">
                          Follows you
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[#c1a4d1] truncate">@{person.username}</p>
                  </div>

                  {/* Follow / Following / Unfollow button */}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleFollow(person)}
                    className={`group shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 border ${
                      person.isFollowing
                        ? 'bg-[#3a3f50]/70 border-[#8c648c]/50 text-[#f1f5f9] hover:bg-[#f43f5e]/20 hover:border-[#f43f5e]/60 hover:text-[#fda4af]'
                        : 'bg-[#0e6ddd] border-[#0e6ddd] text-white hover:bg-[#0b5cbd]'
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
                        className="px-3 py-1.5 rounded-lg bg-[#0e6ddd]/20 hover:bg-[#0e6ddd]/35 border border-[#0e6ddd]/40 text-xs font-medium text-[#e4acfb] flex items-center gap-1.5 transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(person, 'audio')}
                        className="p-2 rounded-lg bg-[#3a3f50]/70 hover:bg-[#0e6ddd]/30 text-[#e4acfb] transition"
                        title="Voice Call"
                        aria-label={`Voice call ${person.name}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(person, 'video')}
                        className="p-2 rounded-lg bg-[#3a3f50]/70 hover:bg-[#0e6ddd]/30 text-[#e4acfb] transition"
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
                        className="px-2.5 py-1 rounded-lg bg-[#3a3f50]/35 text-[#c1a4d1]/45 text-xs font-medium flex items-center gap-1.5 cursor-not-allowed"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Chat</span>
                      </button>
                      <button
                        type="button"
                        disabled
                        title={gateMessage}
                        className="p-1.5 rounded-lg bg-[#3a3f50]/35 text-[#c1a4d1]/45 cursor-not-allowed"
                        aria-label="Voice call disabled"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled
                        title={gateMessage}
                        className="p-1.5 rounded-lg bg-[#3a3f50]/35 text-[#c1a4d1]/45 cursor-not-allowed"
                        aria-label="Video call disabled"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] text-[#c1a4d1]/75 truncate">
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
