import express from 'express';
import Group from '../models/Group.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import {
  uploadGroupAvatar,
  uploadMessageMedia,
  detectMediaKind,
  handleUploadError,
} from '../middleware/upload.js';
import { getPublicFileUrl, deleteStoredFile } from '../utils/storage.js';
import { isValidObjectId, getAllowedPeerIds } from '../utils/followHelper.js';
import { emitToUser, emitToUsers } from '../socket/index.js';
import { sendPushToUsers } from '../utils/push.js';

const router = express.Router();

const isMemberOf = (group, userId) =>
  group.members.some((m) => (m._id || m).toString() === userId.toString());

const isAdminOf = (group, userId) =>
  group.admins.some((a) => (a._id || a).toString() === userId.toString());

const parseMemberIds = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return raw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);
    }
  }
  return [];
};

// GET /api/groups
// Strictly returns ONLY groups where req.user._id is an active member
router.get('/', requireAuth, async (req, res) => {
  try {
    const meId = req.user._id;
    const groups = await Group.find({ members: meId })
      .populate('members', 'name username avatar lastSeen')
      .populate('admins', '_id name username')
      .sort({ updatedAt: -1 })
      .lean();

    const enriched = await Promise.all(
      groups.map(async (group) => {
        const lastMessage = await Message.findOne({ group: group._id })
          .sort({ createdAt: -1 })
          .populate('sender', 'name username avatar')
          .lean();

        return {
          ...group,
          memberCount: group.members.length,
          lastMessage: lastMessage || null,
        };
      })
    );

    enriched.sort((a, b) => {
      const aTime = a.lastMessage
        ? new Date(a.lastMessage.createdAt).getTime()
        : new Date(a.updatedAt).getTime();
      const bTime = b.lastMessage
        ? new Date(b.lastMessage.createdAt).getTime()
        : new Date(b.updatedAt).getTime();
      return bTime - aTime;
    });

    return res.json({ groups: enriched });
  } catch (error) {
    console.error('Get groups error:', error);
    return res.status(500).json({ message: 'Failed to load groups.' });
  }
});

// POST /api/groups
// Create a group — members must satisfy the follow policy with the creator
router.post(
  '/',
  requireAuth,
  (req, res, next) => {
    uploadGroupAvatar.single('avatar')(req, res, (err) => {
      if (err) return handleUploadError(err, req, res, next);
      next();
    });
  },
  async (req, res) => {
    const avatarUrl = req.file ? getPublicFileUrl(req.file, 'groups') : '';
    try {
      const { name = '', description = '' } = req.body;
      const trimmedName = name.trim();

      if (trimmedName.length < 2) {
        if (avatarUrl) await deleteStoredFile(avatarUrl);
        return res.status(400).json({ message: 'Group name must be at least 2 characters.' });
      }

      const rawIds = parseMemberIds(req.body.memberIds);
      const allowedPeerIds = await getAllowedPeerIds(req.user._id);
      const allowedSet = new Set(allowedPeerIds.map((id) => id.toString()));

      const uniqueInvited = Array.from(
        new Set(
          rawIds
            .map((id) => String(id).trim())
            .filter(
              (id) =>
                isValidObjectId(id) &&
                id !== req.user._id.toString() &&
                allowedSet.has(id)
            )
        )
      );

      if (uniqueInvited.length === 0) {
        if (avatarUrl) await deleteStoredFile(avatarUrl);
        return res.status(400).json({
          message: 'Select at least 1 mutually followed contact to create a group.',
        });
      }

      const existingUsers = await User.find({ _id: { $in: uniqueInvited } })
        .select('_id')
        .lean();
      const memberIds = [
        req.user._id,
        ...existingUsers.map((u) => u._id),
      ];

      const group = await Group.create({
        name: trimmedName,
        description: typeof description === 'string' ? description.trim() : '',
        avatar: avatarUrl,
        creator: req.user._id,
        admins: [req.user._id],
        members: memberIds,
      });

      const populated = await Group.findById(group._id)
        .populate('members', 'name username avatar lastSeen')
        .populate('admins', '_id name username')
        .lean();

      const payload = {
        ...populated,
        memberCount: populated.members.length,
        lastMessage: null,
      };

      // Notify ONLY group members
      emitToUsers(req.app.get('io'), memberIds, 'group:updated', {
        groupId: group._id.toString(),
        action: 'created',
        group: payload,
      });

      return res.status(201).json({ group: payload });
    } catch (error) {
      if (avatarUrl) await deleteStoredFile(avatarUrl);
      console.error('Create group error:', error);
      return res.status(500).json({ message: 'Failed to create group.' });
    }
  }
);

