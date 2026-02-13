import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, Platform } from 'react-native';
import * as Font from 'expo-font';
import { useAuthStore } from '../src/store/authStore';
import { useNetworkStatus } from '../src/hooks/useNetworkStatus';
import { useScannerStore } from '../src/store/scannerStore';

export default function RootLayout() {
  const loadAuth = useAuthStore((state) => state.loadAuth);
  const loadOfflineQueue = useScannerStore((state) => state.loadOfflineQueue);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  
  // Initialize network monitoring
  useNetworkStatus();

  useEffect(() => {
    async function prepare() {
      try {
        // For web, inject font CSS directly
        if (Platform.OS === 'web') {
          const fontUrl = 'https://unpkg.com/@expo/vector-icons@14.0.4/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf';
          const style = document.createElement('style');
          style.textContent = `
            @font-face {
              font-family: 'Ionicons';
              src: url('${fontUrl}') format('truetype');
              font-weight: normal;
              font-style: normal;
            }
          `;
          document.head.appendChild(style);
          
          // Preload the font
          const link = document.createElement('link');
          link.rel = 'preload';
          link.href = fontUrl;
          link.as = 'font';
          link.type = 'font/ttf';
          link.crossOrigin = 'anonymous';
          document.head.appendChild(link);
        }
        
        // Load Ionicons font for native
        await Font.loadAsync({
          'Ionicons': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'),
        });
      } catch (e) {
        console.warn('Font loading error:', e);
      } finally {
        setFontsLoaded(true);
      }
      
      loadAuth();
      loadOfflineQueue();
    }
    
    prepare();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a5f4a' }}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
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
    </View>
  );
}
