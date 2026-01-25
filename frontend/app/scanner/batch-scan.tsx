import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  TextInput,
  FlatList,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useScannerStore } from '../../src/store/scannerStore';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../../src/services/api';
import type { Group, Pilgrim, BatchSummary, Checkpoint } from '../../src/types';

export default function BatchScanScreen() {
  const router = useRouter();
  const { selectedCheckpoint, isOnline, offlineQueue, setSelectedCheckpoint } = useScannerStore();

  const [permission, requestPermission] = useCameraPermissions();
  const [groups, setGroups] = useState<Group[]>([]);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [batchLabel, setBatchLabel] = useState('');
  const [isSetupComplete, setIsSetupComplete] = useState(false);
  
  // Batch scan state
  const [scannedPilgrimIds, setScannedPilgrimIds] = useState<Set<string>>(new Set());
  const [scannedPilgrims, setScannedPilgrims] = useState<{id: string; name: string}[]>([]);
  const [expectedCount, setExpectedCount] = useState(0);
  const [lastScanResult, setLastScanResult] = useState<{
    type: 'success' | 'duplicate' | 'error';
    name?: string;
  } | null>(null);
  
  // Summary modal state
  const [showSummary, setShowSummary] = useState(false);
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null);
  const [isMarkingNotPresent, setIsMarkingNotPresent] = useState(false);
  
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const lastScannedCode = useRef<string | null>(null);
  const scanCooldown = useRef(false);

  useEffect(() => {
    loadData();
    loadSound();
    return () => {
      if (sound) sound.unloadAsync();
    };
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [groupsData, checkpointsData] = await Promise.all([
        api.getGroups(),
        api.getCheckpoints(),
      ]);
      setGroups(groupsData);
      setCheckpoints(checkpointsData);
      // If no checkpoint selected and we have checkpoints, auto-select first one
      if (!selectedCheckpoint && checkpointsData.length > 0) {
        setSelectedCheckpoint(checkpointsData[0]);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadGroups = async () => {
    try {
      const data = await api.getGroups();
      setGroups(data);
    } catch (error) {
      console.error('Failed to load groups:', error);
    }
  };

  const loadSound = async () => {
    try {
      const { sound: beepSound } = await Audio.Sound.createAsync(
        { uri: 'https://www.soundjay.com/buttons/beep-01a.mp3' },
        { shouldPlay: false }
      );
      setSound(beepSound);
    } catch (error) {
      console.log('Sound loading failed:', error);
    }
  };

  const playFeedback = async (success: boolean) => {
    if (Platform.OS !== 'web') {
      if (success) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
    }
    if (sound) {
      try {
        await sound.replayAsync();
      } catch (error) {}
    }
  };

  const startBatch = () => {
    if (selectedGroup) {
      setExpectedCount(selectedGroup.expected_count);
    } else {
      // No group selected - scan all pilgrims
      setExpectedCount(0); // Will show total as we scan
    }
    setIsSetupComplete(true);
  };

  const handleBarCodeScanned = useCallback(async ({ data }: { data: string }) => {
    // Prevent rapid rescans - strict cooldown for performance
    if (scanCooldown.current || data === lastScannedCode.current) {
      return;
    }
    
    scanCooldown.current = true;
    lastScannedCode.current = data;
    
    try {
      // Get pilgrim by QR
      const pilgrim = await api.getPilgrimByQR(data);
      
      // Check if already scanned in this batch
      if (scannedPilgrimIds.has(pilgrim.id)) {
        await playFeedback(false);
        setLastScanResult({ type: 'duplicate', name: pilgrim.full_name });
      } else {
        // Check group match if group is selected
        if (selectedGroup && pilgrim.group_id !== selectedGroup.id) {
          await playFeedback(false);
          setLastScanResult({ type: 'error', name: `${pilgrim.full_name} - Wrong group!` });
        } else {
          // Valid scan - submit immediately
          await playFeedback(true);
          
          // Submit scan to server (fire and forget for speed)
          api.createScan({
            pilgrim_id: pilgrim.id,
            checkpoint_id: selectedCheckpoint!.id,
            status: 'scanned',
            batch_label: batchLabel || undefined,
          }).catch(console.error);
          
          // Update local state
          setScannedPilgrimIds(prev => new Set([...prev, pilgrim.id]));
          setScannedPilgrims(prev => [...prev, { id: pilgrim.id, name: pilgrim.full_name }]);
          setLastScanResult({ type: 'success', name: pilgrim.full_name });
        }
      }
    } catch (error) {
      await playFeedback(false);
      setLastScanResult({ type: 'error', name: 'Pilgrim not found' });
    }
    
    // Clear result after short delay, reset cooldown
    setTimeout(() => {
      setLastScanResult(null);
      lastScannedCode.current = null;
      scanCooldown.current = false;
    }, 600); // Fast reset for continuous scanning
  }, [selectedCheckpoint, selectedGroup, batchLabel, scannedPilgrimIds, sound]);

  const finishBatch = async () => {
    try {
      const summary = await api.getBatchSummary({
        checkpoint_id: selectedCheckpoint!.id,
        group_id: selectedGroup?.id,
        batch_label: batchLabel || undefined,
        scanned_pilgrim_ids: Array.from(scannedPilgrimIds),
      });
      setBatchSummary(summary);
      setShowSummary(true);
    } catch (error) {
      console.error('Failed to get batch summary:', error);
      // Still show summary with local data
      setShowSummary(true);
    }
  };

  const markRemainingNotPresent = async () => {
    if (!batchSummary || batchSummary.missing_pilgrims.length === 0) return;
    
    setIsMarkingNotPresent(true);
    try {
      await api.markNotPresent({
        checkpoint_id: selectedCheckpoint!.id,
        pilgrim_ids: batchSummary.missing_pilgrims.map(p => p.id),
        batch_label: batchLabel || undefined,
      });
      router.back();
    } catch (error) {
      console.error('Failed to mark not present:', error);
    } finally {
      setIsMarkingNotPresent(false);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1a5f4a" />
        <Text style={styles.permissionText}>Loading...</Text>
      </View>
    );
  }

  // Setup screen - shown first before camera permission
  if (!isSetupComplete) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ScrollView style={styles.setupContainer}>
          <Text style={styles.setupTitle}>Batch Scan Setup</Text>
          
          {/* Checkpoint Selection */}
          <Text style={styles.sectionLabel}>Select Checkpoint *</Text>
          <View style={styles.groupList}>
            {checkpoints.map(cp => (
              <TouchableOpacity
                key={cp.id}
                style={[styles.groupOption, selectedCheckpoint?.id === cp.id && styles.groupOptionActive]}
                onPress={() => setSelectedCheckpoint(cp)}
              >
                <Text style={[styles.groupOptionText, selectedCheckpoint?.id === cp.id && styles.groupOptionTextActive]}>
                  {cp.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Group Selection */}
          <Text style={styles.sectionLabel}>Select Group (Optional)</Text>
          <View style={styles.groupList}>
            <TouchableOpacity
              style={[styles.groupOption, !selectedGroup && styles.groupOptionActive]}
              onPress={() => setSelectedGroup(null)}
            >
              <Text style={[styles.groupOptionText, !selectedGroup && styles.groupOptionTextActive]}>
                All Pilgrims
              </Text>
            </TouchableOpacity>
            {groups.map(group => (
              <TouchableOpacity
                key={group.id}
                style={[styles.groupOption, selectedGroup?.id === group.id && styles.groupOptionActive]}
                onPress={() => setSelectedGroup(group)}
              >
                <Text style={[styles.groupOptionText, selectedGroup?.id === group.id && styles.groupOptionTextActive]}>
                  {group.name} ({group.expected_count})
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Batch Label */}
          <Text style={styles.sectionLabel}>Bus/Batch Name (Optional)</Text>
          <TextInput
            style={styles.batchInput}
            value={batchLabel}
            onChangeText={setBatchLabel}
            placeholder="e.g., Bus 1, Morning Batch"
            placeholderTextColor="#999"
          />

          {/* Start Button */}
          <TouchableOpacity 
            style={[styles.startButton, !selectedCheckpoint && styles.buttonDisabled]} 
            onPress={() => {
              if (!permission?.granted) {
                requestPermission();
              }
              startBatch();
            }}
            disabled={!selectedCheckpoint}
          >
            <Ionicons name="scan" size={24} color="#fff" />
            <Text style={styles.startButtonText}>Start Batch Scanning</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelButton} onPress={() => router.back()}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Camera permission check - only after setup is complete
  if (!permission?.granted) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="camera-outline" size={64} color="#999" />
        <Text style={styles.permissionText}>Camera access required for batch scanning</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Active batch scanning screen
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        {/* Stats Header */}
        <View style={styles.statsHeader}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{scannedPilgrimIds.size}</Text>
            <Text style={styles.statLabel}>Scanned</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>
              {expectedCount > 0 ? expectedCount - scannedPilgrimIds.size : '—'}
            </Text>
            <Text style={styles.statLabel}>Remaining</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{expectedCount || '—'}</Text>
            <Text style={styles.statLabel}>Expected</Text>
          </View>
        </View>

        {/* Camera View */}
        <View style={styles.cameraContainer}>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarCodeScanned}
          >
            {/* Minimal overlay for speed */}
            <View style={styles.overlay}>
              <View style={styles.scanFrame}>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </View>
            </View>

            {/* Quick feedback toast - positioned at top for visibility */}
            {lastScanResult && (
              <View style={[
                styles.quickToast,
                lastScanResult.type === 'success' && styles.successToast,
                lastScanResult.type === 'duplicate' && styles.duplicateToast,
                lastScanResult.type === 'error' && styles.errorToast,
              ]}>
                <Ionicons
                  name={lastScanResult.type === 'success' ? 'checkmark' : lastScanResult.type === 'duplicate' ? 'copy' : 'close'}
                  size={18}
                  color="#fff"
                />
                <Text style={styles.toastText} numberOfLines={1}>
                  {lastScanResult.name || (lastScanResult.type === 'duplicate' ? 'Duplicate' : 'Error')}
                </Text>
              </View>
            )}
          </CameraView>
        </View>

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <TouchableOpacity style={styles.finishButton} onPress={finishBatch}>
            <Ionicons name="checkmark-done" size={24} color="#fff" />
            <Text style={styles.finishButtonText}>Finish Batch</Text>
          </TouchableOpacity>
        </View>

        {/* Summary Modal */}
        <Modal visible={showSummary} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.summaryModal}>
              <Text style={styles.summaryTitle}>Batch Summary</Text>
              
              <View style={styles.summaryStats}>
                <View style={styles.summaryStatItem}>
                  <Text style={styles.summaryStatNumber}>{scannedPilgrimIds.size}</Text>
                  <Text style={styles.summaryStatLabel}>Scanned</Text>
                </View>
                <View style={styles.summaryStatItem}>
                  <Text style={[styles.summaryStatNumber, { color: '#f44336' }]}>
                    {batchSummary?.missing_count || 0}
                  </Text>
                  <Text style={styles.summaryStatLabel}>Missing</Text>
                </View>
                <View style={styles.summaryStatItem}>
                  <Text style={styles.summaryStatNumber}>
                    {batchSummary?.total_expected || expectedCount}
                  </Text>
                  <Text style={styles.summaryStatLabel}>Expected</Text>
                </View>
              </View>

              {batchSummary && batchSummary.missing_pilgrims.length > 0 && (
                <View style={styles.missingList}>
                  <Text style={styles.missingTitle}>Missing Pilgrims:</Text>
                  <FlatList
                    data={batchSummary.missing_pilgrims.slice(0, 10)}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                      <Text style={styles.missingItem}>
                        {item.full_name} ({item.passport_number})
                      </Text>
                    )}
                    style={{ maxHeight: 150 }}
                  />
                  {batchSummary.missing_pilgrims.length > 10 && (
                    <Text style={styles.moreText}>
                      +{batchSummary.missing_pilgrims.length - 10} more
                    </Text>
                  )}
                </View>
              )}

              <View style={styles.summaryActions}>
                {batchSummary && batchSummary.missing_count > 0 && (
                  <TouchableOpacity
                    style={styles.markNotPresentButton}
                    onPress={markRemainingNotPresent}
                    disabled={isMarkingNotPresent}
                  >
                    <Text style={styles.markNotPresentText}>
                      {isMarkingNotPresent ? 'Marking...' : 'Mark Remaining as Not Present'}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.finishBatchButton}
                  onPress={() => router.back()}
                >
                  <Text style={styles.finishBatchText}>Finish Batch</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#000' },
  container: { flex: 1 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f5f5f5' },
  permissionText: { fontSize: 16, color: '#666', textAlign: 'center', marginTop: 16, marginBottom: 24 },
  permissionButton: { backgroundColor: '#1a5f4a', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  permissionButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  setupContainer: { flex: 1, backgroundColor: '#f5f5f5', padding: 20 },
  setupTitle: { fontSize: 24, fontWeight: 'bold', color: '#333', marginBottom: 8 },
  setupSubtitle: { fontSize: 16, color: '#1a5f4a', marginBottom: 24 },
  sectionLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 12, marginTop: 16 },
  groupList: { flexDirection: 'row', flexWrap: 'wrap' },
  groupOption: { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, marginRight: 8, marginBottom: 8, borderWidth: 1, borderColor: '#e0e0e0' },
  groupOptionActive: { backgroundColor: '#1a5f4a', borderColor: '#1a5f4a' },
  groupOptionText: { fontSize: 14, color: '#333' },
  groupOptionTextActive: { color: '#fff' },
  batchInput: { backgroundColor: '#fff', borderRadius: 8, padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#e0e0e0' },
  startButton: { flexDirection: 'row', backgroundColor: '#1a5f4a', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 32 },
  startButtonText: { color: '#fff', fontSize: 18, fontWeight: '600', marginLeft: 8 },
  buttonDisabled: { opacity: 0.5 },
  cancelButton: { padding: 16, alignItems: 'center', marginTop: 12 },
  cancelButtonText: { color: '#666', fontSize: 16 },
  statsHeader: { flexDirection: 'row', backgroundColor: '#1a5f4a', paddingVertical: 16, paddingHorizontal: 20 },
  statBox: { flex: 1, alignItems: 'center' },
  statNumber: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  statLabel: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.3)' },
  cameraContainer: { flex: 1 },
  camera: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scanFrame: { width: 220, height: 220, position: 'relative' },
  corner: { position: 'absolute', width: 30, height: 30, borderColor: '#fff' },
  topLeft: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  topRight: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  quickToast: { position: 'absolute', top: 40, left: 20, right: 20, flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8 },
  successToast: { backgroundColor: '#4caf50' },
  duplicateToast: { backgroundColor: '#ff9800' },
  errorToast: { backgroundColor: '#f44336' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '500', marginLeft: 8, flex: 1 },
  bottomActions: { padding: 16, backgroundColor: '#fff' },
  finishButton: { flexDirection: 'row', backgroundColor: '#1a5f4a', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  finishButtonText: { color: '#fff', fontSize: 18, fontWeight: '600', marginLeft: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  summaryModal: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%' },
  summaryTitle: { fontSize: 22, fontWeight: 'bold', color: '#333', textAlign: 'center', marginBottom: 20 },
  summaryStats: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 },
  summaryStatItem: { alignItems: 'center' },
  summaryStatNumber: { fontSize: 32, fontWeight: 'bold', color: '#1a5f4a' },
  summaryStatLabel: { fontSize: 14, color: '#666', marginTop: 4 },
  missingList: { backgroundColor: '#fff5f5', padding: 16, borderRadius: 12, marginBottom: 20 },
  missingTitle: { fontSize: 14, fontWeight: '600', color: '#f44336', marginBottom: 8 },
  missingItem: { fontSize: 13, color: '#333', paddingVertical: 4 },
  moreText: { fontSize: 12, color: '#999', fontStyle: 'italic', marginTop: 8 },
  summaryActions: { gap: 12 },
  markNotPresentButton: { backgroundColor: '#ff9800', padding: 14, borderRadius: 8, alignItems: 'center' },
  markNotPresentText: { color: '#fff', fontSize: 16, fontWeight: '500' },
  finishBatchButton: { backgroundColor: '#1a5f4a', padding: 14, borderRadius: 8, alignItems: 'center' },
  finishBatchText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
