/**
 * Tests for offlineQueue.js - IndexedDB offline operation queue
 * Tests: exports, structure validation
 * Note: Full IndexedDB integration tests require browser environment (Puppeteer/Playwright)
 */

describe('offlineQueue.js', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('exports all required functions', () => {
    const offlineQueue = require('../../utils/offlineQueue');
    expect(typeof offlineQueue.initOfflineQueue).toBe('function');
    expect(typeof offlineQueue.queueOperation).toBe('function');
    expect(typeof offlineQueue.getPendingOperations).toBe('function');
    expect(typeof offlineQueue.getOperation).toBe('function');
    expect(typeof offlineQueue.updateOperation).toBe('function');
    expect(typeof offlineQueue.removeOperation).toBe('function');
    expect(typeof offlineQueue.clearQueue).toBe('function');
    expect(typeof offlineQueue.getPendingCount).toBe('function');
  });

  test('queueOperation returns a promise', () => {
    const { queueOperation } = require('../../utils/offlineQueue');
    // Will reject due to no IndexedDB, but should return a promise
    const result = queueOperation('TEST', { data: 1 });
    expect(result).toBeInstanceOf(Promise);
    result.catch(() => {}); // suppress unhandled rejection
  });

  test('getPendingOperations returns a promise', () => {
    const { getPendingOperations } = require('../../utils/offlineQueue');
    const result = getPendingOperations();
    expect(result).toBeInstanceOf(Promise);
    result.catch(() => {});
  });

  test('clearQueue returns a promise', () => {
    const { clearQueue } = require('../../utils/offlineQueue');
    const result = clearQueue();
    expect(result).toBeInstanceOf(Promise);
    result.catch(() => {});
  });

  test('getPendingCount returns a promise', () => {
    const { getPendingCount } = require('../../utils/offlineQueue');
    const result = getPendingCount();
    expect(result).toBeInstanceOf(Promise);
    result.catch(() => {});
  });
});
