/**
 * Tests for offlineCacheManager.js - localStorage-based data caching
 * Tests: cache/get/clear questions, papers, templates, subjects
 * Tests: TTL expiration, stats, backward compatibility
 */

import {
  getCachedQuestions,
  getCachedPapers,
  getCachedTemplates,
  getCachedSubjects,
  clearOfflineCache,
  getOfflineCacheStats,
} from '../offlineCacheManager';

// Mock Firebase
jest.mock('../../firebase/config', () => ({
  db: {},
}));

jest.mock('firebase/firestore', () => ({
  getDocs: jest.fn(),
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
}));

describe('offlineCacheManager.js', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test('exports all required functions', () => {
    expect(typeof getCachedQuestions).toBe('function');
    expect(typeof getCachedPapers).toBe('function');
    expect(typeof getCachedTemplates).toBe('function');
    expect(typeof getCachedSubjects).toBe('function');
    expect(typeof clearOfflineCache).toBe('function');
    expect(typeof getOfflineCacheStats).toBe('function');
  });

  test('getCachedQuestions returns empty array when no cache', () => {
    const result = getCachedQuestions();
    expect(result).toEqual([]);
  });

  test('getCachedPapers returns empty array when no cache', () => {
    expect(getCachedPapers()).toEqual([]);
  });

  test('getCachedTemplates returns empty array when no cache', () => {
    expect(getCachedTemplates()).toEqual([]);
  });

  test('getCachedSubjects returns empty array when no cache', () => {
    expect(getCachedSubjects()).toEqual([]);
  });

  test('cached data returns when within TTL', () => {
    const testData = [{ id: 'q1', Question: 'Test' }];
    localStorage.setItem('qpgs_cache_questions', JSON.stringify({
      data: testData,
      timestamp: Date.now(),
    }));

    const result = getCachedQuestions();
    expect(result).toEqual(testData);
  });

  test('cached data returns null when expired (24h+)', () => {
    const testData = [{ id: 'q1' }];
    localStorage.setItem('qpgs_cache_questions', JSON.stringify({
      data: testData,
      timestamp: Date.now() - (25 * 60 * 60 * 1000), // 25 hours ago
    }));

    const result = getCachedQuestions();
    expect(result).toEqual([]);
  });

  test('cached data returns null when JSON is corrupted', () => {
    localStorage.setItem('qpgs_cache_questions', 'not valid json{{{');

    const result = getCachedQuestions();
    expect(result).toEqual([]);
  });

  test('clearOfflineCache removes all cache keys', () => {
    localStorage.setItem('qpgs_cache_questions', 'data');
    localStorage.setItem('qpgs_cache_papers', 'data');
    localStorage.setItem('qpgs_cache_templates', 'data');
    localStorage.setItem('qpgs_cache_subjects', 'data');
    localStorage.setItem('qpgs_cached_user', 'should remain');
    localStorage.setItem('qpgs_last_sync_time', 'should remain');

    clearOfflineCache();

    expect(localStorage.getItem('qpgs_cache_questions')).toBeNull();
    expect(localStorage.getItem('qpgs_cache_papers')).toBeNull();
    expect(localStorage.getItem('qpgs_cache_templates')).toBeNull();
    expect(localStorage.getItem('qpgs_cache_subjects')).toBeNull();
    // Non-cache keys should remain
    expect(localStorage.getItem('qpgs_cached_user')).toBe('should remain');
    expect(localStorage.getItem('qpgs_last_sync_time')).toBe('should remain');
  });

  test('getOfflineCacheStats returns all collection stats (new format)', async () => {
    // Set up some cached data
    localStorage.setItem('qpgs_cache_questions', JSON.stringify({
      data: [{ id: 'q1' }, { id: 'q2' }],
      timestamp: Date.now(),
    }));
    localStorage.setItem('qpgs_cache_papers', JSON.stringify({
      data: [{ id: 'p1' }],
      timestamp: Date.now(),
    }));
    localStorage.setItem('qpgs_cache_templates', JSON.stringify({
      data: [{ id: 't1' }, { id: 't2' }, { id: 't3' }],
      timestamp: Date.now(),
    }));
    localStorage.setItem('qpgs_cache_subjects', JSON.stringify({
      data: [{ id: 's1' }],
      timestamp: Date.now(),
    }));

    const stats = await getOfflineCacheStats(null);

    // New format with all collections
    expect(stats.questions).toEqual({ cached: 2, total: 2 });
    expect(stats.papers).toEqual({ cached: 1, total: 1 });
    expect(stats.templates).toEqual({ cached: 3, total: 3 });
    expect(stats.subjects).toEqual({ cached: 1, total: 1 });

    // Backward compat
    expect(stats.cached).toBe(2);
    expect(stats.total).toBe(2);
  });

  test('getOfflineCacheStats handles errors gracefully', async () => {
    const stats = await getOfflineCacheStats({ uid: null });
    expect(stats.questions).toEqual({ cached: 0, total: 0 });
  });

  test('cache keys are correctly namespaced', () => {
    // Verify no key collisions with other localStorage usage
    localStorage.setItem('qpgs_cache_questions', JSON.stringify({ data: [1], timestamp: Date.now() }));
    localStorage.setItem('other_app_data', 'unrelated');

    clearOfflineCache();

    expect(localStorage.getItem('other_app_data')).toBe('unrelated');
  });
});
