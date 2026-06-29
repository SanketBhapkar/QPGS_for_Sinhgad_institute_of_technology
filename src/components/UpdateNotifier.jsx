import React, { useEffect, useState } from 'react';

/**
 * UpdateNotifier Component
 * Displays a notification bar at the top when a new service worker version is available
 * Listens for the 'swupdate' custom event dispatched from index.js
 */
export function UpdateNotifier() {
  const [showUpdate, setShowUpdate] = useState(false);

  useEffect(() => {
    const handleServiceWorkerUpdate = (event) => {
      if (process.env.NODE_ENV === 'development') console.log('🔄 Service Worker update available:', event.detail);
      setShowUpdate(true);
    };

    window.addEventListener('swupdate', handleServiceWorkerUpdate);

    return () => {
      window.removeEventListener('swupdate', handleServiceWorkerUpdate);
    };
  }, []);

  const handleRefresh = () => {
    window.location.reload();
  };

  const handleDismiss = () => {
    setShowUpdate(false);
  };

  if (!showUpdate) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] animate-slideDown">
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-3 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xl flex-shrink-0">🔄</span>
            <div>
              <p className="font-semibold text-sm">A new version is available</p>
              <p className="text-xs text-indigo-100 opacity-90">
                Refresh to get the latest updates and improvements
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={handleDismiss}
              className="px-3 py-1.5 text-xs font-medium text-indigo-100 hover:text-white transition-colors rounded-md hover:bg-white/10"
            >
              Dismiss
            </button>
            <button
              onClick={handleRefresh}
              className="px-4 py-1.5 text-xs font-semibold bg-white text-indigo-600 rounded-md hover:bg-indigo-50 transition-colors shadow-sm"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes slideDown {
          from {
            transform: translateY(-100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .animate-slideDown {
          animation: slideDown 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
