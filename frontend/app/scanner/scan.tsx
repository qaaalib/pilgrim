import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Vibration,
  Platform,
  Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useScannerStore } from '../../src/store/scannerStore';
import { Icon } from '../../src/components/Icon';
import type { Pilgrim } from '../../src/types';

export default function ScanScreen() {
  const router = useRouter();
  const {
    selectedCheckpoint,
    processScan,
    offlineQueue,
    isOnline,
    lastScannedPilgrim,
    isDuplicate,
    showExceptionModal,
    setShowExceptionModal,
    submitException,
    clearLastScan,
  } = useScannerStore();

  const [permission, requestPermission] = useCameraPermissions();
  const [isScanning, setIsScanning] = useState(true);
  const [scanResult, setScanResult] = useState<{
    type: 'success' | 'error' | 'duplicate';
    message: string;
    pilgrim?: Pilgrim;
  } | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const lastScannedCode = useRef<string | null>(null);
  const scanTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!selectedCheckpoint) {
      router.replace('/scanner/select-checkpoint');
    }
    loadSound();
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
      if (scanTimeoutRef.current) {
        clearTimeout(scanTimeoutRef.current);
      }
    };
  }, []);

  const loadSound = async () => {
    try {
      // Configure audio mode for proper playback
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });
      
      // Use a reliable beep sound from a public CDN
      const { sound: beepSound } = await Audio.Sound.createAsync(
        { uri: 'https://cdn.freesound.org/previews/352/352659_5121236-lq.mp3' },
        { shouldPlay: false, volume: 1.0 }
      );
      setSound(beepSound);
    } catch (error) {
      console.log('Sound loading failed:', error);
    }
  };

  const playFeedback = async (success: boolean) => {
    // Haptic feedback - works on mobile
    if (Platform.OS !== 'web') {
      try {
        if (success) {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        // Also add vibration as backup
        Vibration.vibrate(success ? 100 : [0, 100, 50, 100]);
      } catch (hapticError) {
        console.log('Haptic feedback failed:', hapticError);
        // Fallback to basic vibration
        Vibration.vibrate(success ? 100 : [0, 100, 50, 100]);
      }
    }

    // Sound feedback
    if (sound) {
      try {
        await sound.setPositionAsync(0);
        await sound.playAsync();
      } catch (error) {
        console.log('Sound play failed:', error);
      }
    }
  };
      }
    }

    // Sound feedback
    if (sound) {
      try {
        await sound.replayAsync();
      } catch (error) {
        console.log('Sound play failed:', error);
      }
    }
  };

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    // Prevent rapid rescans of same code
    if (!isScanning || data === lastScannedCode.current) {
      return;
    }

    setIsScanning(false);
    lastScannedCode.current = data;

    const result = await processScan(data);

    if (result.success) {
      await playFeedback(true);
      if (result.isDuplicate) {
        setScanResult({
          type: 'duplicate',
          message: 'Already scanned at this checkpoint',
          pilgrim: result.pilgrim,
        });
      } else {
        setScanResult({
          type: 'success',
          message: 'Scan successful',
          pilgrim: result.pilgrim,
        });
      }
    } else {
      await playFeedback(false);
      setScanResult({
        type: 'error',
        message: result.error || 'Scan failed',
      });
    }

    // Auto-resume scanning after delay
    scanTimeoutRef.current = setTimeout(() => {
      setScanResult(null);
      lastScannedCode.current = null;
      setIsScanning(true);
    }, 1500);
  };

  const handleException = () => {
    setShowExceptionModal(true);
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
    }
  };

  const handleSubmitException = async (type: string) => {
    await submitException(type);
    setScanResult(null);
    lastScannedCode.current = null;
    setIsScanning(true);
  };

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <Text>Requesting camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="camera-outline" size={64} color="#999" />
        <Text style={styles.permissionText}>Camera access is required to scan QR codes</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        {/* Status Header */}
        <View style={styles.header}>
          <View style={styles.checkpointBadge}>
            <Ionicons name="location" size={16} color="#fff" />
            <Text style={styles.checkpointName}>{selectedCheckpoint?.name}</Text>
          </View>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, isOnline ? styles.onlineDot : styles.offlineDot]} />
            <Text style={styles.statusText}>{isOnline ? 'Online' : 'Offline'}</Text>
            {offlineQueue.length > 0 && (
              <View style={styles.queueBadge}>
                <Text style={styles.queueText}>{offlineQueue.length}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Camera View */}
        <View style={styles.cameraContainer}>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
            onBarcodeScanned={handleBarCodeScanned}
          >
            {/* Scan Frame Overlay */}
            <View style={styles.overlay}>
              <View style={styles.scanFrame}>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </View>
              <Text style={styles.scanInstruction}>
                {isScanning ? 'Position QR code within frame' : 'Processing...'}
              </Text>
            </View>

            {/* Scan Result Toast */}
            {scanResult && (
              <View
                style={[
                  styles.resultToast,
                  scanResult.type === 'success' && styles.successToast,
                  scanResult.type === 'duplicate' && styles.duplicateToast,
                  scanResult.type === 'error' && styles.errorToast,
                ]}
              >
                <Ionicons
                  name={
                    scanResult.type === 'success'
                      ? 'checkmark-circle'
                      : scanResult.type === 'duplicate'
                      ? 'alert-circle'
                      : 'close-circle'
                  }
                  size={24}
                  color="#fff"
                />
                <View style={styles.resultInfo}>
                  {scanResult.pilgrim && (
                    <Text style={styles.pilgrimName}>{scanResult.pilgrim.full_name}</Text>
                  )}
                  <Text style={styles.resultMessage}>{scanResult.message}</Text>
                </View>
                {scanResult.type === 'success' && (
                  <TouchableOpacity onPress={handleException} style={styles.exceptionButton}>
                    <Ionicons name="warning" size={20} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </CameraView>
        </View>

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#666" />
            <Text style={styles.backButtonText}>Change Checkpoint</Text>
          </TouchableOpacity>
        </View>

        {/* Exception Modal */}
        <Modal
          visible={showExceptionModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowExceptionModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Report Exception</Text>
              {lastScannedPilgrim && (
                <Text style={styles.modalPilgrim}>{lastScannedPilgrim.full_name}</Text>
              )}
              
              <TouchableOpacity
                style={styles.exceptionOption}
                onPress={() => handleSubmitException('not_present')}
              >
                <Ionicons name="person-remove-outline" size={24} color="#f44336" />
                <Text style={styles.exceptionText}>Not Present</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.exceptionOption}
                onPress={() => handleSubmitException('medical_issue')}
              >
                <Ionicons name="medical-outline" size={24} color="#ff9800" />
                <Text style={styles.exceptionText}>Medical Issue</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.exceptionOption}
                onPress={() => handleSubmitException('different_group')}
              >
                <Ionicons name="people-outline" size={24} color="#2196f3" />
                <Text style={styles.exceptionText}>With Another Group</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowExceptionModal(false);
                  setScanResult(null);
                  lastScannedCode.current = null;
                  setIsScanning(true);
                }}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000',
  },
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f5f5f5',
  },
  permissionText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  permissionButton: {
    backgroundColor: '#1a5f4a',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#1a5f4a',
  },
  checkpointBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkpointName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  onlineDot: {
    backgroundColor: '#4caf50',
  },
  offlineDot: {
    backgroundColor: '#ff9800',
  },
  statusText: {
    color: '#fff',
    fontSize: 13,
  },
  queueBadge: {
    backgroundColor: '#ff9800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  queueText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  cameraContainer: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#fff',
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
  },
  scanInstruction: {
    color: '#fff',
    fontSize: 14,
    marginTop: 24,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  resultToast: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  successToast: {
    backgroundColor: '#4caf50',
  },
  duplicateToast: {
    backgroundColor: '#ff9800',
  },
  errorToast: {
    backgroundColor: '#f44336',
  },
  resultInfo: {
    flex: 1,
    marginLeft: 12,
  },
  pilgrimName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultMessage: {
    color: '#fff',
    fontSize: 13,
    opacity: 0.9,
  },
  exceptionButton: {
    padding: 8,
  },
  bottomActions: {
    padding: 16,
    backgroundColor: '#fff',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  backButtonText: {
    marginLeft: 8,
    fontSize: 16,
    color: '#666',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalPilgrim: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
  },
  exceptionOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    marginBottom: 12,
  },
  exceptionText: {
    marginLeft: 16,
    fontSize: 16,
    color: '#333',
  },
  cancelButton: {
    alignItems: 'center',
    padding: 16,
    marginTop: 8,
  },
  cancelText: {
    fontSize: 16,
    color: '#666',
  },
});
