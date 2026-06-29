/**
 * Offline Operation Handlers
 * Processes queued operations when device comes back online.
 * Each handler is registered with syncManager in App.js.
 */

import { db } from '../firebase/config';
import { doc, deleteDoc, updateDoc, getDoc } from 'firebase/firestore';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  if (isObject(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function paperConflictSignature(paper) {
  if (!paper) return '';
  return stableStringify({
    paperId: paper.paperId || '',
    subject: paper.subject || '',
    examType: paper.examType || '',
    examDate: paper.examDate || '',
    examTime: paper.examTime || '',
    status: paper.status || '',
    totalMarks: Number(paper.totalMarks || 0),
    groups: paper.groups || [],
    questions: paper.questions || [],
  });
}

/**
 * Handle DELETE_PAPER sync
 * Deletes a paper from Firestore that was queued while offline
 */
export async function handleDeletePaperOfflineSync(payload) {
  const { paperId, expectedSignature } = payload || {};
  if (!paperId) throw new Error('DELETE_PAPER: Missing paperId');

  console.log('⏳ Syncing offline paper deletion:', paperId);
  if (expectedSignature && typeof expectedSignature !== 'string') {
    throw new Error('DELETE_PAPER: Invalid expectedSignature');
  }

  if (expectedSignature) {
    const snap = await getDoc(doc(db, 'papers', paperId));
    if (!snap.exists()) {
      throw new Error('DELETE_PAPER: Paper no longer exists on server');
    }
    const currentSignature = paperConflictSignature(snap.data());
    if (currentSignature !== expectedSignature) {
      throw new Error('DELETE_PAPER: Conflict detected (server paper changed while offline)');
    }
  }

  await deleteDoc(doc(db, 'papers', paperId));
  console.log('✅ Paper deleted successfully:', paperId);
}

/**
 * Handle UPDATE_PROFILE sync
 * Updates user profile in Firestore that was queued while offline
 */
export async function handleUpdateProfileOfflineSync(payload) {
  const { uid, updates } = payload || {};
  if (!uid) throw new Error('UPDATE_PROFILE: Missing uid');
  if (!isObject(updates) || Object.keys(updates).length === 0) {
    throw new Error('UPDATE_PROFILE: Missing updates');
  }

  console.log('⏳ Syncing offline profile update for:', uid);
  await updateDoc(doc(db, 'users', uid), updates);
  console.log('✅ Profile updated successfully:', uid);
}

/**
 * Handle UPDATE_SETTINGS sync
 * Updates user notification preferences in Firestore
 */
export async function handleUpdateSettingsOfflineSync(payload) {
  const { uid, notifications } = payload || {};
  if (!uid) throw new Error('UPDATE_SETTINGS: Missing uid');
  if (!isObject(notifications)) throw new Error('UPDATE_SETTINGS: Missing notifications');

  console.log('⏳ Syncing offline settings update for:', uid);
  await updateDoc(doc(db, 'users', uid), { notifications });
  console.log('✅ Settings updated successfully:', uid);
}
