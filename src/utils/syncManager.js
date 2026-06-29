/**
 * Sync Manager
 * Processes offline queue when device comes back online
 * Handles retries with exponential backoff
 */

import {
  getPendingOperations,
  updateOperation,
  removeOperation,
} from './offlineQueue';

let isSyncing = false;
const MAX_RETRIES = 5;
const RETRY_DELAYS = [1000, 2000, 4000, 8000, 16000]; // ms

/**
 * Operation handlers - maps operation type to function
 * These will be registered by components
 */
const operationHandlers = {};

/**
 * Register handler for specific operation type
 * @param {string} type - Operation type
 * @param {function} handler - Async function to execute operation
 */
export function registerOperationHandler(type, handler) {
  operationHandlers[type] = handler;
  console.log('✅ Handler registered for:', type);
}

/**
 * Start sync process - called when device comes online
 */
export async function startSync() {
  if (isSyncing) {
    console.log('⏳ Sync already in progress');
    return;
  }

  isSyncing = true;
  console.log('🔄 Starting offline queue sync...');

  try {
    const pending = await getPendingOperations();

    if (pending.length === 0) {
      console.log('✅ No pending operations to sync');
      isSyncing = false;
      return;
    }

    console.log(`📋 Found ${pending.length} pending operations`);

    // Process each operation
    for (const operation of pending) {
      await processOperation(operation);
    }

    console.log('✅ Sync completed');
    // Dispatch custom event so UI can listen
    window.dispatchEvent(new CustomEvent('syncomplete', { detail: { synced: pending.length } }));
  } catch (error) {
    console.error('❌ Sync error:', error);
  } finally {
    isSyncing = false;
  }
}

/**
 * Process single operation with retry logic
 */
async function processOperation(operation) {
  const { id, type, payload, retries } = operation;

  console.log(`⏳ Processing [${retries}/${MAX_RETRIES}]:`, id);

  // Check if handler exists
  const handler = operationHandlers[type];
  if (!handler) {
    console.error('❌ No handler for operation type:', type);
    await updateOperation(id, 'failed', 'No handler registered');
    return;
  }

  try {
    // Mark as processing
    await updateOperation(id, 'processing');

    // Execute operation
    await handler(payload);

    // Success
    await removeOperation(id);
    console.log('✅ Operation synced:', id);

    // Dispatch event
    window.dispatchEvent(new CustomEvent('operationsync', { detail: { id, type, status: 'completed' } }));
  } catch (error) {
    console.warn(`❌ Operation failed [${retries}/${MAX_RETRIES}]:`, id, error.message);

    if (retries < MAX_RETRIES) {
      // Schedule retry with exponential backoff
      const delayMs = RETRY_DELAYS[Math.min(retries, RETRY_DELAYS.length - 1)];
      console.log(`⏱️ Retrying in ${delayMs}ms`);

      await updateOperation(id, 'pending', error.message);

      // Retry after delay by kicking off a new sync run.
      // This ensures we always read the latest retries/status from IndexedDB
      // instead of reusing a stale in-memory operation snapshot.
      setTimeout(() => {
        startSync().catch(console.error);
      }, delayMs);
    } else {
      // Max retries exceeded
      await updateOperation(id, 'failed', `Max retries exceeded: ${error.message}`);
      console.error('❌ Operation abandoned:', id);

      // Dispatch event
      window.dispatchEvent(new CustomEvent('operationsync', { detail: { id, type, status: 'failed', error: error.message } }));
    }
  }
}

/**
 * Initialize sync listeners
 * Call this in App.js when app loads
 */
export function initSyncManager() {
  console.log('🔧 Initializing sync manager...');

  // Listen for online event
  window.addEventListener('online', () => {
    console.log('✅ Device online - starting sync');
    startSync().catch(console.error);
  });

  // Attempt sync if already online
  if (navigator.onLine) {
    // Delay slightly to let everything load
    setTimeout(() => {
      startSync().catch(console.error);
    }, 1000);
  }

  console.log('✅ Sync manager initialized');
}

/**
 * Check if currently syncing
 */
export function isSyncInProgress() {
  return isSyncing;
}

/**
 * Get sync status for UI
 */
export async function getSyncStatus() {
  const pending = await getPendingOperations();
  return {
    isSyncing,
    pendingCount: pending.length,
    pending,
  };
}
