const DEBUG = false;

// 📱 QPGS Service Worker - Cache-First Strategy for PWA Offline Support
// This SW caches assets and API responses for offline access

const CACHE_NAME = 'qpgs-v2';
const RUNTIME_CACHE = 'qpgs-runtime-v2';
const STATIC_CACHE = 'qpgs-static-v2';

// Assets to precache on install (App Shell)
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/logo192.png',
  '/logo512.png',
  '/Mobile_LOGO.png',
];

// Regex patterns for different asset types
const ASSET_PATTERNS = {
  static: /\.(js|css)$/i,
  images: /\.(png|jpg|jpeg|gif|webp|ico)$/i,
  fonts: /\.(woff2?|ttf|eot|otf)$/i,
  api: /firestore\.googleapis\.com|firebaseio\.com/,
  cdn: /cloudinary\.com|images\.unsplash\.com|cdn\./i,
};

// ✅ INSTALL: Precache app shell
self.addEventListener('install', (event) => {
  if (DEBUG) console.log('📦 Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      if (DEBUG) console.log('📌 Precaching app shell:', PRECACHE_URLS.length, 'assets');
      return cache.addAll(PRECACHE_URLS);
    })
  );
  // Skip waiting - activate immediately
  self.skipWaiting();
});

// ✅ ACTIVATE: Clean up old cache versions
self.addEventListener('activate', (event) => {
  if (DEBUG) console.log('🧹 Service Worker activating...');
  const validCaches = new Set([CACHE_NAME, RUNTIME_CACHE, STATIC_CACHE]);
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          // Delete old versions
          if (!validCaches.has(cacheName)) {
            if (DEBUG) console.log('🗑️ Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// ✅ FETCH: Cache-first strategy with asset-pattern-aware caching
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome extensions and dev server
  if (url.protocol === 'chrome-extension:' || url.protocol === 'ws:' || url.protocol === 'wss:') {
    return;
  }

  // Determine cache target based on asset type
  const cacheTarget = getCacheTarget(url);

  // Cache-first strategy (return cached version, update in background)
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        // Return cached response immediately
        // Update cache in background for non-API calls
        if (cacheTarget !== 'skip' && !isApiCall(url)) {
          updateCacheInBackground(request, cacheTarget);
        }
        return cachedResponse;
      }

      // Not in cache, fetch from network
      return fetch(request)
        .then((response) => {
          // Cache successful responses
          if (!response || response.status !== 200 || response.type === 'error') {
            return response;
          }

          // Cache based on asset type
          if (cacheTarget !== 'skip') {
            const responseToCache = response.clone();
            caches.open(cacheTarget).then((cache) => {
              cache.put(request, responseToCache);
            });
          }

          return response;
        })
        .catch(() => {
          // Network error: return cached version or fallback
          if (DEBUG) console.warn('❌ Fetch failed for:', request.url);

          // Try to return cached version if available
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }

            // Return offline page for navigation requests
            if (request.mode === 'navigate') {
              return caches.match('/index.html');
            }

            // Return offline response with appropriate content type
            const isAsset = url.pathname.match(/\.js$|\.css$/);
            return new Response(
              isAsset ? '' : 'Offline - resource not cached',
              {
                status: 503,
                statusText: 'Service Unavailable',
                headers: new Headers({
                  'Content-Type': isAsset ? (url.pathname.endsWith('.js') ? 'application/javascript' : 'text/css') : 'text/plain',
                }),
              }
            );
          });
        });
    })
  );
});

// ✅ UTILITY: Determine which cache to use based on asset type
function getCacheTarget(url) {
  const path = url.pathname;

  // Static assets (JS/CSS bundles) → static cache
  if (ASSET_PATTERNS.static.test(path)) {
    return STATIC_CACHE;
  }

  // Fonts → static cache
  if (ASSET_PATTERNS.fonts.test(path)) {
    return STATIC_CACHE;
  }

  // Images (local + CDN) → runtime cache
  if (ASSET_PATTERNS.images.test(path) || ASSET_PATTERNS.cdn.test(url.toString())) {
    return RUNTIME_CACHE;
  }

  // API calls → runtime cache
  if (isApiCall(url)) {
    return RUNTIME_CACHE;
  }

  // Everything else → runtime cache
  return RUNTIME_CACHE;
}

// ✅ UTILITY: Check if URL is an API call
function isApiCall(url) {
  return ASSET_PATTERNS.api.test(url.toString());
}

// ✅ UTILITY: Update cache in background
function updateCacheInBackground(request, cacheName) {
  const targetCache = cacheName || RUNTIME_CACHE;
  return fetch(request)
    .then((response) => {
      if (!response || response.status !== 200) {
        return;
      }

      const responseToCache = response.clone();
      caches.open(targetCache).then((cache) => {
        cache.put(request, responseToCache);
      });
    })
    .catch(() => {
      // Background update failed, that's okay - we served from cache
    });
}

// 📱 PUSH NOTIFICATIONS: Listen for messages from app
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

if (DEBUG) console.log('✅ QPGS Service Worker loaded v2 (Cache-First Strategy with asset-aware caching)');
