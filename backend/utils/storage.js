import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

/**
 * Storage adapter abstraction.
 * Currently stores files locally under /uploads (development mode).
 *
 * To swap for Cloudinary or AWS S3:
 *   1. Upload req.file.buffer (or req.file.path) in `saveUploadedFile`.
 *   2. Return the CDN/S3 `url` and `mimeType`.
 *   3. Delete the remote asset by publicId/key in `deleteStoredFile`.
 */
export const ensureUploadDirs = () => {
  const subdirs = ['avatars', 'messages', 'statuses', 'groups'];
  for (const dir of subdirs) {
    fs.mkdirSync(path.join(UPLOADS_ROOT, dir), { recursive: true });
  }
};

export const getPublicFileUrl = (file, folder) => {
  if (!file) return '';
  // Local disk URL served statically from /uploads by Express
  return `/uploads/${folder}/${file.filename}`;
};

export const deleteStoredFile = async (mediaUrl) => {
  if (!mediaUrl || !mediaUrl.startsWith('/uploads/')) return;
  try {
    const relativePath = mediaUrl.replace(/^\/uploads\//, '');
    const resolved = path.resolve(UPLOADS_ROOT, relativePath);
    if (!resolved.startsWith(UPLOADS_ROOT)) return; // Prevent path traversal
    if (fs.existsSync(resolved)) {
      await fs.promises.unlink(resolved);
    }
  } catch (err) {
    console.warn('Could not delete stored file:', mediaUrl, err.message);
  }
};
