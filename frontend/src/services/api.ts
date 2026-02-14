import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { User, Group, Pilgrim, Checkpoint, ScanEvent, DashboardStats, SearchResult, OfflineScan, MRZParseResponse, BatchSummary } from '../types';

const getBaseUrl = () => {
  // Check for environment variables in order of priority
  const backendUrl = 
    Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL ||
    process.env.EXPO_PUBLIC_BACKEND_URL ||
    (Platform.OS === 'web' ? window.location.origin : null) ||
    'https://hajj-tracker-3.preview.emergentagent.com'; // Development fallback only
  return `${backendUrl}/api`;
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      AsyncStorage.removeItem('auth_token');
      AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

// Auth
export const login = async (email: string, password: string): Promise<{ access_token: string; user: User }> => {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
};

export const register = async (email: string, password: string, name: string, role: string): Promise<{ access_token: string; user: User }> => {
  const response = await api.post('/auth/register', { email, password, name, role });
  return response.data;
};

export const getMe = async (): Promise<User> => {
  const response = await api.get('/auth/me');
  return response.data;
};

// Groups
export const getGroups = async (): Promise<Group[]> => {
  const response = await api.get('/groups');
  return response.data;
};

export const createGroup = async (data: Omit<Group, 'id' | 'created_at'>): Promise<Group> => {
  const response = await api.post('/groups', data);
  return response.data;
};

export const updateGroup = async (id: string, data: Omit<Group, 'id' | 'created_at'>): Promise<Group> => {
  const response = await api.put(`/groups/${id}`, data);
  return response.data;
};

export const deleteGroup = async (id: string): Promise<void> => {
  await api.delete(`/groups/${id}`);
};

// Checkpoints
export const getCheckpoints = async (): Promise<Checkpoint[]> => {
  const response = await api.get('/checkpoints');
  return response.data;
};

export const createCheckpoint = async (data: Omit<Checkpoint, 'id' | 'created_at'>): Promise<Checkpoint> => {
  const response = await api.post('/checkpoints', data);
  return response.data;
};

export const updateCheckpoint = async (id: string, data: Omit<Checkpoint, 'id' | 'created_at'>): Promise<Checkpoint> => {
  const response = await api.put(`/checkpoints/${id}`, data);
  return response.data;
};

export const deleteCheckpoint = async (id: string): Promise<void> => {
  await api.delete(`/checkpoints/${id}`);
};

// Pilgrims
export const getPilgrims = async (groupId?: string, search?: string): Promise<Pilgrim[]> => {
  const params: any = {};
  if (groupId) params.group_id = groupId;
  if (search) params.search = search;
  const response = await api.get('/pilgrims', { params });
  return response.data;
};

export const getPilgrimByQR = async (qrCode: string): Promise<Pilgrim> => {
  const response = await api.get(`/pilgrims/qr/${qrCode}`);
  return response.data;
};

export const createPilgrim = async (data: Omit<Pilgrim, 'id' | 'qr_code_value' | 'created_at'>): Promise<Pilgrim> => {
  const response = await api.post('/pilgrims', data);
  return response.data;
};

export const updatePilgrim = async (id: string, data: Omit<Pilgrim, 'id' | 'qr_code_value' | 'created_at'>): Promise<Pilgrim> => {
  const response = await api.put(`/pilgrims/${id}`, data);
  return response.data;
};

export const deletePilgrim = async (id: string): Promise<void> => {
  await api.delete(`/pilgrims/${id}`);
};

// Scans
export const createScan = async (data: {
  pilgrim_id: string;
  checkpoint_id: string;
  status?: 'scanned' | 'exception';
  exception_type?: string;
  offline_synced?: boolean;
  timestamp?: string;
}): Promise<ScanEvent> => {
  const response = await api.post('/scans', data);
  return response.data;
};

export const bulkSyncScans = async (scans: OfflineScan[]): Promise<{ synced: number; errors: string[] }> => {
  const response = await api.post('/scans/bulk', { scans });
  return response.data;
};

export const getScans = async (params?: {
  checkpoint_id?: string;
  pilgrim_id?: string;
  status?: string;
  limit?: number;
}): Promise<ScanEvent[]> => {
  const response = await api.get('/scans', { params });
  return response.data;
};

export const checkDuplicate = async (pilgrimId: string, checkpointId: string): Promise<{ is_duplicate: boolean }> => {
  const response = await api.get('/scans/check-duplicate', {
    params: { pilgrim_id: pilgrimId, checkpoint_id: checkpointId }
  });
  return response.data;
};

export const exportScansCSV = async (checkpointId?: string): Promise<string> => {
  const response = await api.get('/scans/export', {
    params: checkpointId ? { checkpoint_id: checkpointId } : {},
    responseType: 'text'
  });
  return response.data;
};

// Dashboard
export const getDashboard = async (): Promise<DashboardStats> => {
  const response = await api.get('/dashboard');
  return response.data;
};

// Search
export const searchPilgrim = async (query: string): Promise<SearchResult> => {
  const response = await api.get('/search', { params: { q: query } });
  return response.data;
};

// MRZ Scanning
export const parseMRZText = async (mrzText: string): Promise<MRZParseResponse> => {
  const response = await api.post('/mrz/parse', { mrz_text: mrzText });
  return response.data;
};

export const parseMRZImage = async (imageBase64: string): Promise<MRZParseResponse> => {
  const response = await api.post('/mrz/ocr', { image_base64: imageBase64 });
  return response.data;
};

// Batch Scanning
export const getBatchSummary = async (data: {
  checkpoint_id: string;
  group_id?: string;
  batch_label?: string;
  scanned_pilgrim_ids: string[];
}): Promise<BatchSummary> => {
  const response = await api.post('/batch/summary', data);
  return response.data;
};

export const markNotPresent = async (data: {
  checkpoint_id: string;
  pilgrim_ids: string[];
  batch_label?: string;
}): Promise<{ marked: number; total: number }> => {
  const response = await api.post('/batch/mark-not-present', data);
  return response.data;
};

export const getGroupPilgrimsForBatch = async (groupId: string): Promise<{
  pilgrims: { id: string; full_name: string; qr_code_value: string }[];
  total: number;
}> => {
  const response = await api.get(`/batch/group-pilgrims/${groupId}`);
  return response.data;
};

export default api;
