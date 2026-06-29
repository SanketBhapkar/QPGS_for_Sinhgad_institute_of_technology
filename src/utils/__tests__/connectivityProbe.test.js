/**
 * Tests for connectivityProbe.js - Reliable connectivity detection
 * Tests: probe result, caching, cache invalidation, offline fallback
 */

import { probeConnectivity, invalidateConnectivityCache } from '../connectivityProbe';

// Save original
const originalOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');

beforeEach(() => {
  invalidateConnectivityCache();
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
  invalidateConnectivityCache();
});

describe('connectivityProbe.js', () => {
  test('exports probeConnectivity and invalidateConnectivityCache', () => {
    expect(typeof probeConnectivity).toBe('function');
    expect(typeof invalidateConnectivityCache).toBe('function');
  });

  test('returns false immediately when navigator.onLine is false', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    const result = await probeConnectivity();
    expect(result).toBe(false);

    // fetch should NOT have been called since navigator says offline
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('returns true when navigator online and fetch succeeds', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    global.fetch.mockResolvedValue(new Response('', { status: 200 }));

    const result = await probeConnectivity();
    expect(result).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith('/favicon.ico', expect.objectContaining({
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
    }));
  });

  test('returns false when navigator online but fetch fails (DNS failure)', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    global.fetch.mockRejectedValue(new Error('Failed to fetch'));

    const result = await probeConnectivity();
    expect(result).toBe(false);
  });

  test('returns false when navigator online but fetch times out', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    // Simulate AbortError (timeout)
    global.fetch.mockRejectedValue(new DOMException('The operation was aborted.', 'AbortError'));

    const result = await probeConnectivity();
    expect(result).toBe(false);
  });

  test('caches result for 30 seconds', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    global.fetch.mockResolvedValue(new Response('', { status: 200 }));

    // First call - should fetch
    await probeConnectivity();
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // Second call - should use cache
    await probeConnectivity();
    expect(global.fetch).toHaveBeenCalledTimes(1); // Still 1
  });

  test('invalidateConnectivityCache forces fresh probe', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    global.fetch.mockResolvedValue(new Response('', { status: 200 }));

    // First call
    await probeConnectivity();
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // Invalidate cache
    invalidateConnectivityCache();

    // Second call - should fetch again
    await probeConnectivity();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('handles fetch abort gracefully (timeout)', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';
    global.fetch.mockRejectedValue(abortError);

    const result = await probeConnectivity();
    expect(result).toBe(false);
  });
});
