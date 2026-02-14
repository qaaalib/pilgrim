import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Share,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/Icon';
import * as api from '../../src/services/api';
import type { ScanEvent, Checkpoint } from '../../src/types';

export default function ScansScreen() {
  const [scans, setScans] = useState<ScanEvent[]>([]);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [scansData, checkpointsData] = await Promise.all([
        api.getScans({ limit: 500 }),
        api.getCheckpoints(),
      ]);
      setScans(scansData);
      setCheckpoints(checkpointsData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const loadFilteredScans = async (checkpointId: string | null) => {
    setIsLoading(true);
    try {
      const params: any = { limit: 500 };
      if (checkpointId) {
        params.checkpoint_id = checkpointId;
      }
      const data = await api.getScans(params);
      setScans(data);
    } catch (error) {
      console.error('Failed to load scans:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterChange = (checkpointId: string | null) => {
    setSelectedCheckpoint(checkpointId);
    loadFilteredScans(checkpointId);
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const csvContent = await api.exportScansCSV(selectedCheckpoint || undefined);
      
      if (Platform.OS === 'web') {
        // Web: Create download link
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'scan_events.csv';
        a.click();
        URL.revokeObjectURL(url);
      } else {
        // Mobile: Share
        await Share.share({
          message: csvContent,
          title: 'Scan Events Export',
        });
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export CSV');
    } finally {
      setIsExporting(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const renderScan = ({ item }: { item: ScanEvent }) => (
    <View style={styles.scanCard}>
      <View style={[
        styles.statusIndicator,
        item.status === 'scanned' ? styles.statusScanned : styles.statusException
      ]} />
      <View style={styles.scanInfo}>
        <Text style={styles.pilgrimName}>{item.pilgrim_name || 'Unknown'}</Text>
        <Text style={styles.checkpointName}>{item.checkpoint_name}</Text>
        <Text style={styles.timestamp}>{formatTimestamp(item.timestamp)}</Text>
        {item.exception_type && (
          <View style={styles.exceptionBadge}>
            <Text style={styles.exceptionText}>{item.exception_type.replace('_', ' ')}</Text>
          </View>
        )}
      </View>
      <View style={styles.scanMeta}>
        {item.offline_synced && (
          <View style={styles.syncBadge}>
            <Ionicons name="cloud-done" size={12} color="#4caf50" />
          </View>
        )}
        <Text style={styles.scannerName}>{item.scanner_name}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        {/* Filter Bar */}
        <View style={styles.filterBar}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={[{ id: null, name: 'All' }, ...checkpoints]}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  (item.id === selectedCheckpoint) && styles.filterChipActive
                ]}
                onPress={() => handleFilterChange(item.id)}
              >
                <Text style={[
                  styles.filterChipText,
                  (item.id === selectedCheckpoint) && styles.filterChipTextActive
                ]}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id || 'all'}
            contentContainerStyle={styles.filterContent}
          />
        </View>

        {/* Export Button */}
        <TouchableOpacity
          style={styles.exportButton}
          onPress={handleExportCSV}
          disabled={isExporting}
        >
          {isExporting ? (
            <ActivityIndicator size="small" color="#1a5f4a" />
          ) : (
            <>
              <Ionicons name="download-outline" size={18} color="#1a5f4a" />
              <Text style={styles.exportText}>Export CSV</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{scans.length}</Text>
            <Text style={styles.statLabel}>Total Scans</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {scans.filter(s => s.status === 'scanned').length}
            </Text>
            <Text style={styles.statLabel}>Successful</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {scans.filter(s => s.status === 'exception').length}
            </Text>
            <Text style={styles.statLabel}>Exceptions</Text>
          </View>
        </View>

        {/* Scan List */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1a5f4a" />
          </View>
        ) : (
          <FlatList
            data={scans}
            renderItem={renderScan}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />
            }
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="qr-code-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No scan events yet</Text>
              </View>
            }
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
  },
  filterBar: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  filterContent: {
    padding: 12,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#1a5f4a',
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8f5e9',
    margin: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
  },
  exportText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#1a5f4a',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  statItem: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
  },
  scanCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  statusIndicator: {
    width: 4,
    borderRadius: 2,
    marginRight: 12,
  },
  statusScanned: {
    backgroundColor: '#4caf50',
  },
  statusException: {
    backgroundColor: '#f44336',
  },
  scanInfo: {
    flex: 1,
  },
  pilgrimName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  checkpointName: {
    fontSize: 13,
    color: '#1a5f4a',
    marginTop: 2,
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  exceptionBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffebee',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 6,
  },
  exceptionText: {
    fontSize: 11,
    color: '#f44336',
    textTransform: 'capitalize',
  },
  scanMeta: {
    alignItems: 'flex-end',
  },
  syncBadge: {
    marginBottom: 4,
  },
  scannerName: {
    fontSize: 12,
    color: '#999',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
  },
});
