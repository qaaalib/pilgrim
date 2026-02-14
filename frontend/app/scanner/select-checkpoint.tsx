import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useScannerStore } from '../../src/store/scannerStore';
import { useAuthStore } from '../../src/store/authStore';
import { Icon } from '../../src/components/Icon';
import type { Checkpoint } from '../../src/types';

export default function SelectCheckpointScreen() {
  const router = useRouter();
  const { checkpoints, loadCheckpoints, setSelectedCheckpoint, offlineQueue, isOnline } = useScannerStore();
  const { user, logout } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    await loadCheckpoints();
    setIsLoading(false);
  };

  const handleSelectCheckpoint = (checkpoint: Checkpoint) => {
    setSelectedCheckpoint(checkpoint);
    router.push('/scanner/scan');
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const renderCheckpoint = ({ item }: { item: Checkpoint }) => (
    <TouchableOpacity
      style={styles.checkpointCard}
      onPress={() => handleSelectCheckpoint(item)}
    >
      <View style={styles.checkpointIcon}>
        <Ionicons 
          name={getCheckpointIcon(item.type)} 
          size={28} 
          color="#1a5f4a" 
        />
      </View>
      <View style={styles.checkpointInfo}>
        <Text style={styles.checkpointName}>{item.name}</Text>
        <Text style={styles.checkpointType}>{item.type}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color="#999" />
    </TouchableOpacity>
  );

  const getCheckpointIcon = (type: string) => {
    switch (type) {
      case 'departure':
        return 'airplane-outline';
      case 'arrival':
        return 'airplane';
      case 'accommodation':
        return 'bed-outline';
      case 'religious':
        return 'heart-outline';
      default:
        return 'location-outline';
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={20} color="#fff" />
            </View>
            <View>
              <Text style={styles.userName}>{user?.name}</Text>
              <Text style={styles.userRole}>Scanner</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#ff5252" />
          </TouchableOpacity>
        </View>

        {/* Status Bar */}
        <View style={styles.statusBar}>
          <View style={[styles.statusIndicator, isOnline ? styles.online : styles.offline]}>
            <Ionicons 
              name={isOnline ? 'cloud-done-outline' : 'cloud-offline-outline'} 
              size={16} 
              color={isOnline ? '#4caf50' : '#ff9800'} 
            />
            <Text style={[styles.statusText, isOnline ? styles.onlineText : styles.offlineText]}>
              {isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
          {offlineQueue.length > 0 && (
            <View style={styles.queueBadge}>
              <Ionicons name="sync-outline" size={14} color="#fff" />
              <Text style={styles.queueText}>{offlineQueue.length} pending</Text>
            </View>
          )}
        </View>

        {/* Scan Mode Selection */}
        <View style={styles.modeSelection}>
          <Text style={styles.sectionTitle}>Scan Mode</Text>
          <View style={styles.modeButtons}>
            <TouchableOpacity
              style={styles.modeButton}
              onPress={() => {
                if (checkpoints.length > 0) {
                  setSelectedCheckpoint(checkpoints[0]);
                  router.push('/scanner/scan');
                }
              }}
            >
              <Ionicons name="scan-outline" size={24} color="#1a5f4a" />
              <Text style={styles.modeButtonText}>Single Scan</Text>
              <Text style={styles.modeButtonDesc}>One pilgrim at a time</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, styles.batchModeButton]}
              onPress={() => {
                if (checkpoints.length > 0) {
                  setSelectedCheckpoint(checkpoints[0]);
                  router.push('/scanner/batch-scan');
                }
              }}
            >
              <Ionicons name="people" size={24} color="#ff9800" />
              <Text style={styles.modeButtonText}>Batch Scan</Text>
              <Text style={styles.modeButtonDesc}>Groups of 50-200</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Checkpoint List */}
        <Text style={styles.sectionTitle}>Select Checkpoint</Text>
        
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1a5f4a" />
          </View>
        ) : (
          <FlatList
            data={checkpoints}
            renderItem={renderCheckpoint}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a5f4a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  userRole: {
    fontSize: 13,
    color: '#666',
  },
  logoutButton: {
    padding: 8,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  online: {
    backgroundColor: '#e8f5e9',
  },
  offline: {
    backgroundColor: '#fff3e0',
  },
  statusText: {
    marginLeft: 4,
    fontSize: 13,
    fontWeight: '500',
  },
  onlineText: {
    color: '#4caf50',
  },
  offlineText: {
    color: '#ff9800',
  },
  queueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ff9800',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  queueText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  modeSelection: {
    marginBottom: 20,
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modeButton: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1a5f4a',
  },
  batchModeButton: {
    borderColor: '#ff9800',
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 8,
  },
  modeButtonDesc: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 20,
  },
  checkpointCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  checkpointIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e8f5e9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  checkpointInfo: {
    flex: 1,
  },
  checkpointName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  checkpointType: {
    fontSize: 13,
    color: '#666',
    textTransform: 'capitalize',
  },
});
