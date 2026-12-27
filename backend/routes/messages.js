import express from 'express';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import {
  uploadMessageMedia,
  detectMediaKind,
  handleUploadError,
} from '../middleware/upload.js';
import { getPublicFileUrl, deleteStoredFile } from '../utils/storage.js';
import {
  GATE_ERROR_MESSAGE,
  isValidObjectId,
  canUsersCommunicate,
  getAllowedPeerIds,
  getRelationship,
} from '../utils/followHelper.js';
import { emitToUser, isUserOnline } from '../socket/index.js';
import { sendPushToUser } from '../utils/push.js';

const router = express.Router();

// GET /api/messages/conversations
// Returns all contacts allowed by the follow policy, enriched with lastMessage & unreadCount
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const meId = req.user._id;
    const allowedIds = await getAllowedPeerIds(meId);

    if (allowedIds.length === 0) {
      return res.json({ conversations: [] });
    }

    const peers = await User.find({ _id: { $in: allowedIds } })
      .select('name username avatar lastSeen')
      .lean();

    const conversations = await Promise.all(
      peers.map(async (peer) => {
        const [lastMessage, unreadCount] = await Promise.all([
          Message.findOne({
            group: null,
            $or: [
              { sender: meId, receiver: peer._id },
              { sender: peer._id, receiver: meId },
            ],
          })
            .sort({ createdAt: -1 })
            .lean(),
          Message.countDocuments({
            group: null,
            sender: peer._id,
            receiver: meId,
            status: { $ne: 'read' },
          }),
        ]);

        return {
          peer: {
            ...peer,
            isFollowing: true,
            isFollowedBy: true,
            isMutual: true,
            canCommunicate: true,
            online: isUserOnline(peer._id.toString()),
          },
          lastMessage: lastMessage || null,
          unreadCount,
        };
      })
    );

    // Sort: most recent message first, then alphabetical by peer name
    conversations.sort((a, b) => {
      const aTime = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const bTime = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.peer.name.localeCompare(b.peer.name);
    });

    return res.json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    return res.status(500).json({ message: 'Failed to load conversations.' });
  }
});

