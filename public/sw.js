const CACHE_NAME = 'nexustech-v2026.08.27-r9';
const MANIFEST_KEY = 'custom-manifest-data';

// Assets estáticos de inicialização mínima
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/favicon.ico',
  '/branding/nexustech-logo.png'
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
          // Remove estritamente caches de assets de versões antigas do app
          if (cacheName !== CACHE_NAME && (cacheName.startsWith('nexustech-') || cacheName.startsWith('mm-er-'))) {
            console.log('[SW] Removendo cache obsoleto de versão anterior:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Suporte para mensagem explícita de SKIP_WAITING enviada pelo cliente
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Skip cross-origin or non-GET requests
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

  // Bypass API, Firestore, Auth, e serviços em nuvem (NUNCA cachear /api/*)
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.pathname.startsWith('/api')
  ) {
    return;
  }

  // Interceptações de mesma origem
  if (url.origin === self.location.origin) {
    const isHtmlNavigation = event.request.mode === 'navigate' ||
      url.pathname === '/' ||
      url.pathname === '/index.html';

    const isVersionedAsset = url.pathname.startsWith('/assets/') &&
      /\-[A-Za-z0-9_-]{8,}\.(js|css|png|jpg|mjs)$/i.test(url.pathname);

    const isImageReq = event.request.destination === 'image' || 
      /\.(jpg|jpeg|png|gif|svg|webp|ico)(\?.*)?$/i.test(url.pathname);

    // 1. ESTRATÉGIA NETWORK-FIRST PARA HTML/NAVEGAÇÃO:
    // Garante que o index.html NUNCA fique preso indefinidamente no cache do dispositivo móvel.
    if (isHtmlNavigation) {
      event.respondWith(
        fetch(event.request, { cache: 'no-cache' }).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, copy);
            });
          }
          return networkResponse;
        }).catch(() => {
          // Fallback offline para a cópia salva
          return caches.match(event.request).then((cached) => {
            return cached || caches.match('/index.html') || caches.match('/');
          });
        })
      );
      return;
    }

    // 2. ESTRATÉGIA CACHE-FIRST COM NETWORK FALLBACK PARA ASSETS VERSIONADOS COM HASH
    if (isVersionedAsset) {
      event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, copy);
              });
            }
            return networkResponse;
          });
        })
      );
      return;
    }

    // 3. ESTRATÉGIA STALE-WHILE-REVALIDATE PARA DEMAIS RECURSOS LOCAIS
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          let validCachedResponse = cachedResponse;

          if (validCachedResponse && isImageReq) {
            const cachedType = validCachedResponse.headers.get('content-type') || '';
            if (!cachedType.startsWith('image/')) {
              cache.delete(event.request);
              validCachedResponse = null;
            }
          }

          const fetchPromise = fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const contentType = networkResponse.headers.get('content-type') || '';
              if (isImageReq) {
                if (contentType.startsWith('image/')) {
                  cache.put(event.request, networkResponse.clone());
                }
              } else {
                cache.put(event.request, networkResponse.clone());
              }
            }
            return networkResponse;
          }).catch(() => {
            // Offline fallback
          });
          
          return validCachedResponse || fetchPromise;
        });
      })
    );
    return;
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
    icon: '/branding/icons/icon-192x192.png',
    badge: '/branding/icons/icon-96x96.png',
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

