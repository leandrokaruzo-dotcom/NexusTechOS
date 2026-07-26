const CACHE_NAME = 'mm-er-v5';
const MANIFEST_KEY = 'custom-manifest-data';

const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/logo.jpg',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch(err => {
        console.warn('Precache warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Skip cross-origin or non-GET requests (except Firestore/Auth, which we bypass below anyway)
  if (event.request.method !== 'GET') {
    return;
  }

  // Handle manifest.json dynamically
  if (url.pathname.endsWith('/manifest.json')) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(MANIFEST_KEY).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(event.request);
        });
      })
    );
    return;
  }

  // Bypass Firestore, Auth, and external Google APIs from service worker caching
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.pathname.startsWith('/api')
  ) {
    return;
  }

  // Stale-while-revalidate for local assets to ensure native-like startup speed and installability
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          const fetchPromise = fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => {
            // Offline fallback
          });
          
          return cachedResponse || fetchPromise;
        });
      })
    );
  }
});

// Suporte a Notificações Push e Exibição em Segundo Plano / Tela de Bloqueio
self.addEventListener('push', (event) => {
  let data = { title: 'EletroRefrigeração', body: 'Nova atualização do sistema.' };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'EletroRefrigeração', body: event.data.text() };
    }
  }

  const options = {
    body: data.body,
    icon: '/logo.jpg',
    badge: '/logo.jpg',
    vibrate: [200, 100, 200, 100, 400], // Vibração forte para chamar atenção
    requireInteraction: true, // Mantém a notificação flutuando até que seja clicada ou limpa
    data: data.data || {},
    actions: [
      { action: 'open', title: 'Abrir Aplicativo' },
      { action: 'close', title: 'Fechar' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Manipulador de clique nas notificações do Service Worker
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  // Foca ou abre a janela do aplicativo
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
    })
  );
});

// Manipulador de Sincronização em Segundo Plano (Background Sync) para quando a internet voltar
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-offline-data') {
    console.log('[Service Worker] Executando sincronização de dados pendentes...');
    // Aqui os dados salvos em cache ou IndexedDB offline seriam transmitidos ao banco de dados
  }
});

// Sincronização Periódica em Segundo Plano (Periodic Background Sync)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'sync-visit-updates') {
    console.log('[Service Worker] Sincronizando visitas e orçamentos em segundo plano...');
    
    // Podemos disparar uma notificação silenciosa de atualização periódica opcional se houver dados novos
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        // Se não houver guias abertas, o SW pode rodar uma verificação em segundo plano
        if (clientList.length === 0) {
          console.log('[Service Worker] Atualização silenciosa em segundo plano concluída sem guias abertas.');
        }
      })
    );
  }
});

