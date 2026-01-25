import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../../src/services/api';
import { QRDisplay } from '../../src/components/QRDisplay';
import type { Pilgrim, ScanEvent } from '../../src/types';

export default function PilgrimProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  
  const [pilgrim, setPilgrim] = useState<Pilgrim | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (id) {
      loadPilgrimData();
    }
  }, [id]);

  const loadPilgrimData = async () => {
    try {
      // Get pilgrims and find the one we need
      const pilgrims = await api.getPilgrims();
      const foundPilgrim = pilgrims.find(p => p.id === id);
      
      if (foundPilgrim) {
        setPilgrim(foundPilgrim);
        
        // Get scan history for this pilgrim
        const scans = await api.getScans({ pilgrim_id: id, limit: 50 });
        setScanHistory(scans);
      }
    } catch (error) {
      console.error('Failed to load pilgrim:', error);
      Alert.alert('Error', 'Failed to load pilgrim data');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a5f4a" />
      </View>
    );
  }

  if (!pilgrim) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="person-outline" size={64} color="#ccc" />
        <Text style={styles.errorText}>Pilgrim not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView style={styles.container}>
        {/* Header with Avatar */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Ionicons 
              name={pilgrim.gender === 'female' ? 'person' : 'person'} 
              size={48} 
              color="#fff" 
            />
          </View>
          <Text style={styles.name}>{pilgrim.full_name}</Text>
          {pilgrim.group_name && (
            <View style={styles.groupBadge}>
              <Ionicons name="people" size={14} color="#1a5f4a" />
              <Text style={styles.groupBadgeText}>{pilgrim.group_name}</Text>
            </View>
          )}
          {pilgrim.assistance_needed && (
            <View style={styles.assistanceBadge}>
              <Ionicons name="accessibility" size={16} color="#ff5722" />
              <Text style={styles.assistanceText}>Requires Assistance</Text>
            </View>
          )}
        </View>

        {/* Info Cards */}
        <View style={styles.infoSection}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="card-outline" size={20} color="#666" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Passport Number</Text>
                <Text style={styles.infoValue}>{pilgrim.passport_number}</Text>
              </View>
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.infoRow}>
              <Ionicons name="flag-outline" size={20} color="#666" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Nationality</Text>
                <Text style={styles.infoValue}>{pilgrim.nationality}</Text>
              </View>
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={20} color="#666" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Date of Birth</Text>
                <Text style={styles.infoValue}>{pilgrim.date_of_birth}</Text>
              </View>
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.infoRow}>
              <Ionicons name={pilgrim.gender === 'female' ? 'female' : 'male'} size={20} color="#666" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Gender</Text>
                <Text style={styles.infoValue}>{pilgrim.gender}</Text>
              </View>
            </View>
          </View>
          
          {pilgrim.health_notes && (
            <>
              <Text style={styles.sectionTitle}>Health Notes</Text>
              <View style={styles.healthCard}>
                <Ionicons name="medical-outline" size={20} color="#f44336" />
                <Text style={styles.healthText}>{pilgrim.health_notes}</Text>
              </View>
            </>
          )}
        </View>

        {/* QR Code */}
        <View style={styles.qrSection}>
          <Text style={styles.sectionTitle}>QR Code</Text>
          <View style={styles.qrCard}>
            <QRDisplay value={pilgrim.qr_code_value} size={180} />
          </View>
        </View>

        {/* Scan History */}
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>Checkpoint History</Text>
          {scanHistory.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Ionicons name="location-outline" size={32} color="#ccc" />
              <Text style={styles.emptyHistoryText}>No checkpoint scans yet</Text>
            </View>
          ) : (
            <View style={styles.historyList}>
              {scanHistory.map((scan, index) => (
                <View key={scan.id} style={styles.historyItem}>
                  <View style={[
                    styles.historyDot,
                    scan.status === 'scanned' ? styles.dotSuccess : styles.dotException
                  ]} />
                  <View style={styles.historyContent}>
                    <Text style={styles.historyCheckpoint}>{scan.checkpoint_name}</Text>
                    <Text style={styles.historyTime}>{formatTimestamp(scan.timestamp)}</Text>
                    {scan.exception_type && (
                      <Text style={styles.historyException}>
                        {scan.exception_type.replace('_', ' ')}
                      </Text>
                    )}
                  </View>
                  {index < scanHistory.length - 1 && <View style={styles.historyLine} />}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => router.push({ pathname: '/admin/pilgrim-form', params: { id: pilgrim.id } })}
          >
            <Ionicons name="pencil" size={20} color="#fff" />
            <Text style={styles.editButtonText}>Edit Pilgrim</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
  },
  backButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#1a5f4a',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 32,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#1a5f4a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  groupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 8,
  },
  groupBadgeText: {
    color: '#1a5f4a',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  assistanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  assistanceText: {
    color: '#ff5722',
    fontSize: 13,
    marginLeft: 6,
  },
  infoSection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoContent: {
    marginLeft: 16,
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
  },
  infoValue: {
    fontSize: 16,
    color: '#333',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  divider: {
    height: 1,
    backgroundColor: '#f0f0f0',
  },
  healthCard: {
    flexDirection: 'row',
    backgroundColor: '#fff5f5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  healthText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  qrSection: {
    padding: 16,
    paddingTop: 0,
  },
  qrCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  historySection: {
    padding: 16,
    paddingTop: 0,
  },
  emptyHistory: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
  },
  emptyHistoryText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  historyList: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
  },
  historyItem: {
    flexDirection: 'row',
    position: 'relative',
    paddingLeft: 24,
    paddingBottom: 16,
  },
  historyDot: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotSuccess: {
    backgroundColor: '#4caf50',
  },
  dotException: {
    backgroundColor: '#f44336',
  },
  historyLine: {
    position: 'absolute',
    left: 5,
    top: 16,
    bottom: 0,
    width: 2,
    backgroundColor: '#e0e0e0',
  },
  historyContent: {
    flex: 1,
  },
  historyCheckpoint: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  historyTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  historyException: {
    fontSize: 12,
    color: '#f44336',
    marginTop: 4,
    textTransform: 'capitalize',
  },
  actions: {
    padding: 16,
    paddingBottom: 32,
  },
  editButton: {
    flexDirection: 'row',
    backgroundColor: '#1a5f4a',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
