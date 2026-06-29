import { useCallback, useEffect, useState } from 'react';

/**
 * Hook to detect PWA install capability
 * Returns: { canInstall, promptInstall, isInstalled }
 */
export function useInstallPrompt() {
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    // Check if app is installed
    // For iOS: Check if running in standalone mode
    const isIOSStandalone =
      window.navigator.standalone === true;

    // For Android: Check if running in app mode
    const isAndroidStandalone =
      window.matchMedia('(display-mode: standalone)').matches;

    if (isIOSStandalone || isAndroidStandalone) {
      setIsInstalled(true);
      if (process.env.NODE_ENV === 'development') console.log('📱 App is installed');
    }

    // Listen for beforeinstallprompt event
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setCanInstall(true);
      if (process.env.NODE_ENV === 'development') console.log('✅ Install prompt available');
    };

    // Listen for app installed event
    const handleAppInstalled = () => {
      setCanInstall(false);
      setIsInstalled(true);
      setDeferredPrompt(null);
      if (process.env.NODE_ENV === 'development') console.log('🎉 App installed successfully');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  /**
   * Trigger the install prompt
   */
  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) {
      if (process.env.NODE_ENV === 'development') console.warn('⚠️ Install prompt not available');
      return false;
    }

    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === 'accepted') {
        if (process.env.NODE_ENV === 'development') console.log('✅ User accepted install');
        setCanInstall(false);
        setDeferredPrompt(null);
        return true;
      } else {
        if (process.env.NODE_ENV === 'development') console.log('❌ User rejected install');
        return false;
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') console.error('Install prompt error:', error);
      return false;
    }
  }, [deferredPrompt]);

  return { canInstall, promptInstall, isInstalled };
}
