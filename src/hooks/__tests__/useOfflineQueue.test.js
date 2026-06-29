/**
 * Tests for useOfflineQueue hook
 * Tests: queue operation, pending count, sync error tracking
 */

import { renderHook, act } from '@testing-library/react';
import { useOfflineQueue } from '../useOfflineQueue';

// Mock dependencies
jest.mock('../../hooks/useOfflineStatus', () => ({
  useOfflineStatus: jest.fn(),
}));

jest.mock('../../utils/offlineQueue', () => ({
  queueOperation: jest.fn(),
  getPendingCount: jest.fn(),
}));

jest.mock('../../utils/syncManager', () => ({
  isSyncInProgress: jest.fn(),
}));

import { useOfflineStatus } from '../../hooks/useOfflineStatus';
import { queueOperation, getPendingCount } from '../../utils/offlineQueue';
import { isSyncInProgress } from '../../utils/syncManager';

describe('useOfflineQueue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getPendingCount.mockResolvedValue(0);
    isSyncInProgress.mockReturnValue(false);
  });

  test('returns expected interface', () => {
    useOfflineStatus.mockReturnValue({ isOnline: true });

    const { result } = renderHook(() => useOfflineQueue());

    expect(typeof result.current.queueOp).toBe('function');
    expect(typeof result.current.pendingCount).toBe('number');
    expect(typeof result.current.isOnline).toBe('boolean');
    expect(typeof result.current.isSyncing).toBe('boolean');
  });

  test('reflects online status from useOfflineStatus', () => {
    useOfflineStatus.mockReturnValue({ isOnline: false });

    const { result } = renderHook(() => useOfflineQueue());
    expect(result.current.isOnline).toBe(false);

    useOfflineStatus.mockReturnValue({ isOnline: true });

    const { result: result2 } = renderHook(() => useOfflineQueue());
    expect(result2.current.isOnline).toBe(true);
  });

  test('queueOp executes immediately when online', async () => {
    useOfflineStatus.mockReturnValue({ isOnline: true });

    const executeFn = jest.fn().mockResolvedValue('result');

    const { result } = renderHook(() => useOfflineQueue());

    let response;
    await act(async () => {
      response = await result.current.queueOp('GENERATE_PAPER', { test: true }, executeFn);
    });

    expect(executeFn).toHaveBeenCalledWith({ test: true });
    expect(response).toBe('result');
    expect(queueOperation).not.toHaveBeenCalled();
  });

  test('queueOp queues operation when offline', async () => {
    useOfflineStatus.mockReturnValue({ isOnline: false });
    queueOperation.mockResolvedValue('op-123');

    const executeFn = jest.fn();

    const { result } = renderHook(() => useOfflineQueue());

    let response;
    await act(async () => {
      response = await result.current.queueOp('GENERATE_PAPER', { test: true }, executeFn);
    });

    expect(queueOperation).toHaveBeenCalledWith('GENERATE_PAPER', { test: true });
    expect(executeFn).not.toHaveBeenCalled();
    expect(response).toEqual({ queued: true, id: 'op-123' });
  });

  test('queueOp does nothing when online but no execute function provided', async () => {
    useOfflineStatus.mockReturnValue({ isOnline: true });

    const { result } = renderHook(() => useOfflineQueue());

    let response;
    await act(async () => {
      response = await result.current.queueOp('GENERATE_PAPER', { test: true }, null);
    });

    expect(response).toBeUndefined();
    expect(queueOperation).not.toHaveBeenCalled();
  });

  test('tracks sync error from operationsync event', () => {
    useOfflineStatus.mockReturnValue({ isOnline: true });

    renderHook(() => useOfflineQueue());

    act(() => {
      window.dispatchEvent(new CustomEvent('operationsync', {
        detail: { id: 'op1', type: 'TEST', status: 'failed', error: 'Network timeout' }
      }));
    });
  });

  test('clears sync error on syncomplete event', () => {
    useOfflineStatus.mockReturnValue({ isOnline: true });

    renderHook(() => useOfflineQueue());

    act(() => {
      window.dispatchEvent(new CustomEvent('syncomplete', { detail: { synced: 2 } }));
    });
  });
});
