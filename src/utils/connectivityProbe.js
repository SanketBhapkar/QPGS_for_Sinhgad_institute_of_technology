/**
 * Connectivity Probe Utility
 * Provides reliable network connectivity detection beyond navigator.onLine
 * navigator.onLine is unreliable (returns true on captive portals, VPN, DNS failures)
 * This probes a real endpoint to verify actual internet connectivity.
 */

let probeCache = null;
let probeCacheTime = 0;
const PROBE_CACHE_DURATION = 30000; // 30 seconds

/**
 * Probe actual connectivity by fetching a small resource
 * Caches result for 30 seconds to avoid excessive requests
 * @returns {Promise<boolean>} true if online and reachable
 */
export async function probeConnectivity() {
  const now = Date.now();

  // Use cached result if recent
  if (probeCache !== null && (now - probeCacheTime) < PROBE_CACHE_DURATION) {
    return probeCache;
  }

  // If navigator says offline, trust it (it's reliable for offline detection)
  if (!navigator.onLine) {
    probeCache = false;
    probeCacheTime = now;
    return false;
  }

  // navigator says online - verify with a real request
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    await fetch('/favicon.ico', {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });

    clearTimeout(timeout);
    probeCache = true;
    probeCacheTime = now;
    return true;
  } catch {
    probeCache = false;
    probeCacheTime = now;
    return false;
  }
}

/**
 * Invalidate the connectivity probe cache
 * Call this when you want to force a fresh check
 */
export function invalidateConnectivityCache() {
  probeCache = null;
  probeCacheTime = 0;
}
