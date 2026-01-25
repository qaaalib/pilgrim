import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../../src/services/api';
import { QRDisplay } from '../../src/components/QRDisplay';
import type { SearchResult } from '../../src/types';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;

    setIsSearching(true);
    setError(null);
    setResult(null);

    try {
      const data = await api.searchPilgrim(query.trim());
      setResult(data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Pilgrim not found');
      } else {
        setError('Search failed. Please try again.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Search Input */}
          <View style={styles.searchContainer}>
            <View style={styles.searchInputWrapper}>
              <Ionicons name="search" size={20} color="#999" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name, passport, or QR code..."
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                autoCapitalize="none"
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={20} color="#999" />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={styles.searchButton}
              onPress={handleSearch}
              disabled={isSearching || !query.trim()}
            >
              {isSearching ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="search" size={20} color="#fff" />
              )}
            </TouchableOpacity>
          </View>

          {/* Search Result */}
          {error && (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={48} color="#f44336" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {result && (
            <View style={styles.resultCard}>
              {/* Pilgrim Info */}
              <View style={styles.pilgrimHeader}>
                <View style={styles.pilgrimAvatar}>
                  <Ionicons name="person" size={32} color="#fff" />
                </View>
                <View style={styles.pilgrimInfo}>
                  <Text style={styles.pilgrimName}>{result.pilgrim.full_name}</Text>
                  <Text style={styles.pilgrimDetails}>
                    {result.pilgrim.passport_number} • {result.pilgrim.nationality}
                  </Text>
                  {result.group_name && (
                    <View style={styles.groupBadge}>
                      <Ionicons name="people" size={14} color="#1a5f4a" />
                      <Text style={styles.groupName}>{result.group_name}</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Additional Info */}
              <View style={styles.infoGrid}>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Date of Birth</Text>
                  <Text style={styles.infoValue}>{result.pilgrim.date_of_birth}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Gender</Text>
                  <Text style={styles.infoValue}>{result.pilgrim.gender}</Text>
                </View>
                {result.pilgrim.assistance_needed && (
                  <View style={[styles.infoItem, styles.assistanceItem]}>
                    <Ionicons name="accessibility" size={16} color="#ff5722" />
                    <Text style={styles.assistanceText}>Requires Assistance</Text>
                  </View>
                )}
                {result.pilgrim.health_notes && (
                  <View style={[styles.infoItem, { flex: 1 }]}>
                    <Text style={styles.infoLabel}>Health Notes</Text>
                    <Text style={styles.infoValue}>{result.pilgrim.health_notes}</Text>
                  </View>
                )}
              </View>

              {/* Last Scan */}
              <View style={styles.lastScanSection}>
                <Text style={styles.sectionTitle}>Last Checkpoint</Text>
                {result.last_scan ? (
                  <View style={styles.lastScanCard}>
                    <View style={styles.lastScanIcon}>
                      <Ionicons name="location" size={24} color="#1a5f4a" />
                    </View>
                    <View style={styles.lastScanInfo}>
                      <Text style={styles.lastScanCheckpoint}>
                        {result.last_scan.checkpoint_name}
                      </Text>
                      <Text style={styles.lastScanTime}>
                        {formatTimestamp(result.last_scan.timestamp)}
                      </Text>
                    </View>
                    <View style={[
                      styles.statusBadge,
                      result.last_scan.status === 'scanned' 
                        ? styles.statusSuccess 
                        : styles.statusException
                    ]}>
                      <Text style={styles.statusText}>{result.last_scan.status}</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.noScanContainer}>
                    <Ionicons name="location-outline" size={32} color="#ccc" />
                    <Text style={styles.noScanText}>No checkpoint scans yet</Text>
                  </View>
                )}
              </View>

              {/* QR Code */}
              <View style={styles.qrSection}>
                <Text style={styles.sectionTitle}>QR Code</Text>
                <View style={styles.qrContainer}>
                  <QRDisplay value={result.pilgrim.qr_code_value} size={150} />
                </View>
              </View>
            </View>
          )}

          {/* Initial State */}
          {!result && !error && !isSearching && (
            <View style={styles.initialContainer}>
              <Ionicons name="search-outline" size={80} color="#ddd" />
              <Text style={styles.initialText}>Search for a pilgrim</Text>
              <Text style={styles.initialSubtext}>
                Enter name, passport number, or scan a QR code
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    padding: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  searchInputWrapper: {
    flex: 1,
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
  searchButton: {
    width: 48,
    height: 48,
    backgroundColor: '#1a5f4a',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  errorContainer: {
    alignItems: 'center',
    padding: 48,
  },
  errorText: {
    fontSize: 16,
    color: '#f44336',
    marginTop: 16,
  },
  resultCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  pilgrimHeader: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  pilgrimAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1a5f4a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  pilgrimInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  pilgrimName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  pilgrimDetails: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  groupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  groupName: {
    fontSize: 13,
    color: '#1a5f4a',
    fontWeight: '500',
    marginLeft: 4,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 16,
    marginBottom: 16,
  },
  infoItem: {
    width: '50%',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 15,
    color: '#333',
    textTransform: 'capitalize',
  },
  assistanceItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assistanceText: {
    fontSize: 14,
    color: '#ff5722',
    marginLeft: 6,
  },
  lastScanSection: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  lastScanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
  },
  lastScanIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e8f5e9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  lastScanInfo: {
    flex: 1,
  },
  lastScanCheckpoint: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  lastScanTime: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusSuccess: {
    backgroundColor: '#e8f5e9',
  },
  statusException: {
    backgroundColor: '#ffebee',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'capitalize',
    color: '#333',
  },
  noScanContainer: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
  },
  noScanText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  qrSection: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 16,
  },
  qrContainer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  initialContainer: {
    alignItems: 'center',
    padding: 48,
  },
  initialText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#666',
    marginTop: 16,
  },
  initialSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
});
