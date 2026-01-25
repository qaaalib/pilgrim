import { useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useScannerStore } from '../store/scannerStore';

export function useNetworkStatus() {
  const setIsOnline = useScannerStore((state) => state.setIsOnline);
  const syncOfflineQueue = useScannerStore((state) => state.syncOfflineQueue);

  useEffect(() => {
    // Check initial status
    NetInfo.fetch().then((state) => {
      setIsOnline(state.isConnected ?? false);
    });

    // Subscribe to network changes
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? false);
      if (state.isConnected) {
        syncOfflineQueue();
      }
    });

    return () => unsubscribe();
  }, [setIsOnline, syncOfflineQueue]);
}
