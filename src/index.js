import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();

// ✅ PWA SERVICE WORKER: Register for offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then((registration) => {
        if (process.env.NODE_ENV === 'development') console.log('✅ Service Worker registered successfully:', registration);

        // Listen for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New SW ready, notify user
              if (process.env.NODE_ENV === 'development') console.log('🔄 App update available! Reload to see changes.');
              // Optional: Show UI notification to user
              window.dispatchEvent(new CustomEvent('swupdate', { detail: registration }));
            }
          });
        });
      })
      .catch((error) => {
        if (process.env.NODE_ENV === 'development') console.error('❌ Service Worker registration failed:', error);
      });
  });
} else {
  if (process.env.NODE_ENV === 'development') console.warn('⚠️ Service Workers not supported in this browser');
}
