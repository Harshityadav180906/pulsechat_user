import express from 'express';
import Status, { STATUS_LIFETIME_MS } from '../models/Status.js';
import { requireAuth } from '../middleware/auth.js';
import {
  uploadStatusMedia,
  detectMediaKind,
  handleUploadError,
} from '../middleware/upload.js';
import { getPublicFileUrl, deleteStoredFile } from '../utils/storage.js';
import {
  GATE_ERROR_MESSAGE,
  isValidObjectId,
  canUsersCommunicate,
  getAllowedPeerIds,
} from '../utils/followHelper.js';
import { emitToUser } from '../socket/index.js';

const router = express.Router();

// GET /api/status
// Returns active (<24h) statuses for self and allowed contacts (mutual follow by default)
router.get('/', requireAuth, async (req, res) => {
  try {
    const meId = req.user._id;
    const cutoff = new Date(Date.now() - STATUS_LIFETIME_MS);
    const allowedIds = await getAllowedPeerIds(meId);

    const [myRaw, contactsRaw] = await Promise.all([
      Status.find({ user: meId, createdAt: { $gte: cutoff } })
        .sort({ createdAt: 1 })
        .populate('viewers.user', 'name username avatar')
        .lean(),
      allowedIds.length > 0
        ? Status.find({ user: { $in: allowedIds }, createdAt: { $gte: cutoff } })
            .sort({ createdAt: 1 })
            .populate('user', 'name username avatar')
            .lean()
        : Promise.resolve([]),
    ]);

    const myStatuses = myRaw.map((s) => ({
      ...s,
      expiresAt: new Date(new Date(s.createdAt).getTime() + STATUS_LIFETIME_MS),
      viewerCount: s.viewers ? s.viewers.length : 0,
    }));

    // Group contacts' statuses by user
    const groupMap = new Map();
    for (const s of contactsRaw) {
      if (!s.user) continue;
      const uid = s.user._id.toString();
      const viewedByMe = Array.isArray(s.viewers)
        ? s.viewers.some((v) => v.user?.toString() === meId.toString())
        : false;

      if (!groupMap.has(uid)) {
        groupMap.set(uid, {
          user: s.user,
          statuses: [],
          hasUnviewed: false,
          latestAt: s.createdAt,
        });
      }

      const group = groupMap.get(uid);
      group.statuses.push({
        _id: s._id,
        user: s.user._id,
        type: s.type,
        text: s.text,
        backgroundColor: s.backgroundColor,
        mediaUrl: s.mediaUrl,
        mediaMimeType: s.mediaMimeType,
        createdAt: s.createdAt,
        expiresAt: new Date(new Date(s.createdAt).getTime() + STATUS_LIFETIME_MS),
        viewedByMe,
      });

      if (!viewedByMe) group.hasUnviewed = true;
      if (new Date(s.createdAt) > new Date(group.latestAt)) {
        group.latestAt = s.createdAt;
      }
    }

    const contactStatuses = Array.from(groupMap.values()).sort(
      (a, b) => new Date(b.latestAt) - new Date(a.latestAt)
    );

    return res.json({
      myStatuses,
      contactStatuses,
    });
  } catch (error) {
    console.error('Get statuses error:', error);
    return res.status(500).json({ message: 'Failed to load statuses.' });
  }
});

// POST /api/status
// Uploads a new 24-hour status (text, image, or short video)
router.post('/', requireAuth, (req, res, next) => {
  uploadStatusMedia.single('media')(req, res, (err) => {
    if (err) return handleUploadError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  const uploadedUrl = req.file ? getPublicFileUrl(req.file, 'statuses') : '';

  try {
    const { text = '', backgroundColor = '#008069' } = req.body;
    const trimmedText = typeof text === 'string' ? text.trim() : '';
    const mediaType = req.file ? detectMediaKind(req.file.mimetype) : 'text';

    if (mediaType === 'text' && !trimmedText) {
      return res.status(400).json({ message: 'Please enter status text or upload a photo/video.' });
    }

    const status = await Status.create({
      user: req.user._id,
      type: mediaType,
      text: trimmedText,
      backgroundColor: /^#[0-9a-fA-F]{3,8}$/.test(backgroundColor)
        ? backgroundColor
        : '#008069',
      mediaUrl: uploadedUrl,
      mediaMimeType: req.file ? req.file.mimetype : '',
    });

    const io = req.app.get('io');
    const allowedPeers = await getAllowedPeerIds(req.user._id);
    const notifyPayload = {
      statusId: status._id.toString(),
      userId: req.user._id.toString(),
    };

    emitToUser(io, req.user._id.toString(), 'status:updated', notifyPayload);
    for (const peerId of allowedPeers) {
      emitToUser(io, peerId.toString(), 'status:updated', notifyPayload);
    }

    return res.status(201).json({
      status: {
        ...status.toObject(),
        expiresAt: new Date(status.createdAt.getTime() + STATUS_LIFETIME_MS),
        viewerCount: 0,
      },
    });
  } catch (error) {
    if (uploadedUrl) await deleteStoredFile(uploadedUrl);
    console.error('Create status error:', error);
    return res.status(500).json({ message: 'Failed to post status.' });
  }
});

// POST /api/status/:id/view
// Marks a status as viewed — strictly gated by the follow rule
router.post('/:id/view', requireAuth, async (req, res) => {
  try {
    const statusId = req.params.id;
    if (!isValidObjectId(statusId)) {
      return res.status(400).json({ message: 'Invalid status ID.' });
    }

    const status = await Status.findById(statusId);
    if (!status) {
      return res.status(404).json({ message: 'Status not found or expired.' });
    }

    const ownerId = status.user.toString();
    const meId = req.user._id.toString();

    if (ownerId === meId) {
      return res.json({ viewed: true });
    }

    const allowed = await canUsersCommunicate(meId, ownerId);
    if (!allowed) {
      return res.status(403).json({
        message: GATE_ERROR_MESSAGE,
        code: 'FOLLOW_REQUIRED',
      });
    }

    const alreadyViewed = status.viewers.some((v) => v.user.toString() === meId);
    if (!alreadyViewed) {
      status.viewers.push({ user: req.user._id, viewedAt: new Date() });
      await status.save();

      emitToUser(req.app.get('io'), ownerId, 'status:updated', {
        statusId: status._id.toString(),
        userId: ownerId,
      });
    }

    return res.json({ viewed: true });
  } catch (error) {
    console.error('View status error:', error);
    return res.status(500).json({ message: 'Failed to record status view.' });
  }
});

// DELETE /api/status/:id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const statusId = req.params.id;
    if (!isValidObjectId(statusId)) {
      return res.status(400).json({ message: 'Invalid status ID.' });
    }

    const status = await Status.findById(statusId);
    if (!status) {
      return res.status(404).json({ message: 'Status not found.' });
    }

    if (status.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own status.' });
    }

    const mediaUrl = status.mediaUrl;
    await status.deleteOne();
    if (mediaUrl) await deleteStoredFile(mediaUrl);

    const io = req.app.get('io');
    const allowedPeers = await getAllowedPeerIds(req.user._id);
    const notifyPayload = { statusId, userId: req.user._id.toString(), deleted: true };

    emitToUser(io, req.user._id.toString(), 'status:updated', notifyPayload);
    for (const peerId of allowedPeers) {
      emitToUser(io, peerId.toString(), 'status:updated', notifyPayload);
    }

    return res.json({ message: 'Status deleted.' });
  } catch (error) {
    console.error('Delete status error:', error);
    return res.status(500).json({ message: 'Failed to delete status.' });
  }
});

export default router;
