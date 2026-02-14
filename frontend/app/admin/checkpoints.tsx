import React, { useEffect, useState } from 'react';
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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/Icon';
import * as api from '../../src/services/api';
import type { Checkpoint } from '../../src/types';

const CHECKPOINT_TYPES = [
  { value: 'departure', label: 'Departure', icon: 'airplane-outline' },
  { value: 'arrival', label: 'Arrival', icon: 'airplane' },
  { value: 'accommodation', label: 'Accommodation', icon: 'bed-outline' },
  { value: 'religious', label: 'Religious', icon: 'heart-outline' },
  { value: 'standard', label: 'Standard', icon: 'location-outline' },
];

export default function CheckpointsScreen() {
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingCheckpoint, setEditingCheckpoint] = useState<Checkpoint | null>(null);
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState('standard');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadCheckpoints();
  }, []);

  const loadCheckpoints = async () => {
    try {
      const data = await api.getCheckpoints();
      setCheckpoints(data);
    } catch (error) {
      console.error('Failed to load checkpoints:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      Alert.alert('Error', 'Checkpoint name is required');
      return;
    }

    setIsSaving(true);
    try {
      if (editingCheckpoint) {
        await api.updateCheckpoint(editingCheckpoint.id, { name: formName, type: formType });
      } else {
        await api.createCheckpoint({ name: formName, type: formType });
      }
      setShowModal(false);
      resetForm();
      loadCheckpoints();
    } catch (error) {
      Alert.alert('Error', 'Failed to save checkpoint');
    } finally {
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setFormName('');
    setFormType('standard');
    setEditingCheckpoint(null);
  };

  const handleEdit = (checkpoint: Checkpoint) => {
    setEditingCheckpoint(checkpoint);
    setFormName(checkpoint.name);
    setFormType(checkpoint.type);
    setShowModal(true);
  };

  const handleDelete = (checkpoint: Checkpoint) => {
    Alert.alert(
      'Delete Checkpoint',
      `Are you sure you want to delete "${checkpoint.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteCheckpoint(checkpoint.id);
              loadCheckpoints();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete checkpoint');
            }
          },
        },
      ]
    );
  };

  const getTypeInfo = (type: string) => {
    return CHECKPOINT_TYPES.find((t) => t.value === type) || CHECKPOINT_TYPES[4];
  };

  const renderCheckpoint = ({ item }: { item: Checkpoint }) => {
    const typeInfo = getTypeInfo(item.type);
    return (
      <View style={styles.checkpointCard}>
        <View style={styles.checkpointIcon}>
          <Ionicons name={typeInfo.icon as any} size={24} color="#1a5f4a" />
        </View>
        <View style={styles.checkpointInfo}>
          <Text style={styles.checkpointName}>{item.name}</Text>
          <Text style={styles.checkpointType}>{typeInfo.label}</Text>
        </View>
        <TouchableOpacity style={styles.actionButton} onPress={() => handleEdit(item)}>
          <Ionicons name="pencil" size={20} color="#2196f3" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => handleDelete(item)}>
          <Ionicons name="trash" size={20} color="#f44336" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1a5f4a" />
          </View>
        ) : (
          <FlatList
            data={checkpoints}
            renderItem={renderCheckpoint}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadCheckpoints(); }} />
            }
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="location-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No checkpoints yet</Text>
              </View>
            }
          />
        )}

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetForm();
            setShowModal(true);
          }}
        >
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>

        <Modal
          visible={showModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalOverlay}
          >
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>
                {editingCheckpoint ? 'Edit Checkpoint' : 'New Checkpoint'}
              </Text>
              
              <Text style={styles.inputLabel}>Name</Text>
              <TextInput
                style={styles.modalInput}
                value={formName}
                onChangeText={setFormName}
                placeholder="Checkpoint name"
              />

              <Text style={styles.inputLabel}>Type</Text>
              <View style={styles.typeGrid}>
                {CHECKPOINT_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type.value}
                    style={[styles.typeOption, formType === type.value && styles.typeOptionActive]}
                    onPress={() => setFormType(type.value)}
                  >
                    <Ionicons
                      name={type.icon as any}
                      size={20}
                      color={formType === type.value ? '#fff' : '#666'}
                    />
                    <Text style={[styles.typeLabel, formType === type.value && styles.typeLabelActive]}>
                      {type.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancel}
                  onPress={() => setShowModal(false)}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalSave, isSaving && styles.modalSaveDisabled]}
                  onPress={handleSave}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.modalSaveText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
  },
  checkpointCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  checkpointIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e8f5e9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  checkpointInfo: {
    flex: 1,
  },
  checkpointName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  checkpointType: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  actionButton: {
    padding: 8,
  },
  addButton: {
    position: 'absolute',
    bottom: 24,
    right: 24,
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
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
    marginBottom: 16,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  typeOptionActive: {
    backgroundColor: '#1a5f4a',
  },
  typeLabel: {
    marginLeft: 6,
    fontSize: 14,
    color: '#666',
  },
  typeLabelActive: {
    color: '#fff',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  modalCancel: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  modalCancelText: {
    fontSize: 16,
    color: '#666',
  },
  modalSave: {
    backgroundColor: '#1a5f4a',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginLeft: 12,
  },
  modalSaveDisabled: {
    opacity: 0.7,
  },
  modalSaveText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
});
