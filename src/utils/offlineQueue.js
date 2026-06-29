/**
 * Offline Queue Manager
 * Stores pending operations in IndexedDB and provides access methods
 * Operations: generatePaper, uploadQuestion, approveQuestion
 */

const DB_NAME = 'qpgs-offline';
const DB_VERSION = 1;
const STORE_NAME = 'operations';
const MAX_FAILED_HISTORY = 100;
const STALE_OPERATION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
let cleanupPromise = null;

let db = null;

/**
 * Initialize IndexedDB
 */
export async function initOfflineQueue() {
  if (db) return db;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('type', 'type', { unique: false });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

async function getAllOperations() {
  await initOfflineQueue();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result || []);
  });
}

async function deleteOperations(ids) {
  if (!ids || ids.length === 0) return 0;
  await initOfflineQueue();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    ids.forEach((id) => store.delete(id));
    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(ids.length);
  });
}

/**
 * Cleanup old queue records to avoid unbounded IndexedDB growth.
 * - Removes stale operations older than TTL
 * - Keeps only the newest failed operations history
 */
export async function cleanupQueue() {
  const now = Date.now();
  const all = await getAllOperations();
  if (all.length === 0) return { removed: 0, kept: 0 };

  const staleIds = [];
  const failed = [];
  for (const op of all) {
    const age = now - Number(op.timestamp || 0);
    if (Number.isFinite(age) && age > STALE_OPERATION_TTL_MS) {
      staleIds.push(op.id);
      continue;
    }
    if (op.status === 'failed') {
      failed.push(op);
    }
  }

  failed.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  const overflowFailedIds = failed.slice(MAX_FAILED_HISTORY).map((op) => op.id);
  const idsToDelete = Array.from(new Set([...staleIds, ...overflowFailedIds]));
  const removed = await deleteOperations(idsToDelete);
  return { removed, kept: all.length - removed };
}

async function ensureCleanup() {
  if (!cleanupPromise) {
    cleanupPromise = cleanupQueue()
      .catch((error) => {
        console.warn('⚠️ Queue cleanup skipped:', error?.message || error);
      })
      .finally(() => {
        cleanupPromise = null;
      });
  }
  return cleanupPromise;
}

/**
 * Add operation to offline queue
 * @param {string} type - Operation type (GENERATE_PAPER, UPLOAD_QUESTION, APPROVE_QUESTION)
 * @param {object} payload - Operation data
 * @returns {Promise<string>} Operation ID
 */
export async function queueOperation(type, payload) {
  await initOfflineQueue();
  await ensureCleanup();

  const id = `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const operation = {
    id,
    type,
    payload,
    timestamp: Date.now(),
    retries: 0,
    status: 'pending', // pending, processing, completed, failed
    error: null,
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add(operation);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      console.log('📝 Operation queued:', id, type);
      resolve(id);
    };
  });
}

/**
 * Get all pending operations
 * @returns {Promise<array>} Array of pending operations
 */
export async function getPendingOperations() {
  await initOfflineQueue();
  await ensureCleanup();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('status');
    const request = index.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      // Consider both 'pending' and 'processing' as eligible for sync;
      // completed/failed operations should not block the queue.
      const all = request.result || [];
      const eligible = all.filter(op => op.status === 'pending' || op.status === 'processing');
      resolve(eligible);
    };
  });
}

/**
 * Get single operation by ID
 * @param {string} id - Operation ID
 * @returns {Promise<object>} Operation details
 */
export async function getOperation(id) {
  await initOfflineQueue();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

/**
 * Update operation status
 * @param {string} id - Operation ID
 * @param {string} status - New status (pending, processing, completed, failed)
 * @param {string|null} error - Error message if failed
 */
export async function updateOperation(id, status, error = null) {
  await initOfflineQueue();

  const operation = await getOperation(id);
  if (!operation) return;

  operation.status = status;
  if (error) operation.error = error;
  if (status === 'processing') operation.retries++;

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(operation);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(operation);
  });
}

/**
 * Remove operation from queue
 * @param {string} id - Operation ID
 */
export async function removeOperation(id) {
  await initOfflineQueue();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      console.log('✅ Operation removed from queue:', id);
      resolve();
    };
  });
}

/**
 * Clear all operations from queue
 */
export async function clearQueue() {
  await initOfflineQueue();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      console.log('🗑️ Queue cleared');
      resolve();
    };
  });
}

/**
 * Count pending operations
 * @returns {Promise<number>} Count of pending operations
 */
export async function getPendingCount() {
  const pending = await getPendingOperations();
  return pending.length;
}