// GET /api/groups/:groupId
// Strictly visible to group members only
router.get('/:groupId', requireAuth, async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json({ message: 'Invalid group ID.' });
    }

    const group = await Group.findById(groupId)
      .populate('members', 'name username avatar lastSeen')
      .populate('admins', '_id name username')
      .lean();

    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    if (!isMemberOf(group, req.user._id)) {
      return res.status(403).json({
        message: 'Only members of this group can view it.',
        code: 'GROUP_MEMBERS_ONLY',
      });
    }

    return res.json({
      group: { ...group, memberCount: group.members.length },
    });
  } catch (error) {
    console.error('Get group error:', error);
    return res.status(500).json({ message: 'Failed to load group.' });
  }
});

// PUT /api/groups/:groupId (Admin only: update name, description, avatar)
router.put(
  '/:groupId',
  requireAuth,
  (req, res, next) => {
    uploadGroupAvatar.single('avatar')(req, res, (err) => {
      if (err) return handleUploadError(err, req, res, next);
      next();
    });
  },
  async (req, res) => {
    const newAvatarUrl = req.file ? getPublicFileUrl(req.file, 'groups') : '';
    try {
      const { groupId } = req.params;
      if (!isValidObjectId(groupId)) {
        if (newAvatarUrl) await deleteStoredFile(newAvatarUrl);
        return res.status(400).json({ message: 'Invalid group ID.' });
      }

      const group = await Group.findById(groupId);
      if (!group) {
        if (newAvatarUrl) await deleteStoredFile(newAvatarUrl);
        return res.status(404).json({ message: 'Group not found.' });
      }

      if (!isMemberOf(group, req.user._id) || !isAdminOf(group, req.user._id)) {
        if (newAvatarUrl) await deleteStoredFile(newAvatarUrl);
        return res.status(403).json({ message: 'Only group admins can update group details.' });
      }

      if (typeof req.body.name === 'string' && req.body.name.trim().length >= 2) {
        group.name = req.body.name.trim().slice(0, 60);
      }
      if (typeof req.body.description === 'string') {
        group.description = req.body.description.trim().slice(0, 300);
      }
      if (newAvatarUrl) {
        const oldAvatar = group.avatar;
        group.avatar = newAvatarUrl;
        if (oldAvatar) await deleteStoredFile(oldAvatar);
      }

      await group.save();

      const populated = await Group.findById(group._id)
        .populate('members', 'name username avatar lastSeen')
        .populate('admins', '_id name username')
        .lean();

      emitToUsers(req.app.get('io'), group.members, 'group:updated', {
        groupId: group._id.toString(),
        action: 'updated',
        group: { ...populated, memberCount: populated.members.length },
      });

      return res.json({ group: { ...populated, memberCount: populated.members.length } });
    } catch (error) {
      if (newAvatarUrl) await deleteStoredFile(newAvatarUrl);
      console.error('Update group error:', error);
      return res.status(500).json({ message: 'Failed to update group.' });
    }
  }
);

