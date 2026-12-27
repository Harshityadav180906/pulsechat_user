/* PulseChat Service Worker — Phone & Desktop Push Notifications */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_err) {
    data = {
      title: 'PulseChat',
      body: event.data ? event.data.text() : 'New notification',
      kind: 'message',
    };
  }

  const isCall = data.kind === 'call';
  const title = data.title || (isCall ? 'Incoming Call' : 'PulseChat');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const hasFocusedClient = clients.some((c) => c.focused || c.visibilityState === 'visible');

      // Avoid showing duplicate OS popup if the user is actively looking at PulseChat
      // (in-app modal + bell ringtone handle it while focused)
      if (hasFocusedClient && data.tag !== 'pulsechat-test') {
        return undefined;
      }

      const options = {
        body: data.body || '',
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: data.tag || (isCall ? 'pulsechat-call' : 'pulsechat-msg'),
        renotify: true,
        requireInteraction: isCall,
        vibrate: isCall ? [800, 300, 800, 300, 800, 300, 800] : [300, 120, 300],
        silent: false, // Allows the phone's notification bell sound even while offline/locked
        data: {
          url: data.url || '/',
          kind: data.kind || 'message',
          peerId: data.peerId || null,
          groupId: data.groupId || null,
        },
        actions: isCall
          ? [
              { action: 'open', title: 'Answer' },
              { action: 'dismiss', title: 'Dismiss' },
            ]
          : [{ action: 'open', title: 'Open chat' }],
      };

      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'NOTIFICATION_CLICK',
            data: event.notification.data || {},
          });
          return undefined;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
