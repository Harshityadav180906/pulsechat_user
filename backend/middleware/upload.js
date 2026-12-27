import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { UPLOADS_ROOT, ensureUploadDirs } from '../utils/storage.js';

ensureUploadDirs();

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
]);

const VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
]);

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.ogg', '.mov']);

const createDiskStorage = (folder) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDirs();
      cb(null, path.join(UPLOADS_ROOT, folder));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext) ? ext : '';
      const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
      cb(null, uniqueName);
    },
  });

const imageOnlyFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (IMAGE_MIME_TYPES.has(file.mimetype) && (!ext || IMAGE_EXTS.has(ext))) {
    return cb(null, true);
  }
  cb(new Error('Only image files (JPG, PNG, GIF, WEBP) are allowed.'));
};

const imageOrVideoFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isImage = IMAGE_MIME_TYPES.has(file.mimetype) && (!ext || IMAGE_EXTS.has(ext));
  const isVideo = VIDEO_MIME_TYPES.has(file.mimetype) && (!ext || VIDEO_EXTS.has(ext));
  if (isImage || isVideo) {
    return cb(null, true);
  }
  cb(new Error('Only images (JPG, PNG, GIF, WEBP) and videos (MP4, WEBM, OGG, MOV) are allowed.'));
};

export const uploadAvatar = multer({
  storage: createDiskStorage('avatars'),
  fileFilter: imageOnlyFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

export const uploadGroupAvatar = multer({
  storage: createDiskStorage('groups'),
  fileFilter: imageOnlyFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

export const uploadMessageMedia = multer({
  storage: createDiskStorage('messages'),
  fileFilter: imageOrVideoFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
});

export const uploadStatusMedia = multer({
  storage: createDiskStorage('statuses'),
  fileFilter: imageOrVideoFilter,
  limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB
});

export const detectMediaKind = (mimeType = '') => {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  return 'text';
};

export const handleUploadError = (err, _req, res, next) => {
  if (!err) return next();
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Uploaded file is too large.' });
    }
    return res.status(400).json({ message: err.message });
  }
  return res.status(400).json({ message: err.message || 'File upload failed.' });
};
