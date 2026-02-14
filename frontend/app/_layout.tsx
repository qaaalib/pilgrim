import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { useAuthStore } from '../src/store/authStore';
import { useNetworkStatus } from '../src/hooks/useNetworkStatus';
import { useScannerStore } from '../src/store/scannerStore';

export default function RootLayout() {
  const loadAuth = useAuthStore((state) => state.loadAuth);
  const loadOfflineQueue = useScannerStore((state) => state.loadOfflineQueue);
  const [isReady, setIsReady] = useState(false);
  
  // Load fonts using useFonts hook - loads from local assets
  const [fontsLoaded] = useFonts({
    'Ionicons': require('../assets/fonts/Ionicons.ttf'),
  });
  
  // Initialize network monitoring
  useNetworkStatus();

  useEffect(() => {
    async function prepare() {
      try {
        // For web, inject font CSS from CDN
        if (Platform.OS === 'web') {
          // Use the react-native-vector-icons font which matches expo vector-icons
          const fontUrl = 'https://unpkg.com/react-native-vector-icons@10.2.0/Fonts/Ionicons.ttf';
          
          // Create style element for font-face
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
          try {
            const fontFace = new FontFace('Ionicons', `url(${fontUrl})`);
            await fontFace.load();
            (document.fonts as any).add(fontFace);
            console.log('Ionicons font loaded successfully');
          } catch (fontError) {
            console.warn('Font loading via FontFace API failed, using CSS fallback:', fontError);
          }
        }
        
        loadAuth();
        loadOfflineQueue();
      } catch (e) {
        console.warn('Initialization error:', e);
      } finally {
        setIsReady(true);
      }
    }
    
    prepare();
  }, []);

  if (!fontsLoaded || !isReady) {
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
