import React, { useState, useRef } from 'react';
import { X, Type, Image as ImageIcon, Loader2, Send } from 'lucide-react';
import { statusAPI } from '../api/client';

const BG_COLORS = [
  '#008069',
  '#027eb5',
  '#5e35b1',
  '#c2185b',
  '#e65100',
  '#1f2c34',
  '#2e7d32',
];

const StatusUploader = ({ onClose, onCreated, onToast }) => {
  const [mode, setMode] = useState('text'); // 'text' | 'media'
  const [text, setText] = useState('');
  const [backgroundColor, setBackgroundColor] = useState(BG_COLORS[0]);
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [isVideo, setIsVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validImage = file.type.startsWith('image/');
    const validVideo = file.type.startsWith('video/');
    if (!validImage && !validVideo) {
      onToast?.('Please choose an image or short video file.', 'error');
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      onToast?.('Status media must be under 30 MB.', 'error');
      return;
    }

    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setIsVideo(validVideo);
    setMode('media');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'text' && !text.trim()) {
      onToast?.('Enter some text for your status.', 'error');
      return;
    }
    if (mode === 'media' && !mediaFile) {
      onToast?.('Choose a photo or video to post.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('text', text.trim());
    formData.append('backgroundColor', backgroundColor);
    if (mode === 'media' && mediaFile) {
      formData.append('media', mediaFile);
    }

    setSubmitting(true);
    try {
      await statusAPI.create(formData);
      onToast?.('Status posted! Visible for 24 hours.', 'success');
      onCreated?.();
      onClose();
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Could not post status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const switchToText = () => {
    setMode('text');
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaPreview('');
    setMediaFile(null);
    setIsVideo(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-wa-greenDark text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Create 24-hour Status</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/15 transition"
            aria-label="Close uploader"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode toggle tabs */}
        <div className="flex border-b border-wa-border bg-wa-panel/60">
          <button
            type="button"
            onClick={switchToText}
            className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition ${
              mode === 'text'
                ? 'border-wa-green text-wa-greenDark bg-white'
                : 'border-transparent text-wa-muted hover:text-wa-text'
            }`}
          >
            <Type className="w-4 h-4" />
            Text
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition ${
              mode === 'media'
                ? 'border-wa-green text-wa-greenDark bg-white'
                : 'border-transparent text-wa-muted hover:text-wa-text'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Photo / Video
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/ogg,video/quicktime"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col">
          {/* Preview Canvas */}
          {mode === 'text' ? (
            <div
              className="h-72 p-6 flex flex-col items-center justify-center transition-colors relative"
              style={{ backgroundColor }}
            >
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={700}
                placeholder="Type a status update..."
                className="w-full h-full bg-transparent text-white text-xl font-medium text-center placeholder:text-white/60 resize-none focus:outline-none flex items-center justify-center"
                style={{ paddingTop: '20%' }}
              />
              <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-2">
                {BG_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setBackgroundColor(color)}
                    className={`w-6 h-6 rounded-full border-2 transition ${
                      backgroundColor === color ? 'border-white scale-110' : 'border-white/40'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Select color ${color}`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-black flex flex-col">
              <div className="h-64 flex items-center justify-center overflow-hidden">
                {mediaPreview ? (
                  isVideo ? (
                    <video
                      src={mediaPreview}
                      controls
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <img
                      src={mediaPreview}
                      alt="Status preview"
                      className="max-h-full max-w-full object-contain"
                    />
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-white/70 text-sm hover:text-white"
                  >
                    Click to select a photo or video
                  </button>
                )}
              </div>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={300}
                placeholder="Add a caption (optional)..."
                className="px-4 py-2.5 bg-[#1f2c34] text-white text-sm placeholder:text-white/50 focus:outline-none"
              />
            </div>
          )}

          {/* Submit bar */}
          <div className="p-3 bg-white flex items-center justify-between border-t border-wa-border">
            <span className="text-[11px] text-wa-muted">
              Visible only to mutual contacts · Auto-deletes in 24h
            </span>
            <button
              type="submit"
              disabled={submitting || (mode === 'text' ? !text.trim() : !mediaFile)}
              className="px-4 py-2 rounded-full bg-wa-green hover:bg-wa-greenDark text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Post</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StatusUploader;
