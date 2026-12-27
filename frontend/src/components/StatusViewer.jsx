import React, { useState, useEffect, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, Trash2, Eye } from 'lucide-react';
import { getMediaUrl, statusAPI } from '../api/client';
import { formatRelativeTime } from '../utils/format';
import Avatar from './Avatar';

const STORY_DURATION_MS = 6000;

const StatusViewer = ({
  owner,
  statuses,
  isMine = false,
  onClose,
  onDeleted,
  onViewed,
  onToast,
}) => {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showViewers, setShowViewers] = useState(false);

  const current = statuses[index];

  const handleNext = useCallback(() => {
    if (index < statuses.length - 1) {
      setIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [index, statuses.length, onClose]);

  const handlePrev = useCallback(() => {
    if (index > 0) {
      setIndex((prev) => prev - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [index]);

  // Mark non-own status as viewed
  useEffect(() => {
    if (!current || isMine) return;
    if (!current.viewedByMe) {
      statusAPI
        .markViewed(current._id)
        .then(() => onViewed?.(current._id))
        .catch(() => {});
    }
  }, [current, isMine, onViewed]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, handleNext, handlePrev]);

  // Progress bar auto-advance for text & image stories (videos advance on `onEnded`)
  useEffect(() => {
    if (!current || paused || showViewers || current.type === 'video') return undefined;

    setProgress(0);
    const stepMs = 60;
    const increment = (stepMs / STORY_DURATION_MS) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          clearInterval(timer);
          handleNext();
          return 100;
        }
        return prev + increment;
      });
    }, stepMs);

    return () => clearInterval(timer);
  }, [current, paused, showViewers, handleNext]);

  const handleDelete = async () => {
    if (!current || !isMine) return;
    try {
      await statusAPI.remove(current._id);
      onToast?.('Status deleted.', 'success');
      onDeleted?.();
      if (statuses.length <= 1) {
        onClose();
      } else {
        setIndex((prev) => Math.min(prev, statuses.length - 2));
      }
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Failed to delete status.', 'error');
    }
  };

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-theme-canvas flex flex-col select-none"
      role="dialog"
      aria-modal="true"
    >
      {/* Progress bars */}
      <div className="absolute top-0 left-0 right-0 z-20 pt-safe px-3 mt-3 flex gap-1.5 max-w-2xl mx-auto w-full">
        {statuses.map((s, i) => (
          <div key={s._id} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-theme-accent transition-all duration-75"
              style={{
                width: i < index ? '100%' : i === index ? `${progress}%` : '0%',
              }}
            />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="absolute top-5 left-0 right-0 z-20 px-4 py-2 flex items-center justify-between max-w-2xl mx-auto w-full">
        <div className="flex items-center gap-3 text-white">
          <Avatar user={owner} size="sm" />
          <div>
            <p className="text-sm font-semibold leading-tight">
              {isMine ? 'My status' : owner?.name}
            </p>
            <p className="text-[11px] text-white/75">{formatRelativeTime(current.createdAt)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-white">
          {isMine && (
            <button
              type="button"
              onClick={handleDelete}
              className="p-2 rounded-full bg-black/30 hover:bg-red-600/80 transition"
              title="Delete status"
              aria-label="Delete status"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-black/30 hover:bg-white/20 transition"
            aria-label="Close status viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main content */}
      <div
        className="flex-1 flex items-center justify-center relative overflow-hidden"
        style={
          current.type === 'text'
            ? { backgroundColor: current.backgroundColor || '#008069' }
            : { backgroundColor: '#000' }
        }
        onMouseDown={() => setPaused(true)}
        onMouseUp={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        {current.type === 'text' && (
          <p className="max-w-xl px-8 text-center text-white text-2xl sm:text-3xl font-semibold leading-snug break-words">
            {current.text}
          </p>
        )}

        {current.type === 'image' && (
          <img
            src={getMediaUrl(current.mediaUrl)}
            alt={current.text || 'Status'}
            className="max-h-full max-w-full object-contain"
          />
        )}

        {current.type === 'video' && (
          <video
            key={current._id}
            src={getMediaUrl(current.mediaUrl)}
            autoPlay
            playsInline
            controls
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
            }}
            onEnded={handleNext}
            className="max-h-full max-w-full object-contain"
          />
        )}

        {/* Nav arrows */}
        {index > 0 && (
          <button
            type="button"
            onClick={handlePrev}
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white items-center justify-center transition"
            aria-label="Previous status"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        {index < statuses.length - 1 && (
          <button
            type="button"
            onClick={handleNext}
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white items-center justify-center transition"
            aria-label="Next status"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Caption & owner viewers bar */}
      <div className="bg-theme-header/90 border-t border-theme-border px-4 py-3 pb-safe text-white flex flex-col items-center gap-2">
        {current.type !== 'text' && current.text && (
          <p className="text-sm text-white/95 max-w-xl text-center">{current.text}</p>
        )}

        {isMine && (
          <button
            type="button"
            onClick={() => setShowViewers((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-white/80 hover:text-theme-text px-3 py-1 rounded-full bg-white/10"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>
              {current.viewers?.length || 0}{' '}
              {(current.viewers?.length || 0) === 1 ? 'view' : 'views'}
            </span>
          </button>
        )}

        {isMine && showViewers && (
          <div className="w-full max-w-sm max-h-40 overflow-y-auto custom-scroll bg-[#1f2c34] rounded-xl p-2 mt-1 space-y-1.5">
            {!current.viewers || current.viewers.length === 0 ? (
              <p className="text-xs text-white/60 text-center py-2">No views yet</p>
            ) : (
              current.viewers.map((v, i) => (
                <div key={v.user?._id || i} className="flex items-center gap-2.5 px-2 py-1">
                  <Avatar user={v.user} size="xs" />
                  <span className="text-xs font-medium flex-1 truncate">
                    {v.user?.name || 'User'}
                  </span>
                  <span className="text-[10px] text-white/60">
                    {formatRelativeTime(v.viewedAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatusViewer;
