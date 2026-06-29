import React, { useState } from 'react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import './InstallPrompt.css';

/**
 * InstallPrompt Component
 * Shows a banner when PWA can be installed
 * Appears as subtle inline banner or can be placed in navbar
 */
export function InstallPrompt() {
  const { canInstall, promptInstall, isInstalled } = useInstallPrompt();
  const [isDismissed, setIsDismissed] = useState(false);

  // Don't show if already installed or dismissed
  if (!canInstall || isDismissed || isInstalled) {
    return null;
  }

  const handleInstall = async () => {
    const success = await promptInstall();
    if (success) {
      setIsDismissed(true);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
  };

  return (
    <div className="install-prompt">
      <div className="install-content">
        <span className="install-icon">📱</span>
        <div className="install-text">
          <p className="install-title">Install QPGS</p>
          <p className="install-subtitle">Get offline access & home screen shortcut</p>
        </div>
        <div className="install-actions">
          <button
            className="install-btn install-btn-primary"
            onClick={handleInstall}
          >
            Install
          </button>
          <button
            className="install-btn install-btn-secondary"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
