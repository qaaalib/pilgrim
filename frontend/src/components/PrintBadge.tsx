import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import type { Pilgrim } from '../types';

interface PrintBadgeProps {
  pilgrim: Pilgrim | null;
  visible: boolean;
  onClose: () => void;
}

export function PrintBadge({ pilgrim, visible, onClose }: PrintBadgeProps) {
  const printContentRef = useRef<View>(null);

  if (!pilgrim) return null;

  const handlePrint = async () => {
    if (Platform.OS === 'web') {
      // Create a new window for printing
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Pilgrim Badge - ${pilgrim.full_name}</title>
            <style>
              * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
              }
              body {
                font-family: Arial, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                background: #f5f5f5;
              }
              .badge {
                width: 3.5in;
                height: 2.2in;
                background: white;
                border: 2px solid #1a5f4a;
                border-radius: 12px;
                padding: 16px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: space-between;
              }
              .header {
                text-align: center;
                width: 100%;
                border-bottom: 1px solid #e0e0e0;
                padding-bottom: 8px;
              }
              .title {
                font-size: 10px;
                color: #1a5f4a;
                font-weight: bold;
                text-transform: uppercase;
                letter-spacing: 1px;
              }
              .content {
                display: flex;
                align-items: center;
                gap: 16px;
                flex: 1;
                padding: 8px 0;
              }
              .qr-container {
                flex-shrink: 0;
              }
              .info {
                flex: 1;
                text-align: left;
              }
              .name {
                font-size: 16px;
                font-weight: bold;
                color: #333;
                margin-bottom: 4px;
              }
              .details {
                font-size: 11px;
                color: #666;
                margin-bottom: 2px;
              }
              .group {
                font-size: 10px;
                color: #1a5f4a;
                font-weight: 600;
                background: #e8f5e9;
                padding: 2px 8px;
                border-radius: 10px;
                display: inline-block;
                margin-top: 4px;
              }
              .footer {
                font-size: 8px;
                color: #999;
                text-align: center;
              }
              @media print {
                body {
                  background: white;
                }
                .badge {
                  border: 2px solid #1a5f4a;
                  box-shadow: none;
                }
              }
            </style>
          </head>
          <body>
            <div class="badge">
              <div class="header">
                <div class="title">🕋 Pilgrim Tracker</div>
              </div>
              <div class="content">
                <div class="qr-container">
                  <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(pilgrim.qr_code_value)}" width="80" height="80" />
                </div>
                <div class="info">
                  <div class="name">${pilgrim.full_name}</div>
                  <div class="details">${pilgrim.passport_number}</div>
                  <div class="details">${pilgrim.nationality}</div>
                  ${pilgrim.group_name ? `<div class="group">${pilgrim.group_name}</div>` : ''}
                </div>
              </div>
              <div class="footer">Scan QR at checkpoint</div>
            </div>
          </body>
          </html>
        `);
        printWindow.document.close();
        setTimeout(() => {
          printWindow.print();
        }, 500);
      }
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Print Pilgrim Badge</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Badge Preview */}
          <View style={styles.previewContainer}>
            <Text style={styles.previewLabel}>Badge Preview</Text>
            <View style={styles.badge} ref={printContentRef}>
              <View style={styles.badgeHeader}>
                <Text style={styles.badgeTitle}>🕋 Pilgrim Tracker</Text>
              </View>
              <View style={styles.badgeContent}>
                <View style={styles.qrContainer}>
                  <QRCode value={pilgrim.qr_code_value} size={80} />
                </View>
                <View style={styles.badgeInfo}>
                  <Text style={styles.badgeName}>{pilgrim.full_name}</Text>
                  <Text style={styles.badgeDetails}>{pilgrim.passport_number}</Text>
                  <Text style={styles.badgeDetails}>{pilgrim.nationality}</Text>
                  {pilgrim.group_name && (
                    <View style={styles.groupBadge}>
                      <Text style={styles.groupText}>{pilgrim.group_name}</Text>
                    </View>
                  )}
                </View>
              </View>
              <Text style={styles.badgeFooter}>Scan QR at checkpoint</Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.printButton} onPress={handlePrint}>
              <Ionicons name="print" size={20} color="#fff" />
              <Text style={styles.printButtonText}>Print Badge</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Bulk print multiple pilgrims
interface BulkPrintProps {
  pilgrims: Pilgrim[];
  visible: boolean;
  onClose: () => void;
}

export function BulkPrintBadges({ pilgrims, visible, onClose }: BulkPrintProps) {
  const handleBulkPrint = () => {
    if (Platform.OS === 'web' && pilgrims.length > 0) {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        const badgesHtml = pilgrims.map(pilgrim => `
          <div class="badge">
            <div class="header">
              <div class="title">🕋 Pilgrim Tracker</div>
            </div>
            <div class="content">
              <div class="qr-container">
                <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(pilgrim.qr_code_value)}" width="80" height="80" />
              </div>
              <div class="info">
                <div class="name">${pilgrim.full_name}</div>
                <div class="details">${pilgrim.passport_number}</div>
                <div class="details">${pilgrim.nationality}</div>
                ${pilgrim.group_name ? `<div class="group">${pilgrim.group_name}</div>` : ''}
              </div>
            </div>
            <div class="footer">Scan QR at checkpoint</div>
          </div>
        `).join('');

        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Pilgrim Badges (${pilgrims.length})</title>
            <style>
              * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
              }
              body {
                font-family: Arial, sans-serif;
                padding: 20px;
                background: #f5f5f5;
              }
              .badges-container {
                display: flex;
                flex-wrap: wrap;
                gap: 20px;
                justify-content: center;
              }
              .badge {
                width: 3.5in;
                height: 2.2in;
                background: white;
                border: 2px solid #1a5f4a;
                border-radius: 12px;
                padding: 16px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: space-between;
                page-break-inside: avoid;
              }
              .header {
                text-align: center;
                width: 100%;
                border-bottom: 1px solid #e0e0e0;
                padding-bottom: 8px;
              }
              .title {
                font-size: 10px;
                color: #1a5f4a;
                font-weight: bold;
                text-transform: uppercase;
                letter-spacing: 1px;
              }
              .content {
                display: flex;
                align-items: center;
                gap: 16px;
                flex: 1;
                padding: 8px 0;
              }
              .qr-container {
                flex-shrink: 0;
              }
              .info {
                flex: 1;
                text-align: left;
              }
              .name {
                font-size: 16px;
                font-weight: bold;
                color: #333;
                margin-bottom: 4px;
              }
              .details {
                font-size: 11px;
                color: #666;
                margin-bottom: 2px;
              }
              .group {
                font-size: 10px;
                color: #1a5f4a;
                font-weight: 600;
                background: #e8f5e9;
                padding: 2px 8px;
                border-radius: 10px;
                display: inline-block;
                margin-top: 4px;
              }
              .footer {
                font-size: 8px;
                color: #999;
                text-align: center;
              }
              @media print {
                body {
                  background: white;
                  padding: 0;
                }
                .badges-container {
                  gap: 10px;
                }
                .badge {
                  border: 2px solid #1a5f4a;
                  margin: 5px;
                }
              }
            </style>
          </head>
          <body>
            <div class="badges-container">
              ${badgesHtml}
            </div>
          </body>
          </html>
        `);
        printWindow.document.close();
        setTimeout(() => {
          printWindow.print();
        }, 1000);
      }
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Print All Badges</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollContent}>
            <View style={styles.summaryCard}>
              <Ionicons name="print-outline" size={48} color="#1a5f4a" />
              <Text style={styles.summaryTitle}>{pilgrims.length} Badges</Text>
              <Text style={styles.summaryText}>
                Print badges for all {pilgrims.length} pilgrims in the current list.
                Each badge includes the pilgrim's name, passport number, and QR code.
              </Text>
            </View>

            <View style={styles.pilgrimsList}>
              <Text style={styles.listTitle}>Pilgrims to print:</Text>
              {pilgrims.slice(0, 10).map((p, i) => (
                <View key={p.id} style={styles.listItem}>
                  <Text style={styles.listNumber}>{i + 1}.</Text>
                  <Text style={styles.listName}>{p.full_name}</Text>
                  <Text style={styles.listPassport}>{p.passport_number}</Text>
                </View>
              ))}
              {pilgrims.length > 10 && (
                <Text style={styles.moreText}>...and {pilgrims.length - 10} more</Text>
              )}
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.printButton} onPress={handleBulkPrint}>
              <Ionicons name="print" size={20} color="#fff" />
              <Text style={styles.printButtonText}>Print All</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  closeBtn: {
    padding: 4,
  },
  previewContainer: {
    padding: 16,
    alignItems: 'center',
  },
  previewLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  badge: {
    width: 320,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#1a5f4a',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  badgeHeader: {
    width: '100%',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingBottom: 8,
    marginBottom: 12,
  },
  badgeTitle: {
    fontSize: 10,
    color: '#1a5f4a',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'center',
  },
  badgeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  },
  qrContainer: {
    padding: 4,
  },
  badgeInfo: {
    flex: 1,
  },
  badgeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  badgeDetails: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  groupBadge: {
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  groupText: {
    fontSize: 10,
    color: '#1a5f4a',
    fontWeight: '600',
  },
  badgeFooter: {
    fontSize: 8,
    color: '#999',
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    gap: 12,
  },
  printButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#1a5f4a',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  printButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '500',
  },
  scrollContent: {
    maxHeight: 400,
  },
  summaryCard: {
    padding: 24,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  summaryTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 12,
  },
  summaryText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  pilgrimsList: {
    padding: 16,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  listNumber: {
    fontSize: 12,
    color: '#999',
    width: 24,
  },
  listName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  listPassport: {
    fontSize: 12,
    color: '#666',
  },
  moreText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    marginTop: 8,
    textAlign: 'center',
  },
});
