import express from 'express';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import {
  isPushConfigured,
  getVapidPublicKey,
  sendPushToUser,
} from '../utils/push.js';

const router = express.Router();

// GET /api/notifications/vapid-public-key
router.get('/vapid-public-key', (_req, res) => {
  return res.json({
    enabled: isPushConfigured(),
    publicKey: getVapidPublicKey(),
  });
});

// POST /api/notifications/subscribe
router.post('/subscribe', requireAuth, async (req, res) => {
  try {
    const { subscription } = req.body;
    if (
      !subscription?.endpoint ||
      !subscription?.keys?.p256dh ||
      !subscription?.keys?.auth
    ) {
      return res.status(400).json({ message: 'Valid push subscription object is required.' });
    }

    // Replace existing entry for this endpoint so devices stay deduplicated
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { pushSubscriptions: { endpoint: subscription.endpoint } } }
    );

    await User.updateOne(
      { _id: req.user._id },
      {
        $push: {
          pushSubscriptions: {
            $each: [
              {
                endpoint: subscription.endpoint,
                keys: {
                  p256dh: subscription.keys.p256dh,
                  auth: subscription.keys.auth,
                },
                createdAt: new Date(),
              },
            ],
            $slice: -10, // Keep up to 10 devices per user
          },
        },
      }
    );

    return res.json({ message: 'Push notifications enabled for this device.' });
  } catch (error) {
    console.error('Push subscribe error:', error);
    return res.status(500).json({ message: 'Failed to save push subscription.' });
  }
});

// DELETE /api/notifications/unsubscribe
router.delete('/unsubscribe', requireAuth, async (req, res) => {
  try {
    const endpoint = req.body?.endpoint;
    if (endpoint) {
      await User.updateOne(
        { _id: req.user._id },
        { $pull: { pushSubscriptions: { endpoint } } }
      );
    } else {
      await User.updateOne({ _id: req.user._id }, { $set: { pushSubscriptions: [] } });
    }
    return res.json({ message: 'Push notifications disabled.' });
  } catch (error) {
    console.error('Push unsubscribe error:', error);
    return res.status(500).json({ message: 'Failed to remove push subscription.' });
  }
});

// POST /api/notifications/test
router.post('/test', requireAuth, async (req, res) => {
  try {
    if (!isPushConfigured()) {
      return res.status(503).json({
        message: 'Server VAPID keys are not configured yet.',
      });
    }

    const result = await sendPushToUser(req.user._id, {
      kind: 'message',
      title: 'PulseChat Test Notification',
      body: 'Phone notifications and bell sound are working!',
      tag: 'pulsechat-test',
      url: '/',
    });

    if (result.sent === 0) {
      return res.status(400).json({
        message: 'No active device subscription found. Enable notifications first.',
      });
    }

    return res.json({ message: `Test notification sent to ${result.sent} device(s).` });
  } catch (error) {
    console.error('Push test error:', error);
    return res.status(500).json({ message: 'Failed to send test notification.' });
  }
});

export default router;
