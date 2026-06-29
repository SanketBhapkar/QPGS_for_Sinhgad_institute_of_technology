/**
 * Static analysis tests for service-worker.js
 * Tests: cache names, precache list, asset patterns, fetch handler patterns
 * These verify the service worker configuration without executing it
 */

const fs = require('fs');
const path = require('path');

const swPath = path.resolve(__dirname, '..', '..', 'public', 'service-worker.js');
const swContent = fs.readFileSync(swPath, 'utf-8');

describe('service-worker.js static analysis', () => {
  describe('Cache versioning', () => {
    test('uses v2 cache names (forces cache refresh)', () => {
      expect(swContent).toContain('qpgs-v2');
      expect(swContent).toContain('qpgs-static-v2');
      expect(swContent).toContain('qpgs-runtime-v2');
    });

    test('does NOT use old v1 cache names', () => {
      expect(swContent).not.toMatch(/['"]qpgs-v1['"]/);
      expect(swContent).not.toMatch(/['"]qpgs-runtime-v1['"]/);
    });

    test('has separate cache for static assets', () => {
      expect(swContent).toContain('STATIC_CACHE');
    });
  });

  describe('Precache list', () => {
    test('precaches app shell (index.html)', () => {
      expect(swContent).toContain("'/index.html'");
    });

    test('precaches manifest.json', () => {
      expect(swContent).toContain("'/manifest.json'");
    });

    test('precaches favicon', () => {
      expect(swContent).toContain("'/favicon.ico'");
    });

    test('precaches logo192.png', () => {
      expect(swContent).toContain("'/logo192.png'");
    });

    test('precaches logo512.png', () => {
      expect(swContent).toContain("'/logo512.png'");
    });

    test('precaches Mobile_LOGO.png', () => {
      expect(swContent).toContain("'/Mobile_LOGO.png'");
    });
  });

  describe('Asset pattern matching', () => {
    test('defines static pattern for JS/CSS', () => {
      expect(swContent).toMatch(/static.*js\|css/);
    });

    test('defines fonts pattern', () => {
      expect(swContent).toMatch(/fonts.*woff2\?/);
    });

    test('defines images pattern', () => {
      expect(swContent).toMatch(/images.*png\|jpg/);
    });

    test('defines API pattern for Firestore', () => {
      expect(swContent).toMatch(/api.*firestore.*googleapis/);
    });

    test('defines CDN pattern', () => {
      expect(swContent).toMatch(/cdn.*cloudinary/);
    });

    test('has getCacheTarget function that uses asset patterns', () => {
      expect(swContent).toContain('getCacheTarget');
      expect(swContent).toContain('ASSET_PATTERNS.static.test');
      expect(swContent).toContain('ASSET_PATTERNS.fonts.test');
      expect(swContent).toContain('ASSET_PATTERNS.images.test');
    });
  });

  describe('Fetch handler', () => {
    test('skips non-GET requests', () => {
      expect(swContent).toMatch(/request\.method !== ['"]GET['"]/);
    });

    test('skips chrome-extension protocol', () => {
      expect(swContent).toContain('chrome-extension:');
    });

    test('uses cache-first strategy', () => {
      expect(swContent).toContain('caches.match(request)');
    });

    test('has SPA fallback for navigation requests', () => {
      expect(swContent).toContain("request.mode === 'navigate'");
      expect(swContent).toContain("caches.match('/index.html')");
    });

    test('returns 503 for uncached offline resources', () => {
      expect(swContent).toContain('status: 503');
    });

    test('returns correct MIME type for offline JS/CSS', () => {
      expect(swContent).toContain('application/javascript');
      expect(swContent).toContain('text/css');
    });

    test('caches successful responses in correct cache based on asset type', () => {
      expect(swContent).toMatch(/getCacheTarget/);
    });

    test('background update function accepts cache name parameter', () => {
      expect(swContent).toMatch(/updateCacheInBackground.*cacheName/);
    });
  });

  describe('Lifecycle events', () => {
    test('calls skipWaiting on install', () => {
      expect(swContent).toContain('self.skipWaiting()');
    });

    test('calls clients.claim on activate', () => {
      expect(swContent).toContain('self.clients.claim()');
    });

    test('cleans up old caches on activate', () => {
      expect(swContent).toContain('validCaches.has');
    });

    test('handles SKIP_WAITING message', () => {
      expect(swContent).toContain('SKIP_WAITING');
    });
  });

  describe('Firestore/Firebase API handling', () => {
    test('caches Firestore API responses in runtime cache', () => {
      expect(swContent).toContain('isApiCall');
    });

    test('does NOT background-update API calls', () => {
      expect(swContent).toContain('!isApiCall(url)');
    });
  });
});
