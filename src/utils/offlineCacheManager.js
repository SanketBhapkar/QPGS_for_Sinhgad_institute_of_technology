/**
 * Offline Cache Manager
 * Caches only data the current user should have access to
 * - Questions from assigned subjects/department only
 * - User's own papers and templates
 * Respects Firestore security rules
 */

import { getDocs, collection, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';

const CACHE_KEYS = {
  QUESTIONS: 'qpgs_cache_questions',
  PAPERS: 'qpgs_cache_papers',
  TEMPLATES: 'qpgs_cache_templates',
  SUBJECTS: 'qpgs_cache_subjects',
};

const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Cache data with timestamp
 */
function setCacheWithTimestamp(key, data) {
  const cached = {
    data,
    timestamp: Date.now(),
  };
  localStorage.setItem(key, JSON.stringify(cached));
}

/**
 * Get cached data if not expired
 */
function getCacheIfValid(key) {
  const item = localStorage.getItem(key);
  if (!item) return null;

  try {
    const { data, timestamp } = JSON.parse(item);
    if (Date.now() - timestamp > CACHE_DURATION) {
      localStorage.removeItem(key);
      return null;
    }
    return data;
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('Cache parsing error:', error);
    return null;
  }
}

/**
 * Cache questions accessible to user
 * Only caches questions from:
 * - User's assigned subjects
 * - User's department
 */
export async function cacheAccessibleQuestions(user) {
  if (!user || !user.uid) {
    if (process.env.NODE_ENV === 'development') console.warn('Cannot cache: No user');
    return;
  }

  try {
    if (process.env.NODE_ENV === 'development') console.log('📚 Caching accessible questions for:', user.email);

    const questionsRef = collection(db, 'questions');
    const queries = [];

    // Build queries for each assigned subject (checking both 'subject' and 'Subject' fields)
    if (user.assignedSubjects && user.assignedSubjects.length > 0) {
      for (const subject of user.assignedSubjects) {
        // Firestore doesn't support case-insensitive queries, so we query as-is
        // The data should be stored with consistent casing
        queries.push(query(questionsRef, where('subject', '==', subject)));
        queries.push(query(questionsRef, where('Subject', '==', subject)));
      }
    }

    // Build query for department (checking both 'department' and 'Department' fields)
    if (user.department) {
      queries.push(query(questionsRef, where('department', '==', user.department)));
      queries.push(query(questionsRef, where('Department', '==', user.department)));
    }

    // If no queries to run, clear cache and return
    if (queries.length === 0) {
      setCacheWithTimestamp(CACHE_KEYS.QUESTIONS, []);
      if (process.env.NODE_ENV === 'development') console.log('✅ Cached 0 accessible questions (no subjects or department assigned)');
      return;
    }

    // Execute all queries in parallel
    const results = await Promise.allSettled(queries.map(q => getDocs(q)));
    const snapshots = results
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value);
    if (process.env.NODE_ENV === 'development') {
      const failed = results.filter(r => r.status === 'rejected');
      if (failed.length > 0) console.warn('Some cache queries failed:', failed.length);
    }

    // Combine results and deduplicate by document ID
    const seenIds = new Set();
    const filteredQuestions = [];

    for (const snapshot of snapshots) {
      snapshot.forEach((doc) => {
        if (!seenIds.has(doc.id)) {
          seenIds.add(doc.id);
          filteredQuestions.push({ id: doc.id, ...doc.data() });
        }
      });
    }

    setCacheWithTimestamp(CACHE_KEYS.QUESTIONS, filteredQuestions);
    if (process.env.NODE_ENV === 'development') console.log(`✅ Cached ${filteredQuestions.length} accessible questions`);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('❌ Failed to cache questions:', error);
  }
}

/**
 * Cache user's papers
 * Only caches papers owned by current user
 */
export async function cacheUserPapers(userId) {
  if (!userId) {
    if (process.env.NODE_ENV === 'development') console.warn('Cannot cache: No user ID');
    return;
  }

  try {
    if (process.env.NODE_ENV === 'development') console.log('📋 Caching user papers for:', userId);

    const papersRef = collection(db, 'papers');
    const papersQuery = query(papersRef, where('userId', '==', userId));
    const snapshots = await getDocs(papersQuery);

    const papers = [];
    snapshots.forEach((doc) => {
      papers.push({ id: doc.id, ...doc.data() });
    });

    setCacheWithTimestamp(CACHE_KEYS.PAPERS, papers);
    if (process.env.NODE_ENV === 'development') console.log(`✅ Cached ${papers.length} papers`);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('❌ Failed to cache papers:', error);
  }
}

/**
 * Cache user's templates
 */
export async function cacheUserTemplates(userId) {
  if (!userId) {
    if (process.env.NODE_ENV === 'development') console.warn('Cannot cache: No user ID');
    return;
  }

  try {
    if (process.env.NODE_ENV === 'development') console.log('📄 Caching user templates for:', userId);

    const templatesRef = collection(db, 'templates');
    const templatesQuery = query(templatesRef, where('userId', '==', userId));
    const snapshots = await getDocs(templatesQuery);

    const templates = [];
    snapshots.forEach((doc) => {
      templates.push({ id: doc.id, ...doc.data() });
    });

    setCacheWithTimestamp(CACHE_KEYS.TEMPLATES, templates);
    if (process.env.NODE_ENV === 'development') console.log(`✅ Cached ${templates.length} templates`);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('❌ Failed to cache templates:', error);
  }
}