// GET /api/messages/:userId
// Fetches chat history with a peer — strictly gated by the follow rule
router.get('/:userId', requireAuth, async (req, res) => {
  try {
    const peerId = req.params.userId;
    if (!isValidObjectId(peerId)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const peer = await User.findById(peerId).select('name username avatar lastSeen').lean();
    if (!peer) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const relationship = await getRelationship(req.user._id, peerId);
    if (!relationship.canCommunicate) {
      return res.status(403).json({
        message: GATE_ERROR_MESSAGE,
        code: 'FOLLOW_REQUIRED',
        relationship,
        peer: { ...peer, ...relationship, online: isUserOnline(peerId) },
        messages: [],
      });
    }

    const limit = Math.min(parseInt(req.query.limit || '100', 10) || 100, 200);

    const messages = await Message.find({
      group: null,
      $or: [
        { sender: req.user._id, receiver: peerId },
        { sender: peerId, receiver: req.user._id },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    messages.reverse();

    // Mark any incoming unread messages as read immediately
    const unreadIds = messages
      .filter((m) => m.receiver.toString() === req.user._id.toString() && m.status !== 'read')
      .map((m) => m._id);

    if (unreadIds.length > 0) {
      const readAt = new Date();
      await Message.updateMany(
        { _id: { $in: unreadIds } },
        { $set: { status: 'read', readAt } }
      );
      for (const m of messages) {
        if (unreadIds.some((id) => id.toString() === m._id.toString())) {
          m.status = 'read';
          m.readAt = readAt;
        }
      }
      emitToUser(req.app.get('io'), peerId, 'message:read', {
        by: req.user._id.toString(),
        messageIds: unreadIds.map((id) => id.toString()),
        readAt,
      });
    }

    return res.json({
      messages,
      peer: { ...peer, ...relationship, online: isUserOnline(peerId) },
      relationship,
    });
  } catch (error) {
    console.error('Get messages error:', error);
    return res.status(500).json({ message: 'Failed to load messages.' });
  }
});

// POST /api/messages
// Sends a text, image, or video message — strictly gated by the follow rule
router.post('/', requireAuth, (req, res, next) => {
  uploadMessageMedia.single('media')(req, res, (err) => {
    if (err) return handleUploadError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  const uploadedUrl = req.file ? getPublicFileUrl(req.file, 'messages') : '';

  try {
    const { receiverId, text = '' } = req.body;

    if (!isValidObjectId(receiverId)) {
      if (uploadedUrl) await deleteStoredFile(uploadedUrl);
      return res.status(400).json({ message: 'Valid receiverId is required.' });
    }

    if (receiverId === req.user._id.toString()) {
      if (uploadedUrl) await deleteStoredFile(uploadedUrl);
      return res.status(400).json({ message: 'You cannot send messages to yourself.' });
    }

    // Strict server-side follow check before storing or emitting anything
    const allowed = await canUsersCommunicate(req.user._id, receiverId);
    if (!allowed) {
      if (uploadedUrl) await deleteStoredFile(uploadedUrl);
      return res.status(403).json({
        message: GATE_ERROR_MESSAGE,
        code: 'FOLLOW_REQUIRED',
      });
    }

    const trimmedText = typeof text === 'string' ? text.trim() : '';
    const mediaType = req.file ? detectMediaKind(req.file.mimetype) : 'text';

    if (mediaType === 'text' && !trimmedText) {
      return res.status(400).json({ message: 'Message text or media file is required.' });
    }

    const receiverOnline = isUserOnline(receiverId);

    const message = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      type: mediaType,
      text: trimmedText,
      mediaUrl: uploadedUrl,
      mediaMimeType: req.file ? req.file.mimetype : '',
      status: receiverOnline ? 'delivered' : 'sent',
    });

    const payload = message.toObject();
    const io = req.app.get('io');

    // Push to receiver's active sockets AND sender's other tabs
    emitToUser(io, receiverId, 'message:new', payload);
    emitToUser(io, req.user._id.toString(), 'message:new', payload);

    // Send Web Push notification to receiver's phone/browser
    const previewBody =
      trimmedText || (mediaType === 'image' ? 'Sent a photo' : mediaType === 'video' ? 'Sent a video' : 'New message');
    sendPushToUser(receiverId, {
      kind: 'message',
      title: req.user.name,
      body: previewBody,
      tag: `dm-${req.user._id}`,
      peerId: req.user._id.toString(),
      url: '/',
    }).catch(() => {});

    return res.status(201).json({ message: payload });
  } catch (error) {
    if (uploadedUrl) await deleteStoredFile(uploadedUrl);
    console.error('Send message error:', error);
    return res.status(500).json({ message: 'Failed to send message.' });
  }
});

// POST /api/messages/:userId/read
router.post('/:userId/read', requireAuth, async (req, res) => {
  try {
    const peerId = req.params.userId;
    if (!isValidObjectId(peerId)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const allowed = await canUsersCommunicate(req.user._id, peerId);
    if (!allowed) {
      return res.status(403).json({ message: GATE_ERROR_MESSAGE, code: 'FOLLOW_REQUIRED' });
    }

    const unread = await Message.find({
      sender: peerId,
      receiver: req.user._id,
      status: { $ne: 'read' },
    }).select('_id');

    if (unread.length === 0) {
      return res.json({ updated: 0 });
    }

    const readAt = new Date();
    const ids = unread.map((m) => m._id);

    await Message.updateMany(
      { _id: { $in: ids } },
      { $set: { status: 'read', readAt } }
    );

    emitToUser(req.app.get('io'), peerId, 'message:read', {
      by: req.user._id.toString(),
      messageIds: ids.map((id) => id.toString()),
      readAt,
    });

    return res.json({ updated: ids.length, readAt });
  } catch (error) {
    console.error('Mark read error:', error);
    return res.status(500).json({ message: 'Failed to mark messages as read.' });
  }
});

export default router;
