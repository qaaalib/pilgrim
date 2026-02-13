import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/Icon';
import { useAuthStore } from '../../src/store/authStore';
import * as api from '../../src/services/api';
import type { DashboardStats } from '../../src/types';

export default function DashboardScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  
  // Responsive breakpoints
  const isLargeScreen = width > 768;
  const isXLargeScreen = width > 1024;
  const containerMaxWidth = isXLargeScreen ? 1200 : isLargeScreen ? 900 : '100%';
  const statsColumns = isXLargeScreen ? 4 : isLargeScreen ? 4 : 2;
  const menuColumns = isXLargeScreen ? 5 : isLargeScreen ? 5 : 3;

  const loadDashboard = useCallback(async () => {
    try {
      const data = await api.getDashboard();
      setStats(data);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh dashboard whenever screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const menuItems = [
    { icon: 'people', label: 'Pilgrims', route: '/admin/pilgrims', color: '#2196f3' },
    { icon: 'layers', label: 'Groups', route: '/admin/groups', color: '#9c27b0' },
    { icon: 'location', label: 'Checkpoints', route: '/admin/checkpoints', color: '#ff9800' },
    { icon: 'qr-code', label: 'Scan Events', route: '/admin/scans', color: '#4caf50' },
    { icon: 'search', label: 'Search', route: '/admin/search', color: '#f44336' },
  ];

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a5f4a" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.container,
          isLargeScreen && { alignItems: 'center' }
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDashboard(); }} />
        }
      >
        <View style={[styles.content, { maxWidth: containerMaxWidth }]}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.userName}>{user?.name}</Text>
            </View>
            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
              <Ionicons name="log-out-outline" size={24} color="#ff5252" />
            </TouchableOpacity>
          </View>

          {/* Stats Cards */}
          <View style={[
            styles.statsGrid,
            isLargeScreen && styles.statsGridLarge
          ]}>
            <View style={[styles.statCard, { backgroundColor: '#e3f2fd' }, isLargeScreen && styles.statCardLarge]}>
              <Ionicons name="people" size={28} color="#2196f3" />
              <Text style={styles.statValue}>{stats?.total_pilgrims || 0}</Text>
              <Text style={styles.statLabel}>Pilgrims</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#f3e5f5' }, isLargeScreen && styles.statCardLarge]}>
              <Ionicons name="layers" size={28} color="#9c27b0" />
              <Text style={styles.statValue}>{stats?.total_groups || 0}</Text>
              <Text style={styles.statLabel}>Groups</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#fff3e0' }, isLargeScreen && styles.statCardLarge]}>
              <Ionicons name="location" size={28} color="#ff9800" />
              <Text style={styles.statValue}>{stats?.total_checkpoints || 0}</Text>
              <Text style={styles.statLabel}>Checkpoints</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#e8f5e9' }, isLargeScreen && styles.statCardLarge]}>
              <Ionicons name="qr-code" size={28} color="#4caf50" />
              <Text style={styles.statValue}>{stats?.total_scans || 0}</Text>
              <Text style={styles.statLabel}>Total Scans</Text>
            </View>
          </View>

          {/* Checkpoint Progress */}
          <Text style={styles.sectionTitle}>Checkpoint Progress</Text>
          <View style={[
            styles.progressSection,
            isLargeScreen && styles.progressSectionLarge
          ]}>
            {stats?.checkpoints_stats.map((cp) => {
              const progress = cp.expected > 0 ? (cp.scanned / cp.expected) * 100 : 0;
              return (
                <View key={cp.id} style={[
                  styles.progressCard,
                  isLargeScreen && styles.progressCardLarge
                ]}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressName}>{cp.name}</Text>
                    <Text style={styles.progressCount}>
                      {cp.scanned}/{cp.expected}
                    </Text>
                  </View>
                  <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${Math.min(progress, 100)}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>

          {/* Menu Grid */}
          <Text style={styles.sectionTitle}>Quick Access</Text>
          <View style={[
            styles.menuGrid,
            isLargeScreen && styles.menuGridLarge
          ]}>
            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.menuItem,
                  isLargeScreen && styles.menuItemLarge
                ]}
                onPress={() => router.push(item.route as any)}
              >
                <View style={[styles.menuIcon, { backgroundColor: item.color + '20' }]}>
                  <Ionicons name={item.icon as any} size={28} color={item.color} />
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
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
  scrollView: {
    flex: 1,
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  content: {
    width: '100%',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 14,
    color: '#666',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  logoutButton: {
    padding: 8,
  },
  // Stats Grid - responsive
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    marginBottom: 24,
  },
  statsGridLarge: {
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    margin: '1%',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  statCardLarge: {
    width: '23%',
    padding: 20,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  // Progress Section - responsive
  progressSection: {
    marginBottom: 24,
  },
  progressSectionLarge: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  progressCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  progressCardLarge: {
    width: '48%',
    marginHorizontal: '1%',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  progressCount: {
    fontSize: 14,
    color: '#1a5f4a',
    fontWeight: '600',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#1a5f4a',
    borderRadius: 4,
  },
  // Menu Grid - responsive
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    marginBottom: 24,
  },
  menuGridLarge: {
    justifyContent: 'flex-start',
  },
  menuItem: {
    width: '31%',
    margin: '1%',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  menuItemLarge: {
    width: '18%',
    padding: 20,
  },
  menuIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  menuLabel: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
});
