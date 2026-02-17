import React from 'react';
import {
  Users,
  Layers,
  MapPin,
  QrCode,
  Search,
  LogOut,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Plus,
  Minus,
  Check,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Menu,
  MoreVertical,
  RefreshCw,
  User,
  FileText,
  Printer,
  Download,
  Cloud,
  CloudOff,
  Trash2,
  Pencil,
  Scan,
  Camera,
  Image,
  Heart,
  Plane,
  PlaneLanding,
  Settings,
  Star,
  Wifi,
  Clock,
  Calendar,
  Zap,
  Flag,
  Bookmark,
  Link,
  Copy,
  Share,
  AlertCircle,
  Info,
  Bed,
  HelpCircle,
  X,
  CheckCircle,
  XCircle,
  Home,
  Folder,
  Grid,
  List,
  CreditCard,
  Cross,
  UserX,
  AlertTriangle,
  Smartphone,
} from 'lucide-react-native';

// Map Ionicons names to Lucide components - used on ALL platforms
const lucideIconMap: Record<string, React.FC<any>> = {
  // Navigation & Actions
  'log-out-outline': LogOut,
  'arrow-back': ArrowLeft,
  'close': X,
  'add': Plus,
  'remove': Minus,
  'checkmark': Check,
  'chevron-forward': ChevronRight,
  'chevron-back': ChevronLeft,
  'chevron-down': ChevronDown,
  'chevron-up': ChevronUp,
  'menu': Menu,
  'ellipsis-vertical': MoreVertical,
  'refresh': RefreshCw,
  
  // User & Auth
  'mail-outline': Mail,
  'lock-closed-outline': Lock,
  'eye-outline': Eye,
  'eye-off-outline': EyeOff,
  'person': User,
  'person-outline': User,
  'people': Users,
  'people-outline': Users,
  'person-remove-outline': UserX,
  
  // Content & Data
  'search': Search,
  'search-outline': Search,
  'qr-code': QrCode,
  'qr-code-outline': QrCode,
  'document': FileText,
  'document-outline': FileText,
  'documents': FileText,
  'documents-outline': FileText,
  'print': Printer,
  'print-outline': Printer,
  'download': Download,
  'download-outline': Download,
  'cloud-download': Cloud,
  'cloud-download-outline': Cloud,
  'trash': Trash2,
  'trash-outline': Trash2,
  'create': Pencil,
  'create-outline': Pencil,
  'pencil': Pencil,
  'pencil-outline': Pencil,
  'eye': Eye,
  'card-outline': CreditCard,
  
  // Location & Places
  'location': MapPin,
  'location-outline': MapPin,
  'navigate': MapPin,
  'navigate-outline': MapPin,
  'map': MapPin,
  'map-outline': MapPin,
  'home': Home,
  'home-outline': Home,
  'bed-outline': Bed,
  'bed': Bed,
  
  // Organization
  'layers': Layers,
  'layers-outline': Layers,
  'grid': Grid,
  'grid-outline': Grid,
  'list': List,
  'list-outline': List,
  'folder': Folder,
  'folder-outline': Folder,
  
  // Status & Alerts
  'checkmark-circle': CheckCircle,
  'checkmark-circle-outline': CheckCircle,
  'checkmark-done': CheckCircle,
  'close-circle': XCircle,
  'close-circle-outline': XCircle,
  'alert-circle': AlertCircle,
  'alert-circle-outline': AlertCircle,
  'information-circle': Info,
  'information-circle-outline': Info,
  'warning': AlertTriangle,
  'warning-outline': AlertTriangle,
  'help-circle': HelpCircle,
  'help-circle-outline': HelpCircle,
  
  // Media & Camera
  'camera': Camera,
  'camera-outline': Camera,
  'image': Image,
  'image-outline': Image,
  'images': Image,
  'images-outline': Image,
  'scan': Scan,
  'scan-outline': Scan,
  'phone-portrait-outline': Smartphone,
  
  // Medical & Health
  'medical': Cross,
  'medical-outline': Cross,
  'medkit': Cross,
  'medkit-outline': Cross,
  'heart': Heart,
  'heart-outline': Heart,
  'accessibility': Cross,
  
  // Transport
  'airplane': Plane,
  'airplane-outline': Plane,
  'airplane-arrival': PlaneLanding,
  
  // Sync & Cloud
  'cloud-done': Cloud,
  'cloud-done-outline': Cloud,
  'cloud-offline': CloudOff,
  'cloud-offline-outline': CloudOff,
  
  // Settings
  'settings': Settings,
  'settings-outline': Settings,
  'cog': Settings,
  'options': Settings,
  'options-outline': Settings,
  
  // Star & Rating
  'star': Star,
  'star-outline': Star,
  
  // Sync & Loading
  'sync': RefreshCw,
  'sync-outline': RefreshCw,
  'cloud-upload': Cloud,
  'cloud-upload-outline': Cloud,
  
  // Wifi & Connection
  'wifi': Wifi,
  'wifi-outline': Wifi,
  
  // Time
  'time': Clock,
  'time-outline': Clock,
  'calendar': Calendar,
  'calendar-outline': Calendar,
  'alarm': Clock,
  'alarm-outline': Clock,
  
  // Misc
  'flash': Zap,
  'flash-outline': Zap,
  'flash-off': Zap,
  'flash-off-outline': Zap,
  'flag': Flag,
  'flag-outline': Flag,
  'bookmark': Bookmark,
  'bookmark-outline': Bookmark,
  'link': Link,
  'link-outline': Link,
  'copy': Copy,
  'copy-outline': Copy,
  'share': Share,
  'share-outline': Share,
  'exit': LogOut,
  'exit-outline': LogOut,
};

interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: any;
}

export const Icon: React.FC<IconProps> = ({ name, size = 24, color = '#000', style }) => {
  // Use Lucide icons on ALL platforms (SVG-based, works everywhere)
  const LucideIcon = lucideIconMap[name];
  
  if (LucideIcon) {
    return <LucideIcon size={size} color={color} style={style} strokeWidth={2} />;
  }
  
  // Fallback for unmapped icons - show alert circle
  console.warn(`Icon not found: ${name}`);
  return <AlertCircle size={size} color={color} style={style} strokeWidth={2} />;
};

export default Icon;