// POST /api/groups/:groupId/members (Admin only: add mutual-follow contacts)
router.post('/:groupId/members', requireAuth, async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json({ message: 'Invalid group ID.' });
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    if (!isMemberOf(group, req.user._id) || !isAdminOf(group, req.user._id)) {
      return res.status(403).json({ message: 'Only group admins can add members.' });
    }

    const allowedPeerIds = await getAllowedPeerIds(req.user._id);
    const allowedSet = new Set(allowedPeerIds.map((id) => id.toString()));
    const existingSet = new Set(group.members.map((id) => id.toString()));

    const candidateIds = parseMemberIds(req.body.memberIds)
      .map((id) => String(id).trim())
      .filter((id) => isValidObjectId(id) && allowedSet.has(id) && !existingSet.has(id));

    if (candidateIds.length === 0) {
      return res.status(400).json({
        message: 'No eligible new mutual contacts selected.',
      });
    }

    group.members.push(...Array.from(new Set(candidateIds)));
    await group.save();

    const populated = await Group.findById(group._id)
      .populate('members', 'name username avatar lastSeen')
      .populate('admins', '_id name username')
      .lean();

    emitToUsers(req.app.get('io'), group.members, 'group:updated', {
      groupId: group._id.toString(),
      action: 'members_added',
      group: { ...populated, memberCount: populated.members.length },
    });

    return res.json({
      message: 'Members added successfully.',
      group: { ...populated, memberCount: populated.members.length },
    });
  } catch (error) {
    console.error('Add group members error:', error);
    return res.status(500).json({ message: 'Failed to add members.' });
  }
});

// DELETE /api/groups/:groupId/members/:memberId (Admin removes member OR member leaves)
router.delete('/:groupId/members/:memberId', requireAuth, async (req, res) => {
  try {
    const { groupId, memberId } = req.params;
    if (!isValidObjectId(groupId) || !isValidObjectId(memberId)) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const meId = req.user._id.toString();
    if (!isMemberOf(group, meId)) {
      return res.status(403).json({ message: 'Only group members can perform this action.' });
    }

    const isSelfLeave = memberId === meId;
    if (!isSelfLeave && !isAdminOf(group, meId)) {
      return res.status(403).json({ message: 'Only group admins can remove other members.' });
    }

    if (!isMemberOf(group, memberId)) {
      return res.status(404).json({ message: 'User is not a member of this group.' });
    }

    group.members = group.members.filter((m) => m.toString() !== memberId);
    group.admins = group.admins.filter((a) => a.toString() !== memberId);

    const io = req.app.get('io');

    // Delete group completely if no members remain
    if (group.members.length === 0) {
      const oldAvatar = group.avatar;
      const msgs = await Message.find({ group: group._id }).select('mediaUrl').lean();
      await Promise.all([
        Message.deleteMany({ group: group._id }),
        group.deleteOne(),
        oldAvatar ? deleteStoredFile(oldAvatar) : Promise.resolve(),
        ...msgs.filter((m) => m.mediaUrl).map((m) => deleteStoredFile(m.mediaUrl)),
      ]);
      emitToUser(io, memberId, 'group:removed', {
        groupId: group._id.toString(),
        reason: isSelfLeave ? 'left' : 'removed',
      });
      return res.json({ message: 'You left the group.', deleted: true });
    }

    // Ensure at least one admin remains
    if (group.admins.length === 0) {
      group.admins.push(group.members[0]);
    }

    await group.save();

    // Immediately hide group from the removed user
    emitToUser(io, memberId, 'group:removed', {
      groupId: group._id.toString(),
      reason: isSelfLeave ? 'left' : 'removed',
    });

    const populated = await Group.findById(group._id)
      .populate('members', 'name username avatar lastSeen')
      .populate('admins', '_id name username')
      .lean();

    emitToUsers(io, group.members, 'group:updated', {
      groupId: group._id.toString(),
      action: 'member_removed',
      group: { ...populated, memberCount: populated.members.length },
    });

    return res.json({
      message: isSelfLeave ? 'You left the group.' : 'Member removed.',
      group: { ...populated, memberCount: populated.members.length },
    });
  } catch (error) {
    console.error('Remove group member error:', error);
    return res.status(500).json({ message: 'Failed to update group members.' });
  }
});

