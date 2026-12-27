import { verifyToken } from '../middleware/auth.js';
import User from '../models/User.js';
import Message from '../models/Message.js';
import Group from '../models/Group.js';
import {
  GATE_ERROR_MESSAGE,
  canUsersCommunicate,
  isValidObjectId,
} from '../utils/followHelper.js';
import { sendPushToUser, sendPushToUsers } from '../utils/push.js';

// Map<userIdString, Set<socketIdString>>
const onlineUsers = new Map();

// Map<callId, { callerId, calleeId, callType }>
const activeCalls = new Map();

// Map<calleeUserId, { from, caller, offer, callType, createdAt, timer }>
// Stores incoming calls placed while the callee was offline/backgrounded so they pop up on reconnect
const pendingOfflineCalls = new Map();
const PENDING_CALL_TTL_MS = 60 * 1000;

const clearPendingCall = (calleeId) => {
  const key = calleeId?.toString();
  const entry = pendingOfflineCalls.get(key);
  if (entry) {
    clearTimeout(entry.timer);
    pendingOfflineCalls.delete(key);
  }
};

const getCallKey = (userA, userB) => [userA.toString(), userB.toString()].sort().join(':');

export const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(userId.toString());
  return Boolean(sockets && sockets.size > 0);
};

export const emitToUser = (io, userId, event, payload) => {
  if (!io || !userId) return;
  io.to(`user:${userId.toString()}`).emit(event, payload);
};

export const emitToUsers = (io, userIds, event, payload) => {
  if (!io || !Array.isArray(userIds)) return;
  const seen = new Set();
  for (const id of userIds) {
    const str = (id?._id || id)?.toString();
    if (!str || seen.has(str)) continue;
    seen.add(str);
    io.to(`user:${str}`).emit(event, payload);
  }
};

export const emitFollowUpdated = (io, actorId, targetId, payload) => {
  if (!io) return;
  emitToUser(io, actorId, 'follow:updated', {
    peerId: targetId,
    relationship: payload.relationshipForActor,
    action: payload.action,
    actorId,
  });
  emitToUser(io, targetId, 'follow:updated', {
    peerId: actorId,
    relationship: payload.relationshipForTarget,
    action: payload.action,
    actorId,
  });
  // Trigger status list refresh immediately for both sides
  emitToUser(io, actorId, 'status:updated', { reason: 'follow_change', peerId: targetId });
  emitToUser(io, targetId, 'status:updated', { reason: 'follow_change', peerId: actorId });
};

export const terminateActiveCallBetween = (io, userA, userB, reason = 'unfollowed') => {
  const key = getCallKey(userA, userB);
  if (activeCalls.has(key)) {
    const call = activeCalls.get(key);
    activeCalls.delete(key);
    emitToUser(io, call.callerId, 'call:ended', {
      by: userA,
      peerId: call.calleeId,
      reason,
      message: reason === 'unfollowed' ? GATE_ERROR_MESSAGE : 'Call ended.',
    });
    emitToUser(io, call.calleeId, 'call:ended', {
      by: userA,
      peerId: call.callerId,
      reason,
      message: reason === 'unfollowed' ? GATE_ERROR_MESSAGE : 'Call ended.',
    });
  }
};

