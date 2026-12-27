import React from 'react';
import { Plus, CircleDashed, Loader2, Lock, Film } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getMediaUrl } from '../api/client';
import { formatRelativeTime } from '../utils/format';
import Avatar from './Avatar';

const StatusList = ({
  myStatuses,
  contactStatuses,
  loading,
  onOpenUploader,
  onViewMyStatus,
  onViewContactStatus,
}) => {
  const { user, gateMessage } = useAuth();
  const latestMine = myStatuses.length > 0 ? myStatuses[myStatuses.length - 1] : null;

  const renderThumbnail = (status, fallbackUser) => {
    if (status?.type === 'image' && status.mediaUrl) {
      return (
        <img
          src={getMediaUrl(status.mediaUrl)}
          alt="Status preview"
          className="w-full h-full object-cover"
        />
      );
    }
    if (status?.type === 'text') {
      return (
        <div
          className="w-full h-full flex items-center justify-center p-1 text-[8px] font-semibold text-white text-center leading-tight overflow-hidden"
          style={{ backgroundColor: status.backgroundColor || '#0e6ddd' }}
        >
          <span className="line-clamp-2">{status.text}</span>
        </div>
      );
    }
    if (status?.type === 'video' && status.mediaUrl) {
      return (
        <div className="w-full h-full bg-theme-hover flex items-center justify-center text-white">
          <Film className="w-5 h-5 text-theme-accent" />
        </div>
      );
    }
    return <Avatar user={fallbackUser} size="md" />;
  };

  return (
    <div className="flex flex-col h-full bg-theme-surface overflow-y-auto custom-scroll pb-safe">
      {/* My Status card */}
      <div className="p-3 border-b border-theme-border">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (myStatuses.length > 0 ? onViewMyStatus() : onOpenUploader())}
            className="relative shrink-0"
            aria-label={myStatuses.length > 0 ? 'View my status' : 'Add status'}
          >
            <div
              className={`w-12 h-12 rounded-full p-0.5 ${
                myStatuses.length > 0 ? 'ring-2 ring-theme-accent' : 'ring-1 ring-theme-borderStrong'
              }`}
            >
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-theme-input">
                {latestMine ? renderThumbnail(latestMine, user) : <Avatar user={user} size="md" />}
              </div>
            </div>
            {myStatuses.length === 0 && (
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-theme-primary text-white border-2 border-theme-surface flex items-center justify-center">
                <Plus className="w-3 h-3" />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => (myStatuses.length > 0 ? onViewMyStatus() : onOpenUploader())}
            className="flex-1 text-left min-w-0"
          >
            <p className="text-sm font-medium text-theme-text">My status</p>
            <p className="text-xs text-theme-muted truncate">
              {latestMine
                ? `${myStatuses.length} update${myStatuses.length > 1 ? 's' : ''} · ${formatRelativeTime(latestMine.createdAt)}`
                : 'Tap to add a 24-hour status update'}
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenUploader}
            className="shrink-0 p-2.5 rounded-full bg-theme-primary/20 hover:bg-theme-primary/35 text-theme-accent transition"
            title="Post new status"
            aria-label="Post new status"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Contact statuses header */}
      <div className="px-4 py-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
          Recent updates
        </span>
        <span className="text-[11px] text-theme-muted/80 flex items-center gap-1" title={gateMessage}>
          <Lock className="w-3 h-3 text-theme-accent" />
          24h stories
        </span>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-theme-muted">
          <Loader2 className="w-6 h-6 animate-spin text-theme-primary" />
        </div>
      ) : contactStatuses.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center text-theme-muted">
          <CircleDashed className="w-10 h-10 opacity-40 mb-3 text-theme-accent" />
          <p className="text-sm font-medium text-theme-text">No status updates yet</p>
          <p className="text-xs mt-1 leading-relaxed text-theme-muted/85">
            Statuses posted by people you mutually follow appear here and expire after 24 hours.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-theme-border/60">
          {contactStatuses.map((group) => {
            const latest = group.statuses[group.statuses.length - 1];
            return (
              <button
                key={group.user._id}
                type="button"
                onClick={() => onViewContactStatus(group)}
                className="w-full px-3.5 py-3 flex items-center gap-3 hover:bg-theme-hover/30 transition text-left"
              >
                <div
                  className={`w-12 h-12 rounded-full p-0.5 shrink-0 ${
                    group.hasUnviewed ? 'ring-2 ring-theme-accent' : 'ring-2 ring-theme-borderStrong'
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-theme-input">
                    {renderThumbnail(latest, group.user)}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-theme-text truncate">{group.user.name}</p>
                  <p className="text-xs text-theme-muted mt-0.5 truncate">
                    {formatRelativeTime(group.latestAt)} · {group.statuses.length}{' '}
                    {group.statuses.length === 1 ? 'update' : 'updates'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StatusList;
