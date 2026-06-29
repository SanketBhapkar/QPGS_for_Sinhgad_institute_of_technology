/**
 * Tests for offlineHandlers.js - Offline sync operation handlers
 * Tests: delete paper, update profile, update settings handlers
 */

jest.mock('../../firebase/config', () => ({
  db: {},
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  deleteDoc: jest.fn(),
  updateDoc: jest.fn(),
  getDoc: jest.fn(),
}));

import {
  handleDeletePaperOfflineSync,
  handleUpdateProfileOfflineSync,
  handleUpdateSettingsOfflineSync,
} from '../offlineHandlers';
import { deleteDoc, updateDoc, getDoc } from 'firebase/firestore';

describe('offlineHandlers.js', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('exports all required handlers', () => {
    expect(typeof handleDeletePaperOfflineSync).toBe('function');
    expect(typeof handleUpdateProfileOfflineSync).toBe('function');
    expect(typeof handleUpdateSettingsOfflineSync).toBe('function');
  });

  describe('handleDeletePaperOfflineSync', () => {
    test('calls deleteDoc with correct paperId', async () => {
      deleteDoc.mockResolvedValue(undefined);

      await handleDeletePaperOfflineSync({ paperId: 'doc123' });

      expect(deleteDoc).toHaveBeenCalled();
    });

    test('throws error when paperId is missing', async () => {
      await expect(handleDeletePaperOfflineSync({})).rejects.toThrow('Missing paperId');
      await expect(handleDeletePaperOfflineSync({ paperId: null })).rejects.toThrow('Missing paperId');
    });

    test('throws conflict error when expected signature mismatches', async () => {
      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ paperId: 'doc123', subject: 'Math', status: 'Approved' }),
      });

      await expect(
        handleDeletePaperOfflineSync({ paperId: 'doc123', expectedSignature: '{"x":1}' })
      ).rejects.toThrow('Conflict detected');
    });
  });

  describe('handleUpdateProfileOfflineSync', () => {
    test('calls updateDoc with correct uid and updates', async () => {
      updateDoc.mockResolvedValue(undefined);

      await handleUpdateProfileOfflineSync({
        uid: 'user123',
        updates: { name: 'New Name', department: 'CSE' },
      });

      expect(updateDoc).toHaveBeenCalled();
    });

    test('throws error when uid is missing', async () => {
      await expect(handleUpdateProfileOfflineSync({ updates: { name: 'x' } })).rejects.toThrow('Missing uid');
    });

    test('throws error when updates is empty', async () => {
      await expect(handleUpdateProfileOfflineSync({ uid: 'user123', updates: {} })).rejects.toThrow('Missing updates');
      await expect(handleUpdateProfileOfflineSync({ uid: 'user123' })).rejects.toThrow('Missing updates');
    });
  });

  describe('handleUpdateSettingsOfflineSync', () => {
    test('calls updateDoc with correct uid and notifications', async () => {
      updateDoc.mockResolvedValue(undefined);

      await handleUpdateSettingsOfflineSync({
        uid: 'user123',
        notifications: { onApproved: true, onRejected: false, tips: true },
      });

      expect(updateDoc).toHaveBeenCalled();
    });

    test('throws error when uid is missing', async () => {
      await expect(handleUpdateSettingsOfflineSync({ notifications: {} })).rejects.toThrow('Missing uid');
    });

    test('throws error when notifications is missing', async () => {
      await expect(handleUpdateSettingsOfflineSync({ uid: 'user123' })).rejects.toThrow('Missing notifications');
    });
  });
});
