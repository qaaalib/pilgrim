import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '../src/store/authStore';
import { useNetworkStatus } from '../src/hooks/useNetworkStatus';
import { useScannerStore } from '../src/store/scannerStore';

export default function RootLayout() {
  const loadAuth = useAuthStore((state) => state.loadAuth);
  const loadOfflineQueue = useScannerStore((state) => state.loadOfflineQueue);
  
  // Initialize network monitoring
  useNetworkStatus();

  useEffect(() => {
    loadAuth();
    loadOfflineQueue();
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#1a5f4a' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
          contentStyle: { backgroundColor: '#f5f5f5' },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Login', headerShown: false }} />
        <Stack.Screen name="scanner/select-checkpoint" options={{ title: 'Select Checkpoint' }} />
        <Stack.Screen name="scanner/scan" options={{ title: 'Scan Pilgrims' }} />
        <Stack.Screen name="admin/dashboard" options={{ title: 'Dashboard' }} />
        <Stack.Screen name="admin/pilgrims" options={{ title: 'Pilgrims' }} />
        <Stack.Screen name="admin/groups" options={{ title: 'Groups' }} />
        <Stack.Screen name="admin/checkpoints" options={{ title: 'Checkpoints' }} />
        <Stack.Screen name="admin/scans" options={{ title: 'Scan Events' }} />
        <Stack.Screen name="admin/search" options={{ title: 'Search Pilgrim' }} />
        <Stack.Screen name="admin/pilgrim-form" options={{ title: 'Pilgrim Form' }} />
        <Stack.Screen name="admin/pilgrim-profile" options={{ title: 'Pilgrim Profile' }} />
        <Stack.Screen name="admin/mrz-scan" options={{ title: 'Scan Passport' }} />
        <Stack.Screen name="scanner/batch-scan" options={{ title: 'Batch Scan' }} />
      </Stack>
    </>
  );
}
