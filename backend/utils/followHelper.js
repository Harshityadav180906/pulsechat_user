import mongoose from 'mongoose';
import User from '../models/User.js';

/**
 * Policy mode for communication gating (messages, calls, statuses).
 * - 'mutual' (default): BOTH users must follow each other.
 * - 'one-way': Requester only needs to follow target user.
 */
export const FOLLOW_POLICY = process.env.FOLLOW_POLICY === 'one-way' ? 'one-way' : 'mutual';

export const GATE_ERROR_MESSAGE =
  FOLLOW_POLICY === 'mutual'
    ? 'Follow each other to send messages or call'
    : 'Follow this user to send messages or call';

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

/**
 * Computes relationship flags between viewerId and targetId straight from MongoDB.
 */
export const getRelationship = async (viewerId, targetId) => {
  if (!isValidObjectId(viewerId) || !isValidObjectId(targetId)) {
    return {
      isFollowing: false,
      isFollowedBy: false,
      isMutual: false,
      canCommunicate: false,
    };
  }

  const [viewer, target] = await Promise.all([
    User.findById(viewerId).select('following').lean(),
    User.findById(targetId).select('following').lean(),
  ]);

  if (!viewer || !target) {
    return {
      isFollowing: false,
      isFollowedBy: false,
      isMutual: false,
      canCommunicate: false,
    };
  }

  const targetStr = targetId.toString();
  const viewerStr = viewerId.toString();

  const isFollowing = viewer.following.some((id) => id.toString() === targetStr);
  const isFollowedBy = target.following.some((id) => id.toString() === viewerStr);
  const isMutual = isFollowing && isFollowedBy;

  return {
    isFollowing,
    isFollowedBy,
    isMutual,
    canCommunicate: FOLLOW_POLICY === 'mutual' ? isMutual : isFollowing,
  };
};

/**
 * Strict access check used by REST routes and Socket.io event handlers.
 * Always reads fresh state from MongoDB so unfollows take effect immediately.
 */
export const canUsersCommunicate = async (userIdA, userIdB) => {
  if (!userIdA || !userIdB) return false;
  if (userIdA.toString() === userIdB.toString()) return false;

  const rel = await getRelationship(userIdA, userIdB);
  return rel.canCommunicate;
};

/**
 * Returns the list of user ObjectIds that satisfy the follow rule for viewerId.
 */
export const getAllowedPeerIds = async (viewerId) => {
  const viewer = await User.findById(viewerId).select('following followers').lean();
  if (!viewer) return [];

  if (FOLLOW_POLICY === 'one-way') {
    return viewer.following;
  }

  const followerSet = new Set(viewer.followers.map((id) => id.toString()));
  return viewer.following.filter((id) => followerSet.has(id.toString()));
};
