import React from 'react';
import { Text, Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Icon mapping for web fallback using emojis/unicode
const webIconMap: Record<string, string> = {
  // Navigation & Actions
  'log-out-outline': '↪',
  'arrow-back': '←',
  'close': '✕',
  'add': '+',
  'remove': '−',
  'checkmark': '✓',
  'chevron-forward': '›',
  'chevron-back': '‹',
  'chevron-down': '⌄',
  'chevron-up': '⌃',
  'menu': '☰',
  'ellipsis-vertical': '⋮',
  'ellipsis-horizontal': '⋯',
  'refresh': '↻',
  
  // User & Auth
  'mail-outline': '✉',
  'lock-closed-outline': '🔒',
  'eye-outline': '👁',
  'eye-off-outline': '🙈',
  'person': '👤',
  'person-outline': '👤',
  'people': '👥',
  'people-outline': '👥',
  
  // Content & Data
  'search': '🔍',
  'search-outline': '🔍',
  'qr-code': '⊞',
  'qr-code-outline': '⊞',
  'document': '📄',
  'document-outline': '📄',
  'documents': '📋',
  'documents-outline': '📋',
  'print': '🖨',
  'print-outline': '🖨',
  'download': '⬇',
  'download-outline': '⬇',
  'cloud-download': '☁',
  'cloud-download-outline': '☁',
  'trash': '🗑',
  'trash-outline': '🗑',
  'create': '✎',
  'create-outline': '✎',
  'pencil': '✎',
  'pencil-outline': '✎',
  'eye': '👁',
  
  // Location & Places
  'location': '📍',
  'location-outline': '📍',
  'navigate': '➤',
  'navigate-outline': '➤',
  'map': '🗺',
  'map-outline': '🗺',
  'home': '🏠',
  'home-outline': '🏠',
  
  // Organization
  'layers': '☰',
  'layers-outline': '☰',
  'grid': '⊞',
  'grid-outline': '⊞',
  'list': '≡',
  'list-outline': '≡',
  'folder': '📁',
  'folder-outline': '📁',
  
  // Status & Alerts
  'checkmark-circle': '✓',
  'checkmark-circle-outline': '✓',
  'close-circle': '✗',
  'close-circle-outline': '✗',
  'alert-circle': '⚠',
  'alert-circle-outline': '⚠',
  'information-circle': 'ℹ',
  'information-circle-outline': 'ℹ',
  'warning': '⚠',
  'warning-outline': '⚠',
  'help-circle': '?',
  'help-circle-outline': '?',
  
  // Media & Camera
  'camera': '📷',
  'camera-outline': '📷',
  'image': '🖼',
  'image-outline': '🖼',
  'images': '🖼',
  'images-outline': '🖼',
  'scan': '⊡',
  'scan-outline': '⊡',
  'barcode': '|||',
  'barcode-outline': '|||',
  
  // Communication
  'call': '📞',
  'call-outline': '📞',
  'chatbubble': '💬',
  'chatbubble-outline': '💬',
  'mail': '✉',
  'send': '➤',
  'send-outline': '➤',
  
  // Time
  'time': '⏱',
  'time-outline': '⏱',
  'calendar': '📅',
  'calendar-outline': '📅',
  'alarm': '⏰',
  'alarm-outline': '⏰',
  
  // Wifi & Connection
  'wifi': '📶',
  'wifi-outline': '📶',
  'cloud-offline': '☁',
  'cloud-offline-outline': '☁',
  
  // Medical & Health
  'medical': '✚',
  'medkit': '✚',
  'medkit-outline': '✚',
  'heart': '♥',
  'heart-outline': '♡',
  'pulse': '❤',
  
  // Transport
  'airplane': '✈',
  'airplane-outline': '✈',
  'bus': '🚌',
  'bus-outline': '🚌',
  'car': '🚗',
  'car-outline': '🚗',
  
  // Settings
  'settings': '⚙',
  'settings-outline': '⚙',
  'cog': '⚙',
  'options': '☰',
  'options-outline': '☰',
  
  // Star & Rating
  'star': '★',
  'star-outline': '☆',
  'star-half': '⯪',
  
  // Sync & Loading
  'sync': '↻',
  'sync-outline': '↻',
  'cloud-upload': '☁',
  'cloud-upload-outline': '☁',
  
  // Misc
  'flash': '⚡',
  'flash-outline': '⚡',
  'flash-off': '⚡',
  'flash-off-outline': '⚡',
  'flag': '🚩',
  'flag-outline': '🚩',
  'bookmark': '🔖',
  'bookmark-outline': '🔖',
  'link': '🔗',
  'link-outline': '🔗',
  'copy': '📋',
  'copy-outline': '📋',
  'share': '↗',
  'share-outline': '↗',
  'exit': '↪',
  'exit-outline': '↪',
  'enter': '↩',
  'enter-outline': '↩',
};

interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: any;
}

export const Icon: React.FC<IconProps> = ({ name, size = 24, color = '#000', style }) => {
  // On native platforms, use Ionicons directly
  if (Platform.OS !== 'web') {
    return <Ionicons name={name as any} size={size} color={color} style={style} />;
  }
  
  // On web, use unicode/emoji fallback
  const iconChar = webIconMap[name] || '•';
  
  return (
    <Text 
      style={[
        { 
          fontSize: size * 0.9, 
          color, 
          lineHeight: size,
          width: size,
          height: size,
          textAlign: 'center',
        },
        style
      ]}
    >
      {iconChar}
    </Text>
  );
};

export default Icon;
