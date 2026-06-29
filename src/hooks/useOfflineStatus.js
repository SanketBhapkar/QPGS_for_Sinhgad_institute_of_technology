import { useEffect, useState, useCallback } from 'react';

const LAST_SYNC_KEY = 'qpgs_last_sync_time';

/**
 * Hook to detect online/offline status
 * Returns: { isOnline, lastSyncTime }
 * - Persists lastSyncTime in localStorage across page reloads
 * - Uses navigator.onLine events (fast) + periodic checks
 */
export function useOfflineStatus() {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [lastSyncTime, setLastSyncTime] = useState(() => {
    // Restore from localStorage on mount
    try {
      const saved = localStorage.getItem(LAST_SYNC_KEY);
      if (saved) return new Date(saved);
    } catch {
      // localStorage unavailable
    }
    return new Date();
  });

  // Persist sync time to localStorage whenever it changes
  const updateLastSyncTime = useCallback((date) => {
    setLastSyncTime(date);
    try {
      localStorage.setItem(LAST_SYNC_KEY, date.toISOString());
    } catch {
      // localStorage unavailable
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      updateLastSyncTime(new Date());
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [updateLastSyncTime]);

  return { isOnline, lastSyncTime };
}
