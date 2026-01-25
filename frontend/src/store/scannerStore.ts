import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import type { Checkpoint, OfflineScan, Pilgrim } from '../types';
import * as api from '../services/api';
import uuid from 'react-native-uuid';

const OFFLINE_QUEUE_KEY = 'offline_scan_queue';

interface ScannerState {
  selectedCheckpoint: Checkpoint | null;
  checkpoints: Checkpoint[];
  offlineQueue: OfflineScan[];
  isOnline: boolean;
  isSyncing: boolean;
  lastScannedPilgrim: Pilgrim | null;
  isDuplicate: boolean;
  showExceptionModal: boolean;
  pendingPilgrimId: string | null;
  
  setSelectedCheckpoint: (checkpoint: Checkpoint | null) => void;
  loadCheckpoints: () => Promise<void>;
  loadOfflineQueue: () => Promise<void>;
  addToOfflineQueue: (scan: Omit<OfflineScan, 'offline_id'>) => Promise<void>;
  syncOfflineQueue: () => Promise<void>;
  setIsOnline: (online: boolean) => void;
  processScan: (qrCode: string) => Promise<{ success: boolean; isDuplicate: boolean; pilgrim?: Pilgrim; error?: string }>;
  submitException: (type: string) => Promise<void>;
  setShowExceptionModal: (show: boolean) => void;
  clearLastScan: () => void;
}

export const useScannerStore = create<ScannerState>((set, get) => ({
  selectedCheckpoint: null,
  checkpoints: [],
  offlineQueue: [],
  isOnline: true,
  isSyncing: false,
  lastScannedPilgrim: null,
  isDuplicate: false,
  showExceptionModal: false,
  pendingPilgrimId: null,

  setSelectedCheckpoint: (checkpoint) => set({ selectedCheckpoint: checkpoint }),

  loadCheckpoints: async () => {
    try {
      const checkpoints = await api.getCheckpoints();
      set({ checkpoints });
    } catch (error) {
      console.error('Failed to load checkpoints:', error);
    }
  },

  loadOfflineQueue: async () => {
    try {
      const queueStr = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      if (queueStr) {
        const queue = JSON.parse(queueStr) as OfflineScan[];
        set({ offlineQueue: queue });
      }
    } catch (error) {
      console.error('Failed to load offline queue:', error);
    }
  },

  addToOfflineQueue: async (scan) => {
    const offlineScan: OfflineScan = {
      ...scan,
      offline_id: String(uuid.v4()),
    };
    const { offlineQueue } = get();
    const newQueue = [...offlineQueue, offlineScan];
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(newQueue));
    set({ offlineQueue: newQueue });
  },

  syncOfflineQueue: async () => {
    const { offlineQueue, isOnline, isSyncing } = get();
    if (!isOnline || isSyncing || offlineQueue.length === 0) return;

    set({ isSyncing: true });
    try {
      const result = await api.bulkSyncScans(offlineQueue);
      if (result.synced > 0) {
        // Clear synced items
        await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, '[]');
        set({ offlineQueue: [] });
      }
    } catch (error) {
      console.error('Failed to sync offline queue:', error);
    } finally {
      set({ isSyncing: false });
    }
  },

  setIsOnline: (online) => {
    set({ isOnline: online });
    if (online) {
      get().syncOfflineQueue();
    }
  },

  processScan: async (qrCode: string) => {
    const { selectedCheckpoint, isOnline } = get();
    if (!selectedCheckpoint) {
      return { success: false, isDuplicate: false, error: 'No checkpoint selected' };
    }

    try {
      // Try to get pilgrim info
      let pilgrim: Pilgrim | undefined;
      try {
        pilgrim = await api.getPilgrimByQR(qrCode);
      } catch (error) {
        return { success: false, isDuplicate: false, error: 'Pilgrim not found' };
      }

      // Check for duplicate
      let isDuplicate = false;
      if (isOnline) {
        try {
          const dupCheck = await api.checkDuplicate(pilgrim.id, selectedCheckpoint.id);
          isDuplicate = dupCheck.is_duplicate;
        } catch (error) {
          console.log('Duplicate check failed, proceeding anyway');
        }
      }

      // Submit scan
      const scanData = {
        pilgrim_id: pilgrim.id,
        checkpoint_id: selectedCheckpoint.id,
        status: 'scanned' as const,
        timestamp: new Date().toISOString(),
      };

      if (isOnline) {
        try {
          await api.createScan(scanData);
        } catch (error) {
          // If online submit fails, add to offline queue
          await get().addToOfflineQueue(scanData);
        }
      } else {
        await get().addToOfflineQueue(scanData);
      }

      set({ 
        lastScannedPilgrim: pilgrim, 
        isDuplicate,
        pendingPilgrimId: pilgrim.id 
      });
      return { success: true, isDuplicate, pilgrim };
    } catch (error: any) {
      return { success: false, isDuplicate: false, error: error.message || 'Scan failed' };
    }
  },

  submitException: async (type: string) => {
    const { selectedCheckpoint, pendingPilgrimId, isOnline } = get();
    if (!selectedCheckpoint || !pendingPilgrimId) return;

    const scanData = {
      pilgrim_id: pendingPilgrimId,
      checkpoint_id: selectedCheckpoint.id,
      status: 'exception' as const,
      exception_type: type,
      timestamp: new Date().toISOString(),
    };

    if (isOnline) {
      try {
        await api.createScan(scanData);
      } catch (error) {
        await get().addToOfflineQueue(scanData);
      }
    } else {
      await get().addToOfflineQueue(scanData);
    }

    set({ showExceptionModal: false, pendingPilgrimId: null });
  },

  setShowExceptionModal: (show) => set({ showExceptionModal: show }),

  clearLastScan: () => set({ lastScannedPilgrim: null, isDuplicate: false }),
}));