export const registerSocketHandlers = (io) => {
  // Authenticate every Socket.io connection using JWT
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id).select('_id name username avatar').lean();
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user._id.toString();
      socket.userProfile = user;
      next();
    } catch (error) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);

    // Track online presence
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    const wasOffline = onlineUsers.get(userId).size === 0;
    onlineUsers.get(userId).add(socket.id);

    // Send full list of currently online user IDs to this newly connected client
    socket.emit('presence:list', Array.from(onlineUsers.keys()));

    if (wasOffline) {
      socket.broadcast.emit('presence:update', { userId, online: true });
    }

    // If someone called this user while their phone was offline/locked, deliver the ringing modal now
    const pendingCall = pendingOfflineCalls.get(userId);
    if (pendingCall && Date.now() - pendingCall.createdAt < PENDING_CALL_TTL_MS) {
      clearPendingCall(userId);
      setTimeout(() => {
        if (isUserOnline(userId)) {
          emitToUser(io, userId, 'call:incoming', {
            from: pendingCall.from,
            caller: pendingCall.caller,
            offer: pendingCall.offer,
            callType: pendingCall.callType,
          });
        }
      }, 250);
    }

    // =========================================================================
    // MESSAGING EVENTS (strictly follow-gated on every event)
    // =========================================================================
    socket.on('message:send', async (data, ack) => {
      try {
        const { to, text } = data || {};
        if (!isValidObjectId(to) || to === userId) {
          return ack?.({ ok: false, message: 'Invalid recipient.' });
        }

        const allowed = await canUsersCommunicate(userId, to);
        if (!allowed) {
          socket.emit('error:forbidden', {
            scope: 'message',
            peerId: to,
            message: GATE_ERROR_MESSAGE,
          });
          return ack?.({ ok: false, code: 'FOLLOW_REQUIRED', message: GATE_ERROR_MESSAGE });
        }

        const trimmed = typeof text === 'string' ? text.trim() : '';
        if (!trimmed) {
          return ack?.({ ok: false, message: 'Message text cannot be empty.' });
        }

        const message = await Message.create({
          sender: userId,
          receiver: to,
          type: 'text',
          text: trimmed,
          status: isUserOnline(to) ? 'delivered' : 'sent',
        });

        const payload = message.toObject();
        emitToUser(io, to, 'message:new', payload);
        emitToUser(io, userId, 'message:new', payload);

        // Send Web Push notification to recipient's phone/browser
        sendPushToUser(to, {
          kind: 'message',
          title: socket.userProfile?.name || 'New message',
          body: trimmed,
          tag: `dm-${userId}`,
          peerId: userId,
          url: '/',
        }).catch(() => {});

        ack?.({ ok: true, message: payload });
      } catch (err) {
        console.error('socket message:send error:', err);
        ack?.({ ok: false, message: 'Failed to send message.' });
      }
    });

    socket.on('message:read', async ({ peerId } = {}) => {
      try {
        if (!isValidObjectId(peerId)) return;
        const allowed = await canUsersCommunicate(userId, peerId);
        if (!allowed) return;

        const unread = await Message.find({
          sender: peerId,
          receiver: userId,
          status: { $ne: 'read' },
        }).select('_id');

        if (unread.length === 0) return;

        const readAt = new Date();
        const ids = unread.map((m) => m._id);
        await Message.updateMany({ _id: { $in: ids } }, { $set: { status: 'read', readAt } });

        emitToUser(io, peerId, 'message:read', {
          by: userId,
          messageIds: ids.map((id) => id.toString()),
          readAt,
        });
      } catch (err) {
        console.error('socket message:read error:', err);
      }
    });

    socket.on('typing:start', async ({ to } = {}) => {
      if (!isValidObjectId(to)) return;
      if (!(await canUsersCommunicate(userId, to))) return;
      emitToUser(io, to, 'typing:start', { from: userId });
    });

    socket.on('typing:stop', async ({ to } = {}) => {
      if (!isValidObjectId(to)) return;
      if (!(await canUsersCommunicate(userId, to))) return;
      emitToUser(io, to, 'typing:stop', { from: userId });
    });

    // =========================================================================
    // GROUP MESSAGING EVENTS (strictly member-only on every event)
    // =========================================================================
    socket.on('group:message:send', async (data, ack) => {
      try {
        const { groupId, text } = data || {};
        if (!isValidObjectId(groupId)) {
          return ack?.({ ok: false, message: 'Invalid group ID.' });
        }

        const group = await Group.findById(groupId).select('name members').lean();
        if (!group) {
          return ack?.({ ok: false, message: 'Group not found.' });
        }

        const isMember = group.members.some((m) => m.toString() === userId);
        if (!isMember) {
          socket.emit('error:forbidden', {
            scope: 'group',
            groupId,
            message: 'Only members of this group can send messages.',
          });
          return ack?.({
            ok: false,
            code: 'GROUP_MEMBERS_ONLY',
            message: 'Only members of this group can send messages.',
          });
        }

        const trimmed = typeof text === 'string' ? text.trim() : '';
        if (!trimmed) {
          return ack?.({ ok: false, message: 'Message text cannot be empty.' });
        }

        const message = await Message.create({
          sender: userId,
          receiver: null,
          group: groupId,
          type: 'text',
          text: trimmed,
          status: 'sent',
        });

        await Group.updateOne({ _id: groupId }, { $set: { updatedAt: new Date() } });

        const populated = await Message.findById(message._id)
          .populate('sender', 'name username avatar')
          .lean();

        emitToUsers(io, group.members, 'group:message:new', populated);

        // Send Web Push notification to all other group members
        const otherMembers = group.members.filter((m) => m.toString() !== userId);
        sendPushToUsers(otherMembers, {
          kind: 'group',
          title: group.name || 'Group message',
          body: `${socket.userProfile?.name || 'Someone'}: ${trimmed}`,
          tag: `group-${groupId}`,
          groupId,
          url: '/',
        }).catch(() => {});

        ack?.({ ok: true, message: populated });
      } catch (err) {
        console.error('socket group:message:send error:', err);
        ack?.({ ok: false, message: 'Failed to send group message.' });
      }
    });

    socket.on('group:typing:start', async ({ groupId } = {}) => {
      if (!isValidObjectId(groupId)) return;
      const group = await Group.findById(groupId).select('members').lean();
      if (!group) return;
      if (!group.members.some((m) => m.toString() === userId)) return;
      const others = group.members.filter((m) => m.toString() !== userId);
      emitToUsers(io, others, 'group:typing:start', {
        groupId,
        from: userId,
        name: socket.userProfile?.name || 'Someone',
      });
    });

    socket.on('group:typing:stop', async ({ groupId } = {}) => {
      if (!isValidObjectId(groupId)) return;
      const group = await Group.findById(groupId).select('members').lean();
      if (!group) return;
      if (!group.members.some((m) => m.toString() === userId)) return;
      const others = group.members.filter((m) => m.toString() !== userId);
      emitToUsers(io, others, 'group:typing:stop', {
        groupId,
        from: userId,
      });
    });

    // =========================================================================
    // WEBRTC SIGNALING EVENTS (strictly follow-gated on every step)
    // =========================================================================
    socket.on('call:offer', async ({ to, offer, callType } = {}, ack) => {
      try {
        if (!isValidObjectId(to) || !offer) {
          return ack?.({ ok: false, message: 'Invalid call request.' });
        }

        const allowed = await canUsersCommunicate(userId, to);
        if (!allowed) {
          socket.emit('call:error', { peerId: to, message: GATE_ERROR_MESSAGE });
          return ack?.({ ok: false, code: 'FOLLOW_REQUIRED', message: GATE_ERROR_MESSAGE });
        }

        const normalizedType = callType === 'video' ? 'video' : 'audio';
        const key = getCallKey(userId, to);

        // Reject if target is already in a call with someone else
        const targetBusy = Array.from(activeCalls.values()).some(
          (c) => (c.callerId === to || c.calleeId === to) && !(c.callerId === userId || c.calleeId === userId)
        );
        if (targetBusy) {
          return ack?.({ ok: false, code: 'BUSY', message: 'User is on another call.' });
        }

        const recipientOnline = isUserOnline(to);
        activeCalls.set(key, { callerId: userId, calleeId: to, callType: normalizedType });

        // Always send high-priority phone push notification (works even when offline/screen locked)
        const pushResult = await sendPushToUser(to, {
          kind: 'call',
          callType: normalizedType,
          title: `Incoming ${normalizedType === 'video' ? 'Video' : 'Voice'} Call`,
          body: `${socket.userProfile?.name || 'Someone'} is calling you...`,
          tag: `call-${userId}`,
          peerId: userId,
          url: '/',
        }).catch(() => ({ sent: 0 }));

        if (recipientOnline) {
          emitToUser(io, to, 'call:incoming', {
            from: userId,
            caller: socket.userProfile,
            offer,
            callType: normalizedType,
          });
          return ack?.({ ok: true });
        }

        // If recipient is offline, queue the offer for 60s so tapping the push notification opens Accept/Decline
        if (pushResult?.sent > 0) {
          clearPendingCall(to);
          const timer = setTimeout(() => {
            pendingOfflineCalls.delete(to);
            activeCalls.delete(key);
            emitToUser(io, userId, 'call:ended', {
              by: to,
              peerId: to,
              reason: 'no_answer',
              message: 'No answer.',
            });
          }, PENDING_CALL_TTL_MS);

          pendingOfflineCalls.set(to, {
            from: userId,
            caller: socket.userProfile,
            offer,
            callType: normalizedType,
            createdAt: Date.now(),
            timer,
          });

          return ack?.({ ok: true, ringingOffline: true });
        }

        // Truly unreachable: offline AND no registered push device
        activeCalls.delete(key);
        return ack?.({
          ok: false,
          code: 'OFFLINE',
          message: 'User is offline and has not enabled notifications yet.',
        });
      } catch (err) {
        console.error('socket call:offer error:', err);
        ack?.({ ok: false, message: 'Could not start call.' });
      }
    });

    socket.on('call:answer', async ({ to, answer } = {}, ack) => {
      try {
        if (!isValidObjectId(to) || !answer) {
          return ack?.({ ok: false, message: 'Invalid answer payload.' });
        }

        const allowed = await canUsersCommunicate(userId, to);
        if (!allowed) {
          terminateActiveCallBetween(io, userId, to, 'unfollowed');
          return ack?.({ ok: false, code: 'FOLLOW_REQUIRED', message: GATE_ERROR_MESSAGE });
        }

        emitToUser(io, to, 'call:answered', {
          from: userId,
          answer,
        });

        ack?.({ ok: true });
      } catch (err) {
        console.error('socket call:answer error:', err);
        ack?.({ ok: false, message: 'Failed to answer call.' });
      }
    });

    socket.on('call:ice-candidate', async ({ to, candidate } = {}) => {
      try {
        if (!isValidObjectId(to) || !candidate) return;
        const allowed = await canUsersCommunicate(userId, to);
        if (!allowed) {
          terminateActiveCallBetween(io, userId, to, 'unfollowed');
          return;
        }
        emitToUser(io, to, 'call:ice-candidate', {
          from: userId,
          candidate,
        });
      } catch (err) {
        console.error('socket call:ice-candidate error:', err);
      }
    });

    socket.on('call:decline', ({ to, reason = 'declined' } = {}) => {
      if (!isValidObjectId(to)) return;
      activeCalls.delete(getCallKey(userId, to));
      clearPendingCall(userId);
      emitToUser(io, to, 'call:declined', {
        from: userId,
        reason,
      });
    });

    socket.on('call:end', ({ to, reason = 'ended' } = {}) => {
      if (!isValidObjectId(to)) return;
      activeCalls.delete(getCallKey(userId, to));
      clearPendingCall(to);
      emitToUser(io, to, 'call:ended', {
        by: userId,
        peerId: to,
        reason,
        message: 'Call ended.',
      });
    });

    // =========================================================================
    // DISCONNECT CLEANUP
    // =========================================================================
    socket.on('disconnect', async () => {
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          const lastSeen = new Date();
          User.updateOne({ _id: userId }, { $set: { lastSeen } }).catch(() => {});
          socket.broadcast.emit('presence:update', {
            userId,
            online: false,
            lastSeen,
          });

          // End any active calls involving this completely disconnected user
          for (const [key, call] of activeCalls.entries()) {
            if (call.callerId === userId || call.calleeId === userId) {
              activeCalls.delete(key);
              const peerId = call.callerId === userId ? call.calleeId : call.callerId;
              emitToUser(io, peerId, 'call:ended', {
                by: userId,
                peerId,
                reason: 'disconnected',
                message: 'User disconnected.',
              });
            }
          }
        }
      }
    });
  });
};
