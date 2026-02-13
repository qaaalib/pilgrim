import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../../src/services/api';
import type { MRZData, Group } from '../../src/types';

type ScanMode = 'camera' | 'file' | 'manual';

export default function MRZScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanMode, setScanMode] = useState<ScanMode>('file');
  const [isProcessing, setIsProcessing] = useState(false);
  const [manualMRZ, setManualMRZ] = useState('');
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>();
  const [showGroupPicker, setShowGroupPicker] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  
  // Extracted data for editing
  const [extractedData, setExtractedData] = useState<MRZData | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    passport_number: '',
    nationality: '',
    date_of_birth: '',
    gender: 'male' as 'male' | 'female',
    passport_expiry: '',
    health_notes: '',
    assistance_needed: false,
  });
  
  const cameraRef = useRef<any>(null);

  React.useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = async () => {
    try {
      const data = await api.getGroups();
      setGroups(data);
    } catch (error) {
      console.error('Failed to load groups:', error);
    }
  };

  const parseMRZ = async () => {
    if (!manualMRZ.trim()) {
      Alert.alert('Error', 'Please enter MRZ text (2 lines)');
      return;
    }

    setIsProcessing(true);
    try {
      const result = await api.parseMRZText(manualMRZ);
      if (result.success && result.data) {
        setExtractedData(result.data);
        setEditForm({
          full_name: result.data.full_name,
          passport_number: result.data.passport_number,
          nationality: result.data.nationality,
          date_of_birth: result.data.date_of_birth,
          gender: result.data.gender,
          passport_expiry: result.data.passport_expiry,
          health_notes: '',
          assistance_needed: false,
        });
      } else {
        Alert.alert('Parse Error', result.error || 'Failed to parse MRZ');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to parse MRZ');
    } finally {
      setIsProcessing(false);
    }
  };

  const takePicture = async () => {
    if (!cameraRef.current) return;
    
    setIsProcessing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.8,
      });
      
      if (photo.base64) {
        await processImageOCR(photo.base64);
      }
    } catch (error: any) {
      Alert.alert('Error', 'Camera capture failed');
      setIsProcessing(false);
    }
  };

  const [pendingBase64, setPendingBase64] = useState<string | null>(null);

  const pickImage = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant access to your photo library to select passport images.');
        return;
      }

      // Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        
        if (asset.base64) {
          setPendingBase64(asset.base64);
          setIsProcessing(true);
          await processImageOCR(asset.base64);
        } else {
          // On web, base64 might not be available directly
          // Store the URI and let user manually trigger processing
          console.log('Base64 not available, image URI:', asset.uri);
          setPendingBase64(null);
          Alert.alert(
            'Image Selected', 
            'Image loaded. Tap "Extract Data" to process the passport.',
            [{ text: 'OK' }]
          );
        }
      }
    } catch (error: any) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const processSelectedImage = async () => {
    if (!selectedImage) {
      Alert.alert('Error', 'No image selected');
      return;
    }

    setIsProcessing(true);
    try {
      // Try to fetch the image and convert to base64
      const response = await fetch(selectedImage);
      const blob = await response.blob();
      
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64data = reader.result as string;
        // Remove the data:image/xxx;base64, prefix
        const base64 = base64data.split(',')[1];
        if (base64) {
          await processImageOCR(base64);
        } else {
          Alert.alert('Error', 'Could not process image. Please try manual entry.');
          setIsProcessing(false);
        }
      };
      reader.onerror = () => {
        Alert.alert('Error', 'Failed to read image file');
        setIsProcessing(false);
      };
      reader.readAsDataURL(blob);
    } catch (error: any) {
      console.error('Image processing error:', error);
      Alert.alert('Error', 'Failed to process image. Please try manual entry.');
      setIsProcessing(false);
    }
  };

  const processImageOCR = async (base64Image: string) => {
    try {
      const result = await api.parseMRZImage(base64Image);
      if (result.success && result.data) {
        setExtractedData(result.data);
        setEditForm({
          full_name: result.data.full_name,
          passport_number: result.data.passport_number,
          nationality: result.data.nationality,
          date_of_birth: result.data.date_of_birth,
          gender: result.data.gender,
          passport_expiry: result.data.passport_expiry,
          health_notes: '',
          assistance_needed: false,
        });
      } else {
        Alert.alert(
          'Scan Failed',
          result.error || 'Could not read MRZ from image. Please ensure the MRZ zone (bottom of passport) is clearly visible.',
          [
            { text: 'Try Another Image', onPress: () => setSelectedImage(null) },
            { text: 'Manual Entry', onPress: () => setScanMode('manual') },
          ]
        );
      }
    } catch (error: any) {
      console.error('OCR processing error:', error);
      const errorMessage = error.response?.status === 403 
        ? 'Session expired. Please log in again.'
        : error.response?.status === 401
        ? 'Not authorized. Please log in again.'
        : error.response?.data?.detail || error.message || 'OCR processing failed.';
      
      Alert.alert(
        'Processing Error', 
        errorMessage,
        [
          { text: 'Try Again', onPress: () => processSelectedImage() },
          { text: 'Manual Entry', onPress: () => setScanMode('manual') },
        ]
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const savePilgrim = async () => {
    if (!editForm.full_name.trim() || !editForm.passport_number.trim()) {
      Alert.alert('Error', 'Name and passport number are required');
      return;
    }

    setIsProcessing(true);
    try {
      await api.createPilgrim({
        full_name: editForm.full_name,
        passport_number: editForm.passport_number,
        nationality: editForm.nationality,
        date_of_birth: editForm.date_of_birth,
        gender: editForm.gender,
        health_notes: editForm.health_notes,
        assistance_needed: editForm.assistance_needed,
        group_id: selectedGroupId,
        passport_expiry: editForm.passport_expiry,
      });
      
      Alert.alert('Success', 'Pilgrim created successfully', [
        {
          text: 'Scan Another',
          onPress: () => {
            setExtractedData(null);
            setManualMRZ('');
            setEditForm({
              full_name: '',
              passport_number: '',
              nationality: '',
              date_of_birth: '',
              gender: 'male',
              passport_expiry: '',
              health_notes: '',
              assistance_needed: false,
            });
          },
        },
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create pilgrim');
    } finally {
      setIsProcessing(false);
    }
  };

  // If we have extracted data, show the edit form
  if (extractedData) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <ScrollView contentContainerStyle={styles.formContainer}>
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={24} color="#4caf50" />
              <Text style={styles.successText}>Passport data extracted</Text>
            </View>

            {/* Full Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                style={styles.input}
                value={editForm.full_name}
                onChangeText={(text) => setEditForm({ ...editForm, full_name: text })}
              />
            </View>

            {/* Passport Number */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Passport Number *</Text>
              <TextInput
                style={styles.input}
                value={editForm.passport_number}
                onChangeText={(text) => setEditForm({ ...editForm, passport_number: text })}
              />
            </View>

            {/* Nationality */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nationality</Text>
              <TextInput
                style={styles.input}
                value={editForm.nationality}
                onChangeText={(text) => setEditForm({ ...editForm, nationality: text })}
              />
            </View>

            {/* Date of Birth */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Date of Birth</Text>
              <TextInput
                style={styles.input}
                value={editForm.date_of_birth}
                onChangeText={(text) => setEditForm({ ...editForm, date_of_birth: text })}
                placeholder="YYYY-MM-DD"
              />
            </View>

            {/* Gender */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.genderRow}>
                <TouchableOpacity
                  style={[styles.genderOption, editForm.gender === 'male' && styles.genderOptionActive]}
                  onPress={() => setEditForm({ ...editForm, gender: 'male' })}
                >
                  <Ionicons name="male" size={20} color={editForm.gender === 'male' ? '#fff' : '#666'} />
                  <Text style={[styles.genderText, editForm.gender === 'male' && styles.genderTextActive]}>Male</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.genderOption, editForm.gender === 'female' && styles.genderOptionActive]}
                  onPress={() => setEditForm({ ...editForm, gender: 'female' })}
                >
                  <Ionicons name="female" size={20} color={editForm.gender === 'female' ? '#fff' : '#666'} />
                  <Text style={[styles.genderText, editForm.gender === 'female' && styles.genderTextActive]}>Female</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Group Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Group</Text>
              <TouchableOpacity
                style={styles.selectInput}
                onPress={() => setShowGroupPicker(true)}
              >
                <Text style={selectedGroupId ? styles.selectText : styles.selectPlaceholder}>
                  {groups.find(g => g.id === selectedGroupId)?.name || 'Select group'}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {/* Health Notes */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Health Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={editForm.health_notes}
                onChangeText={(text) => setEditForm({ ...editForm, health_notes: text })}
                placeholder="Any health conditions..."
                multiline
                numberOfLines={3}
              />
            </View>

            {/* Assistance Needed */}
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setEditForm({ ...editForm, assistance_needed: !editForm.assistance_needed })}
            >
              <View style={[styles.checkbox, editForm.assistance_needed && styles.checkboxChecked]}>
                {editForm.assistance_needed && <Ionicons name="checkmark" size={16} color="#fff" />}
              </View>
              <Text style={styles.checkboxLabel}>Requires assistance</Text>
            </TouchableOpacity>

            {/* Action Buttons */}
            <TouchableOpacity
              style={[styles.saveButton, isProcessing && styles.buttonDisabled]}
              onPress={savePilgrim}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Create Pilgrim</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.rescanButton}
              onPress={() => {
                setExtractedData(null);
                setManualMRZ('');
              }}
            >
              <Text style={styles.rescanButtonText}>Scan Another Passport</Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Group Picker */}
          {showGroupPicker && (
            <View style={styles.pickerOverlay}>
              <View style={styles.pickerContent}>
                <Text style={styles.pickerTitle}>Select Group</Text>
                <TouchableOpacity style={styles.pickerOption} onPress={() => { setSelectedGroupId(undefined); setShowGroupPicker(false); }}>
                  <Text style={styles.pickerOptionText}>No Group</Text>
                </TouchableOpacity>
                {groups.map(group => (
                  <TouchableOpacity
                    key={group.id}
                    style={styles.pickerOption}
                    onPress={() => { setSelectedGroupId(group.id); setShowGroupPicker(false); }}
                  >
                    <Text style={styles.pickerOptionText}>{group.name}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.pickerCancel} onPress={() => setShowGroupPicker(false)}>
                  <Text style={styles.pickerCancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Initial scan/entry mode
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        {/* Mode Tabs */}
        <View style={styles.modeTabs}>
          <TouchableOpacity
            style={[styles.modeTab, scanMode === 'file' && styles.modeTabActive]}
            onPress={() => setScanMode('file')}
          >
            <Ionicons name="image-outline" size={18} color={scanMode === 'file' ? '#1a5f4a' : '#666'} />
            <Text style={[styles.modeTabText, scanMode === 'file' && styles.modeTabTextActive]}>From File</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeTab, scanMode === 'camera' && styles.modeTabActive]}
            onPress={() => setScanMode('camera')}
          >
            <Ionicons name="camera-outline" size={18} color={scanMode === 'camera' ? '#1a5f4a' : '#666'} />
            <Text style={[styles.modeTabText, scanMode === 'camera' && styles.modeTabTextActive]}>Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeTab, scanMode === 'manual' && styles.modeTabActive]}
            onPress={() => setScanMode('manual')}
          >
            <Ionicons name="create-outline" size={18} color={scanMode === 'manual' ? '#1a5f4a' : '#666'} />
            <Text style={[styles.modeTabText, scanMode === 'manual' && styles.modeTabTextActive]}>Manual</Text>
          </TouchableOpacity>
        </View>

        {/* File Upload Mode */}
        {scanMode === 'file' && (
          <ScrollView contentContainerStyle={styles.fileContainer}>
            <View style={styles.fileUploadArea}>
              {selectedImage ? (
                <View style={styles.selectedImageContainer}>
                  <Image source={{ uri: selectedImage }} style={styles.selectedImage} resizeMode="contain" />
                  <TouchableOpacity 
                    style={styles.removeImageButton}
                    onPress={() => {
                      setSelectedImage(null);
                      setPendingBase64(null);
                    }}
                  >
                    <Ionicons name="close-circle" size={28} color="#f44336" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
                  <Ionicons name="cloud-upload-outline" size={48} color="#1a5f4a" />
                  <Text style={styles.uploadTitle}>Select Passport Image</Text>
                  <Text style={styles.uploadSubtitle}>Tap to choose from gallery</Text>
                </TouchableOpacity>
              )}
            </View>

            {isProcessing && (
              <View style={styles.processingOverlay}>
                <ActivityIndicator size="large" color="#1a5f4a" />
                <Text style={styles.processingText}>Extracting passport data...</Text>
              </View>
            )}

            {/* Show Extract Data button when image is selected but not processed */}
            {selectedImage && !isProcessing && !extractedData && (
              <TouchableOpacity 
                style={styles.extractButton} 
                onPress={processSelectedImage}
              >
                <Ionicons name="scan-outline" size={20} color="#fff" />
                <Text style={styles.extractButtonText}>Extract Passport Data</Text>
              </TouchableOpacity>
            )}

            <View style={styles.tipsCard}>
              <Ionicons name="warning-outline" size={20} color="#ff9800" />
              <View style={styles.tipsContent}>
                <Text style={styles.tipsTitle}>Important:</Text>
                <Text style={styles.tipsText}>• Select the ORIGINAL passport image file</Text>
                <Text style={styles.tipsText}>• Do NOT use screenshots - OCR won't work</Text>
                <Text style={styles.tipsText}>• MRZ zone (2 lines at bottom) must be clear</Text>
                <Text style={styles.tipsText}>• If OCR fails, use "Manual" tab to type MRZ</Text>
              </View>
            </View>

            {!selectedImage && (
              <TouchableOpacity style={styles.selectButton} onPress={pickImage}>
                <Ionicons name="images-outline" size={20} color="#fff" />
                <Text style={styles.selectButtonText}>Choose from Gallery</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* Manual Entry Mode */}
        {scanMode === 'manual' && (
          <ScrollView contentContainerStyle={styles.manualContainer}>
            <Text style={styles.manualTitle}>Enter MRZ Text</Text>
            <Text style={styles.manualSubtitle}>
              Enter the two lines from the bottom of the passport
            </Text>
            
            <TextInput
              style={styles.mrzInput}
              value={manualMRZ}
              onChangeText={setManualMRZ}
              placeholder={"P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C<3UTO6908061F9406236ZE184226B<<<<<14"}
              placeholderTextColor="#999"
              multiline
              numberOfLines={3}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={[styles.parseButton, isProcessing && styles.buttonDisabled]}
              onPress={parseMRZ}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="scan" size={20} color="#fff" />
                  <Text style={styles.parseButtonText}>Parse MRZ</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* Camera Mode */}
        {scanMode === 'camera' && (
          <View style={styles.cameraContainer}>
            {permission?.granted ? (
              <CameraView
                ref={cameraRef}
                style={styles.camera}
              >
                <View style={styles.cameraOverlay}>
                  <View style={styles.mrzGuide}>
                    <Text style={styles.guideText}>Position MRZ zone here</Text>
                  </View>
                </View>
                
                <View style={styles.cameraActions}>
                  <TouchableOpacity
                    style={[styles.captureButton, isProcessing && styles.buttonDisabled]}
                    onPress={takePicture}
                    disabled={isProcessing}
                  >
                    {isProcessing ? (
                      <ActivityIndicator color="#fff" size="large" />
                    ) : (
                      <Ionicons name="camera" size={32} color="#fff" />
                    )}
                  </TouchableOpacity>
                </View>
              </CameraView>
            ) : (
              <View style={styles.noPermission}>
                <Ionicons name="camera-outline" size={64} color="#999" />
                <Text style={styles.noPermissionText}>Camera permission required</Text>
                <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
                  <Text style={styles.permissionBtnText}>Grant Permission</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f5f5f5' },
  container: { flex: 1 },
  modeTabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e0e0e0' },
  modeTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 8 },
  modeTabActive: { borderBottomWidth: 2, borderBottomColor: '#1a5f4a' },
  modeTabText: { fontSize: 14, color: '#666' },
  modeTabTextActive: { color: '#1a5f4a', fontWeight: '600' },
  // File upload styles
  fileContainer: { padding: 20, flexGrow: 1 },
  fileUploadArea: { marginBottom: 20 },
  selectedImageContainer: { position: 'relative', alignItems: 'center' },
  selectedImage: { width: '100%', height: 200, borderRadius: 12 },
  removeImageButton: { position: 'absolute', top: 8, right: 8 },
  uploadButton: { backgroundColor: '#fff', borderRadius: 12, padding: 32, alignItems: 'center', borderWidth: 2, borderColor: '#e0e0e0', borderStyle: 'dashed' },
  uploadTitle: { fontSize: 18, fontWeight: '600', color: '#333', marginTop: 12 },
  uploadSubtitle: { fontSize: 14, color: '#666', marginTop: 4 },
  processingOverlay: { alignItems: 'center', padding: 20 },
  processingText: { fontSize: 14, color: '#666', marginTop: 12 },
  tipsCard: { flexDirection: 'row', backgroundColor: '#fff8e1', padding: 16, borderRadius: 12, marginBottom: 20 },
  tipsContent: { flex: 1, marginLeft: 12 },
  tipsTitle: { fontSize: 14, fontWeight: '600', color: '#f57c00', marginBottom: 4 },
  tipsText: { fontSize: 13, color: '#666', marginTop: 2 },
  selectButton: { flexDirection: 'row', backgroundColor: '#1a5f4a', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  selectButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  extractButton: { flexDirection: 'row', backgroundColor: '#ff9800', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16 },
  extractButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  manualContainer: { padding: 20 },
  manualTitle: { fontSize: 22, fontWeight: 'bold', color: '#333', marginBottom: 8 },
  manualSubtitle: { fontSize: 14, color: '#666', marginBottom: 20 },
  mrzInput: { backgroundColor: '#fff', borderRadius: 8, padding: 14, fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', borderWidth: 1, borderColor: '#e0e0e0', minHeight: 80, textAlignVertical: 'top' },
  parseButton: { flexDirection: 'row', backgroundColor: '#1a5f4a', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 20, gap: 8 },
  parseButtonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  buttonDisabled: { opacity: 0.7 },
  cancelBtn: { padding: 16, alignItems: 'center', marginTop: 12 },
  cancelBtnText: { color: '#666', fontSize: 16 },
  cameraContainer: { flex: 1 },
  camera: { flex: 1 },
  cameraOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  mrzGuide: { width: '90%', height: 80, borderWidth: 2, borderColor: '#fff', borderStyle: 'dashed', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  guideText: { color: '#fff', fontSize: 14, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 4 },
  cameraActions: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center' },
  captureButton: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#1a5f4a', alignItems: 'center', justifyContent: 'center' },
  noPermission: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  noPermissionText: { fontSize: 16, color: '#666', marginTop: 16, marginBottom: 20 },
  permissionBtn: { backgroundColor: '#1a5f4a', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  permissionBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  formContainer: { padding: 20 },
  successBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e8f5e9', padding: 12, borderRadius: 8, marginBottom: 20 },
  successText: { color: '#4caf50', fontSize: 14, fontWeight: '500', marginLeft: 8 },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#333', marginBottom: 8 },
  input: { backgroundColor: '#fff', borderRadius: 8, padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#e0e0e0' },
  textArea: { height: 80, textAlignVertical: 'top' },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderOption: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', padding: 14, borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0', gap: 8 },
  genderOptionActive: { backgroundColor: '#1a5f4a', borderColor: '#1a5f4a' },
  genderText: { fontSize: 16, color: '#666' },
  genderTextActive: { color: '#fff' },
  selectInput: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 14, borderWidth: 1, borderColor: '#e0e0e0' },
  selectText: { fontSize: 16, color: '#333' },
  selectPlaceholder: { fontSize: 16, color: '#999' },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#1a5f4a', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  checkboxChecked: { backgroundColor: '#1a5f4a' },
  checkboxLabel: { fontSize: 15, color: '#333' },
  saveButton: { backgroundColor: '#1a5f4a', borderRadius: 12, padding: 16, alignItems: 'center' },
  saveButtonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  rescanButton: { padding: 16, alignItems: 'center', marginTop: 12 },
  rescanButtonText: { color: '#1a5f4a', fontSize: 16 },
  pickerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  pickerContent: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16 },
  pickerTitle: { fontSize: 18, fontWeight: '600', color: '#333', textAlign: 'center', marginBottom: 16 },
  pickerOption: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  pickerOptionText: { fontSize: 16, color: '#333' },
  pickerCancel: { padding: 16, alignItems: 'center', marginTop: 8 },
  pickerCancelText: { fontSize: 16, color: '#666' },
});
