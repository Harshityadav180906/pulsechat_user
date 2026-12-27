import express from 'express';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import {
  FOLLOW_POLICY,
  isValidObjectId,
  getRelationship,
} from '../utils/followHelper.js';
import { emitFollowUpdated, terminateActiveCallBetween } from '../socket/index.js';

const router = express.Router();

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/users?search=<query>
// Search all registered users (excluding self) with live follow relationship flags
router.get('/', requireAuth, async (req, res) => {
  try {
    const query = (req.query.search || '').trim();
    const filter = { _id: { $ne: req.user._id } };

    if (query) {
      const safe = escapeRegex(query);
      const regex = new RegExp(safe, 'i');
      filter.$or = [{ name: regex }, { username: regex }];
    }

    const me = await User.findById(req.user._id).select('following followers').lean();
    const followingSet = new Set(me.following.map((id) => id.toString()));
    const followerSet = new Set(me.followers.map((id) => id.toString()));

    const users = await User.find(filter)
      .select('name username avatar lastSeen createdAt')
      .sort({ name: 1 })
      .limit(50)
      .lean();

    const results = users.map((u) => {
      const idStr = u._id.toString();
      const isFollowing = followingSet.has(idStr);
      const isFollowedBy = followerSet.has(idStr);
      const isMutual = isFollowing && isFollowedBy;
      const canCommunicate = FOLLOW_POLICY === 'mutual' ? isMutual : isFollowing;

      return {
        ...u,
        isFollowing,
        isFollowedBy,
        isMutual,
        canCommunicate,
      };
    });

    return res.json({ users: results, followPolicy: FOLLOW_POLICY });
  } catch (error) {
    console.error('Search users error:', error);
    return res.status(500).json({ message: 'Failed to search users.' });
  }
});

// GET /api/users/:id/relationship
router.get('/:id/relationship', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    const relationship = await getRelationship(req.user._id, targetId);
    return res.json({ relationship, followPolicy: FOLLOW_POLICY });
  } catch (error) {
    console.error('Relationship check error:', error);
    return res.status(500).json({ message: 'Failed to check relationship.' });
  }
});

// POST /api/users/:id/follow
router.post('/:id/follow', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot follow yourself.' });
    }

    const target = await User.findById(targetId).select('_id name username avatar lastSeen');
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    await Promise.all([
      User.updateOne({ _id: req.user._id }, { $addToSet: { following: target._id } }),
      User.updateOne({ _id: target._id }, { $addToSet: { followers: req.user._id } }),
    ]);

    const relationshipForMe = await getRelationship(req.user._id, target._id);
    const relationshipForTarget = await getRelationship(target._id, req.user._id);

    // Notify both users in real time via Socket.io
    emitFollowUpdated(req.app.get('io'), req.user._id.toString(), target._id.toString(), {
      actorId: req.user._id.toString(),
      targetId: target._id.toString(),
      action: 'follow',
      relationshipForActor: relationshipForMe,
      relationshipForTarget,
    });

    return res.json({
      message: `You are now following ${target.name}.`,
      user: {
        _id: target._id,
        name: target.name,
        username: target.username,
        avatar: target.avatar,
        lastSeen: target.lastSeen,
        ...relationshipForMe,
      },
      relationship: relationshipForMe,
    });
  } catch (error) {
    console.error('Follow error:', error);
    return res.status(500).json({ message: 'Failed to follow user.' });
  }
});

// POST /api/users/:id/unfollow
router.post('/:id/unfollow', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot unfollow yourself.' });
    }

    const target = await User.findById(targetId).select('_id name username avatar lastSeen');
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    await Promise.all([
      User.updateOne({ _id: req.user._id }, { $pull: { following: target._id } }),
      User.updateOne({ _id: target._id }, { $pull: { followers: req.user._id } }),
    ]);

    const relationshipForMe = await getRelationship(req.user._id, target._id);
    const relationshipForTarget = await getRelationship(target._id, req.user._id);

    const io = req.app.get('io');

    // Immediately terminate any active call between these users if follow gate is broken
    if (!relationshipForMe.canCommunicate) {
      terminateActiveCallBetween(io, req.user._id.toString(), target._id.toString(), 'unfollowed');
    }

    // Immediately notify both users so UI locks messaging/calls and hides statuses
    emitFollowUpdated(io, req.user._id.toString(), target._id.toString(), {
      actorId: req.user._id.toString(),
      targetId: target._id.toString(),
      action: 'unfollow',
      relationshipForActor: relationshipForMe,
      relationshipForTarget,
    });

    return res.json({
      message: `Unfollowed ${target.name}.`,
      user: {
        _id: target._id,
        name: target.name,
        username: target.username,
        avatar: target.avatar,
        lastSeen: target.lastSeen,
        ...relationshipForMe,
      },
      relationship: relationshipForMe,
    });
  } catch (error) {
    console.error('Unfollow error:', error);
    return res.status(500).json({ message: 'Failed to unfollow user.' });
  }
});

export default router;
