import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../../src/services/api';
import type { Pilgrim, Group } from '../../src/types';

export default function PilgrimFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!id;

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [showGroupPicker, setShowGroupPicker] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    passport_number: '',
    nationality: '',
    date_of_birth: '',
    gender: 'male' as 'male' | 'female',
    health_notes: '',
    assistance_needed: false,
    group_id: '' as string | undefined,
  });
  const [selectedGroupName, setSelectedGroupName] = useState('');

  useEffect(() => {
    loadGroups();
    if (isEditing) {
      loadPilgrim();
    }
  }, [id]);

  const loadGroups = async () => {
    try {
      const data = await api.getGroups();
      setGroups(data);
    } catch (error) {
      console.error('Failed to load groups:', error);
    }
  };

  const loadPilgrim = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const pilgrims = await api.getPilgrims();
      const pilgrim = pilgrims.find(p => p.id === id);
      if (pilgrim) {
        setForm({
          full_name: pilgrim.full_name,
          passport_number: pilgrim.passport_number,
          nationality: pilgrim.nationality,
          date_of_birth: pilgrim.date_of_birth,
          gender: pilgrim.gender,
          health_notes: pilgrim.health_notes || '',
          assistance_needed: pilgrim.assistance_needed,
          group_id: pilgrim.group_id,
        });
        if (pilgrim.group_name) {
          setSelectedGroupName(pilgrim.group_name);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load pilgrim');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!form.full_name.trim() || !form.passport_number.trim()) {
      Alert.alert('Error', 'Name and passport number are required');
      return;
    }

    setIsSaving(true);
    try {
      const data = {
        ...form,
        group_id: form.group_id || undefined,
      };

      if (isEditing && id) {
        await api.updatePilgrim(id, data);
      } else {
        await api.createPilgrim(data);
      }
      router.back();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save pilgrim');
    } finally {
      setIsSaving(false);
    }
  };

  const selectGroup = (group: Group | null) => {
    setForm({ ...form, group_id: group?.id });
    setSelectedGroupName(group?.name || '');
    setShowGroupPicker(false);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a5f4a" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Full Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              value={form.full_name}
              onChangeText={(text) => setForm({ ...form, full_name: text })}
              placeholder="Enter full name"
            />
          </View>

          {/* Passport Number */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Passport Number *</Text>
            <TextInput
              style={styles.input}
              value={form.passport_number}
              onChangeText={(text) => setForm({ ...form, passport_number: text })}
              placeholder="Enter passport number"
              autoCapitalize="characters"
            />
          </View>

          {/* Nationality */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nationality</Text>
            <TextInput
              style={styles.input}
              value={form.nationality}
              onChangeText={(text) => setForm({ ...form, nationality: text })}
              placeholder="Enter nationality"
            />
          </View>

          {/* Date of Birth */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date of Birth</Text>
            <TextInput
              style={styles.input}
              value={form.date_of_birth}
              onChangeText={(text) => setForm({ ...form, date_of_birth: text })}
              placeholder="YYYY-MM-DD"
            />
          </View>

          {/* Gender */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Gender</Text>
            <View style={styles.genderRow}>
              <TouchableOpacity
                style={[styles.genderOption, form.gender === 'male' && styles.genderOptionActive]}
                onPress={() => setForm({ ...form, gender: 'male' })}
              >
                <Ionicons
                  name="male"
                  size={20}
                  color={form.gender === 'male' ? '#fff' : '#666'}
                />
                <Text style={[styles.genderText, form.gender === 'male' && styles.genderTextActive]}>
                  Male
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderOption, form.gender === 'female' && styles.genderOptionActive]}
                onPress={() => setForm({ ...form, gender: 'female' })}
              >
                <Ionicons
                  name="female"
                  size={20}
                  color={form.gender === 'female' ? '#fff' : '#666'}
                />
                <Text style={[styles.genderText, form.gender === 'female' && styles.genderTextActive]}>
                  Female
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Group */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Group</Text>
            <TouchableOpacity
              style={styles.selectInput}
              onPress={() => setShowGroupPicker(true)}
            >
              <Text style={selectedGroupName ? styles.selectText : styles.selectPlaceholder}>
                {selectedGroupName || 'Select group'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Health Notes */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Health Notes</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={form.health_notes}
              onChangeText={(text) => setForm({ ...form, health_notes: text })}
              placeholder="Enter any health notes"
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Assistance Needed */}
          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => setForm({ ...form, assistance_needed: !form.assistance_needed })}
          >
            <View style={[styles.checkbox, form.assistance_needed && styles.checkboxChecked]}>
              {form.assistance_needed && <Ionicons name="checkmark" size={16} color="#fff" />}
            </View>
            <Text style={styles.checkboxLabel}>Requires assistance (wheelchair, etc.)</Text>
          </TouchableOpacity>

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>{isEditing ? 'Update Pilgrim' : 'Create Pilgrim'}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>

        {/* Group Picker Modal */}
        {showGroupPicker && (
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerContent}>
              <Text style={styles.pickerTitle}>Select Group</Text>
              <TouchableOpacity
                style={styles.pickerOption}
                onPress={() => selectGroup(null)}
              >
                <Text style={styles.pickerOptionText}>No Group</Text>
              </TouchableOpacity>
              {groups.map((group) => (
                <TouchableOpacity
                  key={group.id}
                  style={styles.pickerOption}
                  onPress={() => selectGroup(group)}
                >
                  <Text style={styles.pickerOptionText}>{group.name}</Text>
                  <Text style={styles.pickerOptionCount}>{group.expected_count} pilgrims</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.pickerCancel}
                onPress={() => setShowGroupPicker(false)}
              >
                <Text style={styles.pickerCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  selectInput: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectText: {
    fontSize: 16,
    color: '#333',
  },
  selectPlaceholder: {
    fontSize: 16,
    color: '#999',
  },
  genderRow: {
    flexDirection: 'row',
  },
  genderOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  genderOptionActive: {
    backgroundColor: '#1a5f4a',
    borderColor: '#1a5f4a',
  },
  genderText: {
    marginLeft: 8,
    fontSize: 16,
    color: '#666',
  },
  genderTextActive: {
    color: '#fff',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#1a5f4a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxChecked: {
    backgroundColor: '#1a5f4a',
  },
  checkboxLabel: {
    fontSize: 15,
    color: '#333',
  },
  saveButton: {
    backgroundColor: '#1a5f4a',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  pickerContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '60%',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  pickerOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  pickerOptionText: {
    fontSize: 16,
    color: '#333',
  },
  pickerOptionCount: {
    fontSize: 14,
    color: '#666',
  },
  pickerCancel: {
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  pickerCancelText: {
    fontSize: 16,
    color: '#666',
  },
});
