import React from 'react';
import { Text, Platform, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Modern SVG-like icon mapping using styled text for web
// These are carefully chosen Unicode symbols that render consistently across browsers
const webIconMap: Record<string, { char: string; style?: any }> = {
  // Navigation & Actions
  'log-out-outline': { char: '⎋' },
  'arrow-back': { char: '←' },
  'close': { char: '×' },
  'add': { char: '+' },
  'remove': { char: '−' },
  'checkmark': { char: '✓' },
  'chevron-forward': { char: '›' },
  'chevron-back': { char: '‹' },
  'chevron-down': { char: '▾' },
  'chevron-up': { char: '▴' },
  'menu': { char: '☰' },
  'ellipsis-vertical': { char: '⋮' },
  'ellipsis-horizontal': { char: '⋯' },
  'refresh': { char: '↻' },
  
  // User & Auth
  'mail-outline': { char: '✉' },
  'lock-closed-outline': { char: '⚿' },
  'eye-outline': { char: '◉' },
  'eye-off-outline': { char: '◎' },
  'person': { char: '⚇' },
  'person-outline': { char: '⚇' },
  'people': { char: '⚈' },
  'people-outline': { char: '⚈' },
  
  // Content & Data
  'search': { char: '⌕' },
  'search-outline': { char: '⌕' },
  'qr-code': { char: '⊞' },
  'qr-code-outline': { char: '⊞' },
  'document': { char: '❐' },
  'document-outline': { char: '❐' },
  'documents': { char: '❒' },
  'documents-outline': { char: '❒' },
  'print': { char: '⎙' },
  'print-outline': { char: '⎙' },
  'download': { char: '⬇' },
  'download-outline': { char: '⬇' },
  'cloud-download': { char: '☁' },
  'cloud-download-outline': { char: '☁' },
  'trash': { char: '⌫' },
  'trash-outline': { char: '⌫' },
  'create': { char: '✎' },
  'create-outline': { char: '✎' },
  'pencil': { char: '✎' },
  'pencil-outline': { char: '✎' },
  'eye': { char: '◉' },
  'card-outline': { char: '⎙' },
  
  // Location & Places
  'location': { char: '◎' },
  'location-outline': { char: '◎' },
  'navigate': { char: '➤' },
  'navigate-outline': { char: '➤' },
  'map': { char: '⚐' },
  'map-outline': { char: '⚐' },
  'home': { char: '⌂' },
  'home-outline': { char: '⌂' },
  
  // Organization
  'layers': { char: '☰' },
  'layers-outline': { char: '☰' },
  'grid': { char: '⊞' },
  'grid-outline': { char: '⊞' },
  'list': { char: '≡' },
  'list-outline': { char: '≡' },
  'folder': { char: '⌧' },
  'folder-outline': { char: '⌧' },
  
  // Status & Alerts
  'checkmark-circle': { char: '✓' },
  'checkmark-circle-outline': { char: '✓' },
  'close-circle': { char: '✗' },
  'close-circle-outline': { char: '✗' },
  'alert-circle': { char: '⚠' },
  'alert-circle-outline': { char: '⚠' },
  'information-circle': { char: 'ℹ' },
  'information-circle-outline': { char: 'ℹ' },
  'warning': { char: '⚠' },
  'warning-outline': { char: '⚠' },
  'help-circle': { char: '?' },
  'help-circle-outline': { char: '?' },
  
  // Media & Camera
  'camera': { char: '⬚' },
  'camera-outline': { char: '⬚' },
  'image': { char: '▣' },
  'image-outline': { char: '▣' },
  'images': { char: '▣' },
  'images-outline': { char: '▣' },
  'scan': { char: '⊡' },
  'scan-outline': { char: '⊡' },
  'barcode': { char: '⌇' },
  'barcode-outline': { char: '⌇' },
  
  // Medical & Health
  'medical': { char: '+' },
  'medkit': { char: '+', style: { fontWeight: 'bold' } },
  'medkit-outline': { char: '+' },
  'heart': { char: '♥' },
  'heart-outline': { char: '♡' },
  'pulse': { char: '∿' },
  
  // Transport
  'airplane': { char: '✈' },
  'airplane-outline': { char: '✈' },
  'bus': { char: '⬚' },
  'bus-outline': { char: '⬚' },
  'car': { char: '⬚' },
  'car-outline': { char: '⬚' },
  
  // Settings
  'settings': { char: '⚙' },
  'settings-outline': { char: '⚙' },
  'cog': { char: '⚙' },
  'options': { char: '☰' },
  'options-outline': { char: '☰' },
  
  // Star & Rating
  'star': { char: '★' },
  'star-outline': { char: '☆' },
  'star-half': { char: '⯪' },
  
  // Sync & Loading
  'sync': { char: '↻' },
  'sync-outline': { char: '↻' },
  'cloud-upload': { char: '↑' },
  'cloud-upload-outline': { char: '↑' },
  
  // Wifi & Connection
  'wifi': { char: '⚡' },
  'wifi-outline': { char: '⚡' },
  'cloud-offline': { char: '☁' },
  'cloud-offline-outline': { char: '☁' },
  
  // Time
  'time': { char: '⏱' },
  'time-outline': { char: '⏱' },
  'calendar': { char: '☷' },
  'calendar-outline': { char: '☷' },
  'alarm': { char: '⏰' },
  'alarm-outline': { char: '⏰' },
  
  // Misc
  'flash': { char: '⚡' },
  'flash-outline': { char: '⚡' },
  'flash-off': { char: '⚡' },
  'flash-off-outline': { char: '⚡' },
  'flag': { char: '⚑' },
  'flag-outline': { char: '⚐' },
  'bookmark': { char: '⚐' },
  'bookmark-outline': { char: '⚐' },
  'link': { char: '⛓' },
  'link-outline': { char: '⛓' },
  'copy': { char: '⎘' },
  'copy-outline': { char: '⎘' },
  'share': { char: '↗' },
  'share-outline': { char: '↗' },
  'exit': { char: '↪' },
  'exit-outline': { char: '↪' },
  'enter': { char: '↩' },
  'enter-outline': { char: '↩' },
  'accessibility': { char: '♿' },
};

interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: any;
}

export const Icon: React.FC<IconProps> = ({ name, size = 24, color = '#000', style }) => {
  // On native platforms, use Ionicons directly (they work perfectly)
  if (Platform.OS !== 'web') {
    return <Ionicons name={name as any} size={size} color={color} style={style} />;
  }
  
  // On web, use styled Unicode fallback
  const iconConfig = webIconMap[name] || { char: '•' };
  
  return (
    <View style={[styles.iconContainer, { width: size, height: size }, style]}>
      <Text 
        style={[
          styles.iconText,
          { 
            fontSize: size * 0.85, 
            color,
            lineHeight: size,
          },
          iconConfig.style
        ]}
      >
        {iconConfig.char}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Ubuntu, sans-serif',
    textAlign: 'center',
  },
});

export default Icon;
