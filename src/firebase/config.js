import { initializeApp } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

// 🔒 SECURITY: CSRF Protection via Firebase App Check
import { initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider } from "firebase/app-check";

// Validate critical Firebase environment variables
const requiredEnvVars = [
  'REACT_APP_FIREBASE_API_KEY',
  'REACT_APP_FIREBASE_AUTH_DOMAIN',
  'REACT_APP_FIREBASE_PROJECT_ID',
  'REACT_APP_FIREBASE_STORAGE_BUCKET',
  'REACT_APP_FIREBASE_MESSAGING_SENDER_ID',
  'REACT_APP_FIREBASE_APP_ID'
];

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  const errorMsg = `❌ Firebase Configuration Error: Missing required environment variables: ${missingEnvVars.join(', ')}. Please check your .env file.`;
  console.error(errorMsg);
  throw new Error(errorMsg);
}

const firebaseConfig = {
  apiKey:            process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain:        process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId:         process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket:     process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId:             process.env.REACT_APP_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

// 🔒 SECURITY: Initialize App Check for CSRF protection
// This validates that requests come from your app, preventing unauthorized cross-site requests
try {
  if (process.env.REACT_APP_RECAPTCHA_SITE_KEY) {
    // Production: Use reCAPTCHA v3
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(process.env.REACT_APP_RECAPTCHA_SITE_KEY),
      isTokenAutoRefreshEnabled: true
    });
    if (process.env.NODE_ENV === 'development') console.log('🔒 Firebase App Check enabled with reCAPTCHA v3 protection');
  } else if (process.env.REACT_APP_RECAPTCHA_ENTERPRISE_SITE_KEY) {
    // Enterprise: Use reCAPTCHA Enterprise
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(process.env.REACT_APP_RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true
    });
    if (process.env.NODE_ENV === 'development') console.log('🔒 Firebase App Check enabled with reCAPTCHA Enterprise protection');
  } else {
    // Check if running in production without App Check
    if (process.env.NODE_ENV === 'production') {
      console.error('❌ CRITICAL: Firebase App Check is not configured in production!');
      console.error('⚠️ Your application is vulnerable to CSRF attacks. Configure REACT_APP_RECAPTCHA_SITE_KEY immediately.');
    } else {
      // Development: Warn about missing App Check
      if (process.env.NODE_ENV === 'development') {
        console.warn('⚠️ Firebase App Check not configured. Add REACT_APP_RECAPTCHA_SITE_KEY to your .env file for CSRF protection in production.');
        console.warn('📖 Setup guide: https://firebase.google.com/docs/app-check/web/recaptcha-provider');
      }
    }
  }
} catch (error) {
  if (process.env.NODE_ENV === 'development') {
    console.error('❌ Failed to initialize Firebase App Check:', error.message);
    console.warn('⚠️ Continuing without App Check protection. This is acceptable for development but should be fixed for production.');
  }
}

export const auth = getAuth(app);

// 📱 PWA OFFLINE SUPPORT: Enable Firestore offline persistence (IndexedDB)
// Uses Firebase v12 persistentLocalCache API (replaces deprecated enableIndexedDbPersistence)
// Supports multiple tabs via persistentMultipleTabManager
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
  if (process.env.NODE_ENV === 'development') console.log('✅ Firebase offline persistence enabled (IndexedDB, multi-tab support)');
} catch (err) {
  if (err.code === 'failed-precondition') {
    if (process.env.NODE_ENV === 'development') console.warn('⚠️ Multiple tabs open with incompatible persistence. Falling back to default.');
    db = initializeFirestore(app);
  } else if (err.code === 'unimplemented') {
    if (process.env.NODE_ENV === 'development') console.warn('⚠️ Browser does not support offline persistence. Using default.');
    db = initializeFirestore(app);
  } else {
    if (process.env.NODE_ENV === 'development') console.error('❌ Failed to enable offline persistence:', err.message);
    db = initializeFirestore(app);
  }
}
export { db };

// 🔐 PERSISTENT LOGIN: Enable Firebase Auth persistence
setPersistence(auth, browserLocalPersistence)
  .then(() => {
    if (process.env.NODE_ENV === 'development') console.log('✅ Firebase Auth persistence enabled (browser local storage)');
  })
  .catch((error) => {
    if (process.env.NODE_ENV === 'development') console.warn('⚠️ Failed to enable auth persistence:', error.code, error.message);
  });