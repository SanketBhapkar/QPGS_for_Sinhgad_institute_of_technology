/**
 * Tests for useOfflineStatus hook - Online/offline detection with persistence
 * Tests: initial state, event handling, localStorage persistence
 */

import { renderHook, act } from '@testing-library/react';
import { useOfflineStatus } from '../useOfflineStatus';

describe('useOfflineStatus', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  test('returns isOnline and lastSyncTime', () => {
    const { result } = renderHook(() => useOfflineStatus());

    expect(result.current).toHaveProperty('isOnline');
    expect(result.current).toHaveProperty('lastSyncTime');
    expect(typeof result.current.isOnline).toBe('boolean');
    expect(result.current.lastSyncTime).toBeInstanceOf(Date);
  });

  test('initializes isOnline from navigator.onLine', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    const { result } = renderHook(() => useOfflineStatus());
    expect(result.current.isOnline).toBe(true);
  });

  test('restores lastSyncTime from localStorage on mount', () => {
    const savedTime = new Date('2025-01-15T10:30:00Z');
    localStorage.setItem('qpgs_last_sync_time', savedTime.toISOString());

    const { result } = renderHook(() => useOfflineStatus());

    expect(result.current.lastSyncTime.toISOString()).toBe(savedTime.toISOString());
  });

  test('uses current time when localStorage has no saved sync time', () => {
    const before = new Date();
    const { result } = renderHook(() => useOfflineStatus());
    const after = new Date();

    expect(result.current.lastSyncTime.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(result.current.lastSyncTime.getTime()).toBeLessThanOrEqual(after.getTime());
  });

  test('handles corrupted localStorage gracefully', () => {
    localStorage.setItem('qpgs_last_sync_time', 'not-a-valid-date');

    const { result } = renderHook(() => useOfflineStatus());

    // Should fall back to current time, not crash
    expect(result.current.lastSyncTime).toBeInstanceOf(Date);
  });

  test('updates state when online event fires', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    const { result } = renderHook(() => useOfflineStatus());

    expect(result.current.isOnline).toBe(false);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(result.current.isOnline).toBe(true);
  });

  test('updates state when offline event fires', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    const { result } = renderHook(() => useOfflineStatus());

    expect(result.current.isOnline).toBe(true);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(result.current.isOnline).toBe(false);
  });

  test('persists lastSyncTime to localStorage when coming online', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    const { result } = renderHook(() => useOfflineStatus());

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    const saved = localStorage.getItem('qpgs_last_sync_time');
    expect(saved).not.toBeNull();

    const savedDate = new Date(saved);
    expect(savedDate).toBeInstanceOf(Date);
    expect(isNaN(savedDate.getTime())).toBe(false);
  });

  test('cleans up event listeners on unmount', () => {
    const removeSpy = jest.spyOn(window, 'removeEventListener');

    const { unmount } = renderHook(() => useOfflineStatus());
    unmount();

    expect(removeSpy).toHaveBeenCalledWith('online', expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith('offline', expect.any(Function));

    removeSpy.mockRestore();
  });
});
