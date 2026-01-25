export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'scanner';
}

export interface Group {
  id: string;
  name: string;
  expected_count: number;
  created_at?: string;
}

export interface Pilgrim {
  id: string;
  full_name: string;
  passport_number: string;
  nationality: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  health_notes?: string;
  assistance_needed: boolean;
  group_id?: string;
  group_name?: string;
  qr_code_value: string;
  passport_expiry?: string;
  created_at?: string;
}

export interface Checkpoint {
  id: string;
  name: string;
  type: string;
  created_at?: string;
}

export interface ScanEvent {
  id: string;
  pilgrim_id: string;
  checkpoint_id: string;
  scanned_by_user_id: string;
  timestamp: string;
  status: 'scanned' | 'exception';
  exception_type?: string;
  offline_synced: boolean;
  pilgrim_name?: string;
  checkpoint_name?: string;
  scanner_name?: string;
  is_duplicate?: boolean;
}

export interface OfflineScan {
  offline_id: string;
  pilgrim_id: string;
  checkpoint_id: string;
  timestamp: string;
  status: 'scanned' | 'exception';
  exception_type?: string;
  batch_label?: string;
}

export interface DashboardStats {
  total_pilgrims: number;
  total_groups: number;
  total_checkpoints: number;
  total_scans: number;
  checkpoints_stats: CheckpointStats[];
}

export interface CheckpointStats {
  id: string;
  name: string;
  type: string;
  scanned: number;
  expected: number;
  total_scans: number;
}

export interface SearchResult {
  pilgrim: Pilgrim;
  group_name?: string;
  last_scan?: {
    checkpoint_name: string;
    timestamp: string;
    status: string;
  };
}

// MRZ Scanning Types
export interface MRZData {
  full_name: string;
  passport_number: string;
  nationality: string;
  nationality_code?: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  passport_expiry: string;
}

export interface MRZParseResponse {
  success: boolean;
  data?: MRZData;
  error?: string;
}

// Batch Scanning Types
export interface BatchSummary {
  total_expected: number;
  total_scanned: number;
  missing_count: number;
  missing_pilgrims: {
    id: string;
    full_name: string;
    passport_number: string;
    group_id?: string;
  }[];
}

export interface BatchSession {
  checkpoint_id: string;
  group_id?: string;
  batch_label?: string;
  scanned_pilgrim_ids: string[];
  start_time: string;
}
