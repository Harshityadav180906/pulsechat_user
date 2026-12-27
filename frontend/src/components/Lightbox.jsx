import React, { useEffect } from 'react';
import { X, Download } from 'lucide-react';

const Lightbox = ({ imageUrl, caption, onClose }) => {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex flex-col"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between px-5 py-3 text-white bg-black/40"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm text-white/90 truncate pr-4">{caption || 'Photo preview'}</p>
        <div className="flex items-center gap-2">
          <a
            href={imageUrl}
            download
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-full hover:bg-white/10 transition"
            title="Open / Download image"
          >
            <Download className="w-5 h-5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        <img
          src={imageUrl}
          alt={caption || 'Full view'}
          className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
};

export default Lightbox;
