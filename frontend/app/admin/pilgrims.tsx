import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/Icon';
import * as api from '../../src/services/api';
import { QRDisplay } from '../../src/components/QRDisplay';
import { PrintBadge, BulkPrintBadges } from '../../src/components/PrintBadge';
import type { Pilgrim, Group } from '../../src/types';

export default function PilgrimsScreen() {
  const router = useRouter();
  const { groupId, groupName } = useLocalSearchParams<{ groupId?: string; groupName?: string }>();
  const { width } = useWindowDimensions();
  
  // Responsive breakpoints
  const isLargeScreen = width > 768;
  const containerMaxWidth = isLargeScreen ? 900 : '100%';
  
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(groupId || null);
  const [selectedPilgrim, setSelectedPilgrim] = useState<Pilgrim | null>(null);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showBulkPrintModal, setShowBulkPrintModal] = useState(false);

  useEffect(() => {
    // If groupId is passed from Groups page, set it
    if (groupId) {
      setSelectedGroupId(groupId);
    }
    loadData();
  }, [groupId]);

  const loadData = async () => {
    try {
      const [pilgrimsData, groupsData] = await Promise.all([
        api.getPilgrims(groupId || undefined),
        api.getGroups(),
      ]);
      setPilgrims(pilgrimsData);
      setGroups(groupsData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const handleSearch = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getPilgrims(
        selectedGroupId || undefined,
        searchQuery || undefined
      );
      setPilgrims(data);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, selectedGroupId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedGroupId]);

  const handleDelete = async (pilgrim: Pilgrim) => {
    if (Platform.OS === 'web') {
      // Use browser confirm for web
      const confirmed = window.confirm(`Are you sure you want to delete ${pilgrim.full_name}?`);
      if (confirmed) {
        try {
          await api.deletePilgrim(pilgrim.id);
          loadData();
        } catch (error) {
          window.alert('Failed to delete pilgrim');
        }
      }
    } else {
      // Use Alert for native
      Alert.alert(
        'Delete Pilgrim',
        `Are you sure you want to delete ${pilgrim.full_name}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await api.deletePilgrim(pilgrim.id);
                loadData();
              } catch (error) {
                Alert.alert('Error', 'Failed to delete pilgrim');
              }
            },
          },
        ]
      );
    }
  };

  const showQR = (pilgrim: Pilgrim) => {
    setSelectedPilgrim(pilgrim);
    setShowQRModal(true);
  };

  const viewProfile = (pilgrim: Pilgrim) => {
    router.push({ pathname: '/admin/pilgrim-profile', params: { id: pilgrim.id } });
  };

  const showPrint = (pilgrim: Pilgrim) => {
    setSelectedPilgrim(pilgrim);
    setShowPrintModal(true);
  };

  const renderPilgrim = ({ item }: { item: Pilgrim }) => (
    <View style={[styles.pilgrimCard, isLargeScreen && styles.pilgrimCardLarge]}>
      <TouchableOpacity style={styles.pilgrimInfo} onPress={() => viewProfile(item)}>
        <View style={styles.pilgrimHeader}>
          <Text style={styles.pilgrimName}>{item.full_name}</Text>
          {item.assistance_needed && (
            <View style={styles.assistanceBadge}>
              <Ionicons name="accessibility" size={14} color="#ff5722" />
            </View>
          )}
        </View>
        <Text style={styles.pilgrimDetails}>
          {item.passport_number} • {item.nationality}
        </Text>
        {item.group_name && !groupId && (
          <Text style={styles.groupNameText}>{item.group_name}</Text>
        )}
      </TouchableOpacity>
      <View style={styles.pilgrimActions}>
        <TouchableOpacity style={styles.actionButton} onPress={() => viewProfile(item)}>
          <Ionicons name="eye-outline" size={20} color="#666" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => showQR(item)}>
          <Ionicons name="qr-code" size={20} color="#1a5f4a" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => showPrint(item)}>
          <Ionicons name="print-outline" size={20} color="#9c27b0" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push({ pathname: '/admin/pilgrim-form', params: { id: item.id } })}
        >
          <Ionicons name="pencil" size={20} color="#2196f3" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => handleDelete(item)}>
          <Ionicons name="trash" size={20} color="#f44336" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={[styles.container, isLargeScreen && { alignItems: 'center' }]}>
        <View style={[styles.contentWrapper, { maxWidth: containerMaxWidth }]}>
          {/* Group Header if filtering by group */}
          {groupName && (
            <View style={styles.groupHeader}>
              <TouchableOpacity onPress={() => router.back()} style={styles.backLink}>
                <Ionicons name="arrow-back" size={20} color="#1a5f4a" />
              </TouchableOpacity>
              <Text style={styles.groupHeaderText}>{groupName}</Text>
              <Text style={styles.groupHeaderCount}>{pilgrims.length} pilgrims</Text>
            </View>
          )}
          
          {/* Search and Filter */}
          <View style={styles.searchContainer}>
            <View style={[styles.searchInputWrapper, isLargeScreen && { maxWidth: 500 }]}>
              <Ionicons name="search" size={20} color="#999" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name or passport..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
          </View>

          {/* Group Filter */}
          <View style={styles.filterContainer}>
            <TouchableOpacity
              style={[styles.filterChip, !selectedGroupId && styles.filterChipActive]}
              onPress={() => setSelectedGroupId(null)}
            >
              <Text style={[styles.filterChipText, !selectedGroupId && styles.filterChipTextActive]}>
                All
              </Text>
            </TouchableOpacity>
            {groups.map((group) => (
              <TouchableOpacity
                key={group.id}
                style={[styles.filterChip, selectedGroupId === group.id && styles.filterChipActive]}
                onPress={() => setSelectedGroupId(group.id)}
              >
                <Text style={[styles.filterChipText, selectedGroupId === group.id && styles.filterChipTextActive]}>
                  {group.name}
                </Text>
              </TouchableOpacity>
            ))}
            {/* Print All Button */}
            <TouchableOpacity
              style={styles.printAllChip}
              onPress={() => setShowBulkPrintModal(true)}
            >
              <Ionicons name="print-outline" size={16} color="#fff" />
              <Text style={styles.printAllChipText}>Print All</Text>
            </TouchableOpacity>
          </View>

          {/* Pilgrim List */}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#1a5f4a" />
            </View>
          ) : (
            <FlatList
              data={pilgrims}
              renderItem={renderPilgrim}
              keyExtractor={(item) => item.id}
              numColumns={isLargeScreen ? 2 : 1}
              key={isLargeScreen ? 'large' : 'small'}
              columnWrapperStyle={isLargeScreen ? styles.columnWrapper : undefined}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />
              }
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="people-outline" size={64} color="#ccc" />
                  <Text style={styles.emptyText}>No pilgrims found</Text>
                </View>
              }
            />
          )}

          {/* Action Buttons */}
          <View style={styles.fabContainer}>
            <TouchableOpacity
              style={styles.scanPassportButton}
              onPress={() => router.push('/admin/mrz-scan')}
            >
              <Ionicons name="card-outline" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => router.push('/admin/pilgrim-form')}
            >
              <Ionicons name="add" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* QR Modal */}
        <Modal
          visible={showQRModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowQRModal(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowQRModal(false)}
          >
            <View style={styles.qrModalContent}>
              <Text style={styles.qrModalTitle}>{selectedPilgrim?.full_name}</Text>
              <Text style={styles.qrModalSubtitle}>{selectedPilgrim?.passport_number}</Text>
              {selectedPilgrim && (
                <QRDisplay value={selectedPilgrim.qr_code_value} size={200} />
              )}
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowQRModal(false)}
              >
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Print Badge Modal */}
        <PrintBadge
          pilgrim={selectedPilgrim}
          visible={showPrintModal}
          onClose={() => setShowPrintModal(false)}
        />

        {/* Bulk Print Modal */}
        <BulkPrintBadges
          pilgrims={pilgrims}
          visible={showBulkPrintModal}
          onClose={() => setShowBulkPrintModal(false)}
        />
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
  contentWrapper: {
    flex: 1,
    width: '100%',
  },
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchInput: {
    flex: 1,
    height: 48,
    marginLeft: 8,
    fontSize: 16,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexWrap: 'wrap',
  },
  columnWrapper: {
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  filterChipActive: {
    backgroundColor: '#1a5f4a',
    borderColor: '#1a5f4a',
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
  },
  filterChipTextActive: {
    color: '#fff',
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
  pilgrimCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  pilgrimInfo: {
    flex: 1,
  },
  pilgrimHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pilgrimName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  assistanceBadge: {
    marginLeft: 8,
    backgroundColor: '#fff3e0',
    padding: 4,
    borderRadius: 12,
  },
  pilgrimDetails: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  groupNameText: {
    fontSize: 12,
    color: '#1a5f4a',
    marginTop: 4,
    fontWeight: '500',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    padding: 12,
    paddingHorizontal: 16,
  },
  backLink: {
    marginRight: 12,
  },
  groupHeaderText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a5f4a',
    flex: 1,
  },
  groupHeaderCount: {
    fontSize: 13,
    color: '#666',
  },
  pilgrimActions: {
    flexDirection: 'row',
  },
  actionButton: {
    padding: 8,
    marginLeft: 2,
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    alignItems: 'center',
    gap: 12,
  },
  scanPassportButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ff9800',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  addButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1a5f4a',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    width: '85%',
  },
  qrModalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  qrModalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  closeButton: {
    marginTop: 20,
    paddingHorizontal: 32,
    paddingVertical: 12,
    backgroundColor: '#1a5f4a',
    borderRadius: 8,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  pilgrimCardLarge: {
    width: '48%',
    marginHorizontal: '1%',
  },
  printAllChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#9c27b0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginLeft: 8,
    gap: 4,
  },
  printAllChipText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
