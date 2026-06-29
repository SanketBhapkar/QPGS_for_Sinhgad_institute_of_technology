import React, { useEffect, useState } from 'react';
import { useOfflineStatus } from '../hooks/useOfflineStatus';
import { getPendingCount } from '../utils/offlineQueue';
import './OfflineIndicator.css';

/**
 * OfflineIndicator Component
 * Displays at the bottom of the screen when device is offline
 * Shows last sync time, connection status, and pending queue count
 */
export function OfflineIndicator() {
  const { isOnline, lastSyncTime } = useOfflineStatus();
  const [pendingCount, setPendingCount] = useState(0);

  // Poll for pending operations count when offline
  useEffect(() => {
    if (isOnline) return;

    const checkPending = async () => {
      try {
        const count = await getPendingCount();
        setPendingCount(count);
      } catch {
        // IndexedDB unavailable
      }
    };

    checkPending();
    const interval = setInterval(checkPending, 5000);
    return () => clearInterval(interval);
  }, [isOnline]);

  if (isOnline) return null; // Hidden when online

  const lastSyncText = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(lastSyncTime);

  return (
    <div className="offline-indicator">
      <div className="offline-content">
        <span className="offline-icon">📡</span>
        <div className="offline-text">
          <p className="offline-title">You're offline</p>
          <p className="offline-subtitle">
            Last synced: {lastSyncText}
            {pendingCount > 0 && (
              <span className="offline-queue-badge">
                {pendingCount} action{pendingCount !== 1 ? 's' : ''} queued
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
