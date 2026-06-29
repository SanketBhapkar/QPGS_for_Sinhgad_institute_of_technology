/**
 * Tests for syncManager.js - Offline queue sync with retry logic
 * Tests: handler registration, sync process, retry logic
 */

import {
  registerOperationHandler,
  startSync,
  isSyncInProgress,
  getSyncStatus,
  initSyncManager,
} from '../syncManager';

// Mock the offlineQueue module
jest.mock('../offlineQueue', () => ({
  getPendingOperations: jest.fn(),
  updateOperation: jest.fn(),
  removeOperation: jest.fn(),
  getPendingCount: jest.fn(),
  queueOperation: jest.fn(),
  initOfflineQueue: jest.fn(),
}));

import {
  getPendingOperations,
  updateOperation,
  removeOperation,
} from '../offlineQueue';

describe('syncManager.js', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('exports all required functions', () => {
    expect(typeof registerOperationHandler).toBe('function');
    expect(typeof startSync).toBe('function');
    expect(typeof isSyncInProgress).toBe('function');
    expect(typeof getSyncStatus).toBe('function');
    expect(typeof initSyncManager).toBe('function');
  });

  test('registerOperationHandler registers any operation type (not just predefined)', () => {
    const handler = jest.fn();

    // These should all succeed (previously rejected unknown types)
    registerOperationHandler('GENERATE_PAPER', handler);
    registerOperationHandler('DELETE_PAPER', handler);
    registerOperationHandler('UPDATE_PROFILE', handler);
    registerOperationHandler('UPDATE_SETTINGS', handler);
    registerOperationHandler('CUSTOM_TYPE', handler);

    // No errors thrown - handler registration is dynamic
  });

  test('isSyncInProgress returns false initially', () => {
    expect(isSyncInProgress()).toBe(false);
  });

  test('startSync returns early when no pending operations', async () => {
    getPendingOperations.mockResolvedValue([]);

    await startSync();

    expect(getPendingOperations).toHaveBeenCalled();
    expect(updateOperation).not.toHaveBeenCalled();
    expect(removeOperation).not.toHaveBeenCalled();
  });

  test('startSync processes pending operations with registered handler', async () => {
    const handler = jest.fn().mockResolvedValue(undefined);
    registerOperationHandler('TEST_OP', handler);

    getPendingOperations.mockResolvedValue([
      { id: 'op1', type: 'TEST_OP', payload: { data: 'test' }, retries: 0 },
    ]);

    await startSync();

    expect(handler).toHaveBeenCalledWith({ data: 'test' });
    expect(removeOperation).toHaveBeenCalledWith('op1');
  });

  test('startSync marks failed operation for retry', async () => {
    const handler = jest.fn().mockRejectedValue(new Error('Network error'));
    registerOperationHandler('TEST_OP_FAIL', handler);

    getPendingOperations.mockResolvedValue([
      { id: 'op2', type: 'TEST_OP_FAIL', payload: {}, retries: 0 },
    ]);

    await startSync();

    expect(handler).toHaveBeenCalled();
    // Should not be removed - will be retried
    expect(removeOperation).not.toHaveBeenCalled();
  });

  test('startSync marks operation as failed after max retries', async () => {
    const handler = jest.fn().mockRejectedValue(new Error('Always fails'));
    registerOperationHandler('TEST_OP_MAX', handler);

    getPendingOperations.mockResolvedValue([
      { id: 'op3', type: 'TEST_OP_MAX', payload: {}, retries: 5 },
    ]);

    await startSync();

    expect(updateOperation).toHaveBeenCalledWith('op3', 'failed', expect.stringContaining('Always fails'));
  });

  test('startSync handles missing handler gracefully', async () => {
    getPendingOperations.mockResolvedValue([
      { id: 'op4', type: 'UNKNOWN_TYPE', payload: {}, retries: 0 },
    ]);

    await startSync();

    expect(updateOperation).toHaveBeenCalledWith('op4', 'failed', 'No handler registered');
  });

  test('getSyncStatus returns correct structure', async () => {
    getPendingOperations.mockResolvedValue([
      { id: 'op5', type: 'TEST', payload: {}, retries: 0 },
    ]);

    const status = await getSyncStatus();

    expect(status).toHaveProperty('isSyncing');
    expect(status).toHaveProperty('pendingCount');
    expect(status).toHaveProperty('pending');
    expect(typeof status.isSyncing).toBe('boolean');
    expect(typeof status.pendingCount).toBe('number');
    expect(Array.isArray(status.pending)).toBe(true);
  });

  test('initSyncManager sets up online event listener', () => {
    const addSpy = jest.spyOn(window, 'addEventListener');

    initSyncManager();

    expect(addSpy).toHaveBeenCalledWith('online', expect.any(Function));
    addSpy.mockRestore();
  });
});
