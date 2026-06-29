/**
 * Tests for OfflineIndicator component
 * Tests: visibility, last sync time, queue count badge
 */

import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { OfflineIndicator } from '../OfflineIndicator';

// Mock dependencies
jest.mock('../../hooks/useOfflineStatus', () => ({
  useOfflineStatus: jest.fn(),
}));

jest.mock('../../utils/offlineQueue', () => ({
  getPendingCount: jest.fn(),
}));

import { useOfflineStatus } from '../../hooks/useOfflineStatus';
import { getPendingCount } from '../../utils/offlineQueue';

describe('OfflineIndicator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('renders nothing when online', () => {
    useOfflineStatus.mockReturnValue({
      isOnline: true,
      lastSyncTime: new Date(),
    });

    const { container } = render(<OfflineIndicator />);
    expect(container.innerHTML).toBe('');
  });

  test('renders offline bar when offline', () => {
    useOfflineStatus.mockReturnValue({
      isOnline: false,
      lastSyncTime: new Date('2025-06-15T10:30:00'),
    });

    getPendingCount.mockResolvedValue(0);

    render(<OfflineIndicator />);

    expect(screen.getByText("You're offline")).toBeInTheDocument();
  });

  test('shows formatted last sync time', () => {
    useOfflineStatus.mockReturnValue({
      isOnline: false,
      lastSyncTime: new Date('2025-06-15T10:30:45'),
    });

    getPendingCount.mockResolvedValue(0);

    render(<OfflineIndicator />);

    // Check that "Last synced:" text appears
    const subtitleEl = screen.getByText(/Last synced:/);
    expect(subtitleEl).toBeInTheDocument();
  });

  test('shows queue badge when pending operations exist', async () => {
    useOfflineStatus.mockReturnValue({
      isOnline: false,
      lastSyncTime: new Date(),
    });

    getPendingCount.mockResolvedValue(3);

    render(<OfflineIndicator />);

    // Wait for async pending count
    await act(async () => {
      jest.advanceTimersByTime(100);
    });

    expect(screen.getByText('3 actions queued')).toBeInTheDocument();
  });

  test('uses singular "action" for 1 pending', async () => {
    useOfflineStatus.mockReturnValue({
      isOnline: false,
      lastSyncTime: new Date(),
    });

    getPendingCount.mockResolvedValue(1);

    render(<OfflineIndicator />);

    await act(async () => {
      jest.advanceTimersByTime(100);
    });

    expect(screen.getByText('1 action queued')).toBeInTheDocument();
  });

  test('does not show queue badge when count is 0', async () => {
    useOfflineStatus.mockReturnValue({
      isOnline: false,
      lastSyncTime: new Date(),
    });

    getPendingCount.mockResolvedValue(0);

    render(<OfflineIndicator />);

    await act(async () => {
      jest.advanceTimersByTime(100);
    });

    expect(screen.queryByText(/queued/)).not.toBeInTheDocument();
  });

  test('shows offline icon', () => {
    useOfflineStatus.mockReturnValue({
      isOnline: false,
      lastSyncTime: new Date(),
    });

    getPendingCount.mockResolvedValue(0);

    render(<OfflineIndicator />);

    expect(screen.getByText('📡')).toBeInTheDocument();
  });
});
