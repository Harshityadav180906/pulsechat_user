import { setVapidDetails, sendNotification } from 'web-push';
import User from '../models/User.js';

let configured = false;

const initWebPush = () => {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@pulsechat.app').trim();

  if (publicKey && privateKey) {
    try {
      setVapidDetails(subject, publicKey, privateKey);
      configured = true;
      console.log('Web Push notifications enabled (VAPID configured).');
    } catch (err) {
      console.warn('Invalid VAPID keys — Web Push disabled:', err.message);
      configured = false;
    }
  } else {
    console.warn(
      'Web Push VAPID keys not set (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY). Phone push notifications are disabled until configured.'
    );
  }
};

initWebPush();

export const isPushConfigured = () => configured;
export const getVapidPublicKey = () => (configured ? process.env.VAPID_PUBLIC_KEY.trim() : '');

/**
 * Sends a Web Push notification payload to every registered device of a user.
 * Automatically prunes expired (404/410) subscriptions.
 */
export const sendPushToUser = async (userId, payload) => {
  if (!configured || !userId) return { sent: 0, failed: 0 };

  try {
    const user = await User.findById(userId).select('pushSubscriptions').lean();
    const subs = user?.pushSubscriptions || [];
    if (subs.length === 0) return { sent: 0, failed: 0 };

    const body = JSON.stringify(payload);
    const expiredEndpoints = [];
    let sent = 0;
    let failed = 0;

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.keys.p256dh,
                auth: sub.keys.auth,
              },
            },
            body,
            {
              TTL: payload.kind === 'call' ? 60 : 86400,
              urgency: 'high', // High urgency wakes Android/iOS promptly even when offline/sleeping
            }
          );
          sent += 1;
        } catch (err) {
          failed += 1;
          if (err.statusCode === 404 || err.statusCode === 410) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (expiredEndpoints.length > 0) {
      await User.updateOne(
        { _id: userId },
        { $pull: { pushSubscriptions: { endpoint: { $in: expiredEndpoints } } } }
      );
    }

    return { sent, failed };
  } catch (err) {
    console.warn('sendPushToUser error:', err.message);
    return { sent: 0, failed: 1 };
  }
};

export const sendPushToUsers = async (userIds, payload) => {
  if (!configured || !Array.isArray(userIds) || userIds.length === 0) return;
  const uniqueIds = Array.from(new Set(userIds.map((id) => (id?._id || id)?.toString()).filter(Boolean)));
  await Promise.all(uniqueIds.map((id) => sendPushToUser(id, payload)));
};
