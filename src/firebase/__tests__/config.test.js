/**
 * Static analysis tests for firebase/config.js
 * Tests: modern API usage, no deprecated imports, correct persistence setup
 */

const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '..', 'config.js');
const configContent = fs.readFileSync(configPath, 'utf-8');

describe('firebase/config.js', () => {
  describe('Modern API usage', () => {
    test('does NOT import deprecated enableIndexedDbPersistence', () => {
      expect(configContent).not.toMatch(/import.*enableIndexedDbPersistence.*from ['"]firebase\/firestore['"]/);
    });

    test('imports initializeFirestore (modern API)', () => {
      expect(configContent).toMatch(/import.*initializeFirestore.*from ['"]firebase\/firestore['"]/);
    });

    test('imports persistentLocalCache', () => {
      expect(configContent).toMatch(/import.*persistentLocalCache.*from ['"]firebase\/firestore['"]/);
    });

    test('imports persistentMultipleTabManager for multi-tab support', () => {
      expect(configContent).toMatch(/import.*persistentMultipleTabManager.*from ['"]firebase\/firestore['"]/);
    });
  });

  describe('Persistence configuration', () => {
    test('uses persistentLocalCache with tabManager', () => {
      expect(configContent).toContain('persistentLocalCache');
      expect(configContent).toContain('persistentMultipleTabManager');
    });

    test('handles failed-precondition error (multiple tabs)', () => {
      expect(configContent).toContain('failed-precondition');
    });

    test('handles unimplemented error (browser not supported)', () => {
      expect(configContent).toContain('unimplemented');
    });

    test('has fallback to default Firestore on error', () => {
      expect(configContent).toMatch(/initializeFirestore\(app\)/);
    });
  });

  describe('Auth persistence', () => {
    test('uses browserLocalPersistence', () => {
      expect(configContent).toContain('browserLocalPersistence');
    });

    test('exports auth', () => {
      expect(configContent).toMatch(/export\s+const\s+auth\s*=/);
    });

    test('exports db', () => {
      expect(configContent).toMatch(/export\s+\{?\s*db\s*\}?/);
    });
  });

  describe('App Check', () => {
    test('has App Check initialization', () => {
      expect(configContent).toContain('initializeAppCheck');
    });

    test('has reCAPTCHA provider options', () => {
      expect(configContent).toContain('ReCaptchaV3Provider');
    });
  });
});
