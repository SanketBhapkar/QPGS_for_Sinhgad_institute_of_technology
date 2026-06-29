import { useCallback, useEffect, useState } from 'react';
import { useOfflineStatus } from './useOfflineStatus';
import { queueOperation, getPendingCount } from '../utils/offlineQueue';
import { isSyncInProgress } from '../utils/syncManager';

/**
 * Hook for components to queue operations while offline
 * Returns methods to queue operations and track queue status
 */
export function useOfflineQueue() {
  const { isOnline } = useOfflineStatus();
  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState(null);

  // Update pending count
  useEffect(() => {
    const updateCount = async () => {
      const count = await getPendingCount();
      setPendingCount(count);
    };

    updateCount();

    // Listen for sync complete event
    const handleSyncComplete = (e) => {
      updateCount();
      setSyncError(null);
    };

    const handleOperationSync = (e) => {
      const detail = e.detail || {};
      // Only failed operation events should surface as sync errors.
      if (detail.status === 'failed') {
        setSyncError(detail.error || 'Sync failed');
      }
      updateCount();
    };

    window.addEventListener('syncomplete', handleSyncComplete);
    window.addEventListener('operationsync', handleOperationSync);

    return () => {
      window.removeEventListener('syncomplete', handleSyncComplete);
      window.removeEventListener('operationsync', handleOperationSync);
    };
  }, []);

  /**
   * Queue an operation
   * If online, executes immediately
   * If offline, saves to queue
   */
  const queueOp = useCallback(
    async (type, payload, executeIfOnline) => {
      if (isOnline && executeIfOnline) {
        try {
          // Execute immediately online
          return await executeIfOnline(payload);
        } catch (err) {
          // If the "online" execution fails (flaky/captive network),
          // fall back to queueing so offline behavior remains seamless.
          if (process.env.NODE_ENV === 'development') console.warn('⚠️ Online execution failed; queueing operation:', type, err);
          const opId = await queueOperation(type, payload);
          return { queued: true, id: opId, queuedDueToExecutionFailure: true };
        }
      } else if (!isOnline) {
        // Queue for later
        const opId = await queueOperation(type, payload);
        if (process.env.NODE_ENV === 'development') console.log('💾 Operation queued for sync:', opId);
        return { queued: true, id: opId };
      }
    },
    [isOnline]
  );

  return {
    queueOp,
    pendingCount,
    isOnline,
    isSyncing: isSyncInProgress(),
    syncError,
  };
}
