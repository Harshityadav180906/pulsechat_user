import { notificationsAPI } from '../api/client';

const PREF_KEY = 'pulsechat_notif_enabled';

export const getNotificationPref = () => {
  try {
    const val = localStorage.getItem(PREF_KEY);
    if (val === '0') return false;
    if (val === '1') return true;
  } catch (_err) {
    // ignore storage errors
  }
  return getNotificationPermission() === 'granted';
};

export const setNotificationPref = (enabled) => {
  try {
    localStorage.setItem(PREF_KEY, enabled ? '1' : '0');
  } catch (_err) {
    // ignore
  }
};

export const areNotificationsActive = () =>
  isNotificationSupported() && Notification.permission === 'granted' && getNotificationPref();

const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const isNotificationSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window;

export const isPushSupported = () =>
  isNotificationSupported() && 'serviceWorker' in navigator && 'PushManager' in window;

export const getNotificationPermission = () =>
  isNotificationSupported() ? Notification.permission : 'unsupported';

export const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    return reg;
  } catch (err) {
    console.warn('Service worker registration failed:', err);
    return null;
  }
};

export const getExistingSubscription = async () => {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  } catch (_err) {
    return null;
  }
};

/**
 * Requests notification permission, subscribes to Web Push if VAPID is enabled on backend,
 * and saves the subscription to MongoDB for phone/desktop push delivery.
 */
export const enablePushNotifications = async () => {
  if (!isNotificationSupported()) {
    throw new Error('This browser does not support notifications.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked in your browser/phone settings.'
        : 'Notification permission was dismissed.'
    );
  }

  const reg = await registerServiceWorker();
  setNotificationPref(true);

  if (!reg || !isPushSupported()) {
    return { mode: 'local', message: 'Notifications & bell enabled!' };
  }

  const { data } = await notificationsAPI.vapidPublicKey();
  if (!data?.enabled || !data?.publicKey) {
    return {
      mode: 'local',
      message: 'Notifications & bell enabled!',
    };
  }

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.publicKey),
    });
  }

  await notificationsAPI.subscribe(subscription.toJSON());
  return { mode: 'push', message: 'Phone & desktop push notifications enabled!' };
};

export const disablePushNotifications = async () => {
  setNotificationPref(false);
  const sub = await getExistingSubscription();
  const endpoint = sub?.endpoint;
  if (sub) {
    await sub.unsubscribe().catch(() => {});
  }
  await notificationsAPI.unsubscribe(endpoint).catch(() => {});
  return true;
};

/**
 * Silently ensures the browser's push subscription stays registered and synced with MongoDB
 * whenever the user reopens PulseChat with notifications enabled.
 */
export const syncPushSubscriptionIfGranted = async () => {
  try {
    if (!areNotificationsActive()) {
      return { synced: false, mode: 'disabled' };
    }
    const reg = await registerServiceWorker();
    if (!reg || !isPushSupported()) {
      return { synced: false, mode: 'local' };
    }

    const { data } = await notificationsAPI.vapidPublicKey();
    if (!data?.enabled || !data?.publicKey) {
      return { synced: false, mode: 'no-vapid' };
    }

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.publicKey),
      });
    }

    await notificationsAPI.subscribe(subscription.toJSON());
    return { synced: true, mode: 'push' };
  } catch (err) {
    console.warn('Silent push sync skipped:', err.message);
    return { synced: false, mode: 'error' };
  }
};

/**
 * Fallback local OS notification when the tab is hidden and Web Push isn't subscribed yet.
 */
export const showLocalNotification = (title, body, isCall = false, force = false) => {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;
  if (!force && !getNotificationPref()) return;
  try {
    const n = new Notification(title, {
      body,
      icon: '/icon.svg',
      tag: isCall ? 'pulsechat-call' : 'pulsechat-msg',
      renotify: true,
      requireInteraction: isCall,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (_err) {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
  }
};