/**
 * Cache all subjects (public read)
 */
export async function cacheSubjects() {
  try {
    if (process.env.NODE_ENV === 'development') console.log('📚 Caching subjects...');

    const subjectsRef = collection(db, 'subjects');
    const snapshots = await getDocs(subjectsRef);

    const subjects = [];
    snapshots.forEach((doc) => {
      subjects.push({ id: doc.id, ...doc.data() });
    });

    setCacheWithTimestamp(CACHE_KEYS.SUBJECTS, subjects);
    if (process.env.NODE_ENV === 'development') console.log(`✅ Cached ${subjects.length} subjects`);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('❌ Failed to cache subjects:', error);
  }
}

/**
 * Cache all accessible data for user
 * Called when user logs in
 */
export async function cacheUserData(user) {
  if (!user || !user.uid) return;

  try {
    if (process.env.NODE_ENV === 'development') console.log('💾 Starting offline data cache for:', user.email);

    // Cache in parallel
    await Promise.all([
      cacheAccessibleQuestions(user),
      cacheUserPapers(user.uid),
      cacheUserTemplates(user.uid),
      cacheSubjects(),
    ]);

    if (process.env.NODE_ENV === 'development') console.log('✅ Offline data cache complete');
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('❌ Error caching offline data:', error);
  }
}

/**
 * Get cached questions
 */
export function getCachedQuestions() {
  return getCacheIfValid(CACHE_KEYS.QUESTIONS) || [];
}

/**
 * Get cached papers
 */
export function getCachedPapers() {
  return getCacheIfValid(CACHE_KEYS.PAPERS) || [];
}

/**
 * Get cached templates
 */
export function getCachedTemplates() {
  return getCacheIfValid(CACHE_KEYS.TEMPLATES) || [];
}

/**
 * Get cached subjects
 */
export function getCachedSubjects() {
  return getCacheIfValid(CACHE_KEYS.SUBJECTS) || [];
}

/**
 * Clear all offline cache
 */
export function clearOfflineCache() {
  Object.values(CACHE_KEYS).forEach((key) => {
    localStorage.removeItem(key);
  });
  if (process.env.NODE_ENV === 'development') console.log('🗑️ Offline cache cleared');
}

/**
 * Get cache statistics for display in settings
 * Shows stats for all cached collections
 */
export async function getOfflineCacheStats(user) {
  try {
    const cachedQuestions = getCachedQuestions();
    const cachedPapers = getCachedPapers();
    const cachedTemplates = getCachedTemplates();
    const cachedSubjects = getCachedSubjects();

    // If no user, just return cached counts
    if (!user || !user.uid) {
      return {
        questions: { cached: cachedQuestions.length, total: cachedQuestions.length },
        papers: { cached: cachedPapers.length, total: cachedPapers.length },
        templates: { cached: cachedTemplates.length, total: cachedTemplates.length },
        subjects: { cached: cachedSubjects.length, total: cachedSubjects.length },
        // Backward compat
        cached: cachedQuestions.length,
        total: cachedQuestions.length,
      };
    }

    // Count total accessible questions (user's subject + department)
    let accessibleCount = 0;
    try {
      const questionsRef = collection(db, 'questions');
      const queries = [];

      if (user.assignedSubjects && user.assignedSubjects.length > 0) {
        for (const subject of user.assignedSubjects) {
          queries.push(query(questionsRef, where('subject', '==', subject)));
          queries.push(query(questionsRef, where('Subject', '==', subject)));
        }
      }

      if (user.department) {
        queries.push(query(questionsRef, where('department', '==', user.department)));
        queries.push(query(questionsRef, where('Department', '==', user.department)));
      }

      if (queries.length > 0) {
        const results = await Promise.allSettled(queries.map(q => getDocs(q)));
        const seen = new Set();
        results
          .filter(r => r.status === 'fulfilled')
          .forEach(r => {
            r.value.forEach(doc => {
              if (!seen.has(doc.id)) {
                seen.add(doc.id);
                accessibleCount++;
              }
            });
          });
      }
    } catch {
      accessibleCount = cachedQuestions.length;
    }

    return {
      questions: { cached: cachedQuestions.length, total: accessibleCount },
      papers: { cached: cachedPapers.length, total: cachedPapers.length },
      templates: { cached: cachedTemplates.length, total: cachedTemplates.length },
      subjects: { cached: cachedSubjects.length, total: cachedSubjects.length },
      // Backward compat
      cached: cachedQuestions.length,
      total: accessibleCount,
    };
  } catch (error) {
    if (process.env.NODE_ENV === 'development') console.error('Failed to get cache stats:', error);
    return {
      questions: { cached: 0, total: 0 },
      papers: { cached: 0, total: 0 },
      templates: { cached: 0, total: 0 },
      subjects: { cached: 0, total: 0 },
      cached: 0,
      total: 0,
    };
  }
}
