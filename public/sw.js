const CACHE_NAME = 'app-cache-v8-icons-bundeswiega'; // Version hochgezählt für sofortiges Update + neue /icons/Bundeswiega_*.png Icons

// 1. Sofort installieren ohne Warten
self.addEventListener('install', () => {
  self.skipWaiting();
});

// 2. Sofort aktivieren & ALLE alten Caches radikal löschen
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => caches.delete(key)) // Löscht ausnahmslos alle alten Caches
      );
    }).then(() => self.clients.claim())
  );
});

// Message Listener für manuelles/automatisches SKIP_WAITING
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// 3. Network Fetch Handling
self.addEventListener('fetch', (event) => {
  const url = event.request.url;

  // CRITICAL: Supabase API/Auth/Realtime Traffic komplett ignorieren (echter Netzwerk-Pass-Through)
  // Niemals event.respondWith() ausführen!
  if (url.includes('supabase.co') || url.includes('supabase')) {
    return;
  }

  // Backend APIs (/api/) & Nicht-GET-Requests direkt an das native Netzwerk übergeben
  if (event.request.method !== 'GET' || url.includes('/api/')) {
    return;
  }

  // Statische Assets: Network First mit Cache Fallback
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

// 4. Web Push Event Handling
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    try {
      data = { title: '1. Bundeswiega', body: event.data.text() };
    } catch {
      data = { title: '1. Bundeswiega', body: 'Neue Benachrichtigung' };
    }
  }

  const title = data.title || '1. Bundeswiega';
  const options = {
    body: data.body || '',
    icon: data.icon || '/icons/Bundeswiega_192x192.png',
    badge: data.badge || '/icons/Bundeswiega_192x192.png',
    tag: data.tag || undefined,
    data: {
      url: data.url || '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// 5. Notification Click Handling (öffnet / fokussiert passende App-Ansicht)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = (event.notification.data && event.notification.data.url) || '/';
  let targetUrl = self.location.origin + '/';
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.href;
    }
  } catch {
    targetUrl = self.location.origin + '/';
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if ('navigate' in client && client.url !== targetUrl) {
            return client.navigate(targetUrl).then((navigated) => {
              return (navigated || client).focus();
            }).catch(() => client.focus());
          }
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