// GET /api/groups/:groupId/messages
// Strictly member-only
router.get('/:groupId/messages', requireAuth, async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json({ message: 'Invalid group ID.' });
    }

    const group = await Group.findById(groupId)
      .populate('members', 'name username avatar lastSeen')
      .populate('admins', '_id name username')
      .lean();

    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    if (!isMemberOf(group, req.user._id)) {
      return res.status(403).json({
        message: 'Only members of this group can view its messages.',
        code: 'GROUP_MEMBERS_ONLY',
      });
    }

    const limit = Math.min(parseInt(req.query.limit || '100', 10) || 100, 200);
    const messages = await Message.find({ group: groupId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'name username avatar')
      .lean();

    messages.reverse();

    return res.json({
      group: { ...group, memberCount: group.members.length },
      messages,
    });
  } catch (error) {
    console.error('Get group messages error:', error);
    return res.status(500).json({ message: 'Failed to load group messages.' });
  }
});

// POST /api/groups/:groupId/messages (text, photo, video — strictly member-only)
router.post(
  '/:groupId/messages',
  requireAuth,
  (req, res, next) => {
    uploadMessageMedia.single('media')(req, res, (err) => {
      if (err) return handleUploadError(err, req, res, next);
      next();
    });
  },
  async (req, res) => {
    const uploadedUrl = req.file ? getPublicFileUrl(req.file, 'messages') : '';

    try {
      const { groupId } = req.params;
      if (!isValidObjectId(groupId)) {
        if (uploadedUrl) await deleteStoredFile(uploadedUrl);
        return res.status(400).json({ message: 'Invalid group ID.' });
      }

      const group = await Group.findById(groupId).select('name members').lean();
      if (!group) {
        if (uploadedUrl) await deleteStoredFile(uploadedUrl);
        return res.status(404).json({ message: 'Group not found.' });
      }

      if (!isMemberOf(group, req.user._id)) {
        if (uploadedUrl) await deleteStoredFile(uploadedUrl);
        return res.status(403).json({
          message: 'Only members of this group can send messages.',
          code: 'GROUP_MEMBERS_ONLY',
        });
      }

      const trimmedText = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      const mediaType = req.file ? detectMediaKind(req.file.mimetype) : 'text';

      if (mediaType === 'text' && !trimmedText) {
        return res.status(400).json({ message: 'Message text or media file is required.' });
      }

      const message = await Message.create({
        sender: req.user._id,
        receiver: null,
        group: groupId,
        type: mediaType,
        text: trimmedText,
        mediaUrl: uploadedUrl,
        mediaMimeType: req.file ? req.file.mimetype : '',
        status: 'sent',
      });

      await Group.updateOne({ _id: groupId }, { $set: { updatedAt: new Date() } });

      const populated = await Message.findById(message._id)
        .populate('sender', 'name username avatar')
        .lean();

      // Broadcast STRICTLY to current group members
      emitToUsers(req.app.get('io'), group.members, 'group:message:new', populated);

      // Push notification to all other members of the group
      const otherMembers = group.members.filter((m) => m.toString() !== req.user._id.toString());
      const previewBody =
        trimmedText || (mediaType === 'image' ? 'Sent a photo' : mediaType === 'video' ? 'Sent a video' : 'New message');
      sendPushToUsers(otherMembers, {
        kind: 'group',
        title: `${group.name}`,
        body: `${req.user.name}: ${previewBody}`,
        tag: `group-${groupId}`,
        groupId,
        url: '/',
      }).catch(() => {});

      return res.status(201).json({ message: populated });
    } catch (error) {
      if (uploadedUrl) await deleteStoredFile(uploadedUrl);
      console.error('Send group message error:', error);
      return res.status(500).json({ message: 'Failed to send group message.' });
    }
  }
);

export default router;
