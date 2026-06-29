/**
 * Integration test for App.js sync handler registration
 * Tests: all offline handlers are registered in SyncInitializer
 */

const fs = require('fs');
const path = require('path');

const appPath = path.join(__dirname, '..', 'App.js');
const appContent = fs.readFileSync(appPath, 'utf-8');

describe('App.js sync handler registration', () => {
  test('imports all offline handlers', () => {
    expect(appContent).toContain('handleGeneratePaperOfflineSync');
    expect(appContent).toContain('handleDeletePaperOfflineSync');
    expect(appContent).toContain('handleUpdateProfileOfflineSync');
    expect(appContent).toContain('handleUpdateSettingsOfflineSync');
  });

  test('imports handlers from offlineHandlers module', () => {
    expect(appContent).toMatch(/from ['"]\.\/utils\/offlineHandlers['"]/);
  });

  test('imports generatePaperHandler module', () => {
    expect(appContent).toMatch(/from ['"]\.\/utils\/generatePaperHandler['"]/);
  });

  test('registers GENERATE_PAPER handler', () => {
    expect(appContent).toMatch(/registerOperationHandler\(['"]GENERATE_PAPER['"]/);
  });

  test('registers DELETE_PAPER handler', () => {
    expect(appContent).toMatch(/registerOperationHandler\(['"]DELETE_PAPER['"]/);
  });

  test('registers UPDATE_PROFILE handler', () => {
    expect(appContent).toMatch(/registerOperationHandler\(['"]UPDATE_PROFILE['"]/);
  });

  test('registers UPDATE_SETTINGS handler', () => {
    expect(appContent).toMatch(/registerOperationHandler\(['"]UPDATE_SETTINGS['"]/);
  });

  test('all registrations are inside SyncInitializer useEffect', () => {
    // Find the SyncInitializer function and verify registrations are inside it
    const syncInitMatch = appContent.match(/function SyncInitializer\(\)\s*\{[\s\S]*?return null;\s*\}/);
    expect(syncInitMatch).not.toBeNull();

    const syncInitBody = syncInitMatch[0];
    expect(syncInitBody).toContain('initSyncManager()');
    expect(syncInitBody).toContain('registerOperationHandler');
    expect(syncInitBody).toContain('GENERATE_PAPER');
    expect(syncInitBody).toContain('DELETE_PAPER');
    expect(syncInitBody).toContain('UPDATE_PROFILE');
    expect(syncInitBody).toContain('UPDATE_SETTINGS');
  });

  test('renders OfflineIndicator component', () => {
    expect(appContent).toContain('OfflineIndicator');
    expect(appContent).toMatch(/<OfflineIndicator\s*\/>/);
  });

  test('renders SyncInitializer component', () => {
    expect(appContent).toContain('SyncInitializer');
    expect(appContent).toMatch(/<SyncInitializer\s*\/>/);
  });
});
