import React, { useState, useEffect } from 'react'; // ✅ useEffect সহ import করুন
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../../utils/constants';
import api from '../../services/api';

import { Poster } from '../../types/index';

const VIDEO_CATEGORIES = [
  'Action',
  'Comedy',
  'Drama', 
  'Documentary',
  'Sci-Fi',
  'Horror',
  'Romance',
  'Animation',
  'Thriller',
  'Fantasy',
  'Adventure',
  'Family',
];

interface UpcomingVideoData {
  title: string;
  description: string;
  category: string;
  releaseDate: string;
  isFree: boolean;
  isFeatured: boolean;
  duration: number; // in seconds
}

export default function UploadUpcomingVideoScreen() {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState<UpcomingVideoData>({
    title: '',
    description: '',
    category: '',
    releaseDate: getNextWeekDate(),
    isFree: false,
    isFeatured: false,
    duration: 0,
  });
  
  // Thumbnail state
  const [thumbnailUri, setThumbnailUri] = useState<string | null>(null);
  
  // Duration state
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('0');
  const [seconds, setSeconds] = useState('0');

  // Helper function to get next week date
  function getNextWeekDate() {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    return nextWeek.toISOString().split('T')[0];
  }

  // ==================== THUMBNAIL PICKER ====================

  const pickThumbnail = async () => {
    try {
      // Request permissions
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Please allow access to your photo library');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets[0]) {
        const selectedImage = result.assets[0];
        setThumbnailUri(selectedImage.uri);
        console.log('✅ Thumbnail selected:', selectedImage.uri);
      }
    } catch (error) {
      console.error('❌ Error picking thumbnail:', error);
      Alert.alert('Error', 'Failed to pick thumbnail');
    }
  };

  // ==================== DURATION CALCULATION ====================

  const calculateDuration = () => {
    const h = parseInt(hours) || 0;
    const m = parseInt(minutes) || 0;
    const s = parseInt(seconds) || 0;
    const totalSeconds = (h * 3600) + (m * 60) + s;
    
    setFormData(prev => ({
      ...prev,
      duration: totalSeconds
    }));
  };

  useEffect(() => {
    calculateDuration();
  }, [hours, minutes, seconds]);

  // ==================== FORM VALIDATION ====================

  const validateForm = (): boolean => {
    if (!formData.title.trim()) {
      Alert.alert('Validation Error', 'Please enter video title');
      return false;
    }
    
    if (!formData.description.trim()) {
      Alert.alert('Validation Error', 'Please enter video description');
      return false;
    }
    
    if (!formData.category) {
      Alert.alert('Validation Error', 'Please select a category');
      return false;
    }
    
    if (!formData.releaseDate) {
      Alert.alert('Validation Error', 'Please select release date');
      return false;
    }
    
    if (!thumbnailUri) {
      Alert.alert('Validation Error', 'Please select a thumbnail');
      return false;
    }
    
    if (formData.duration <= 0) {
      Alert.alert('Validation Error', 'Please enter valid duration');
      return false;
    }
    
    return true;
  };

  // ==================== API FUNCTIONS ====================

  const uploadThumbnail = async (): Promise<string | null> => {
    if (!thumbnailUri) return null;

    try {
      console.log('📤 Uploading thumbnail...');
      
      const formData = new FormData();
      const filename = thumbnailUri.split('/').pop() || 'thumbnail.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('poster', {
        uri: thumbnailUri,
        name: filename,
        type: type,
      } as any);

      const response = await api.post('/posters/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        console.log('✅ Thumbnail uploaded:', response.data.data.url);
        return response.data.data.url;
      }
      
      return null;
    } catch (error: any) {
      console.error('❌ Thumbnail upload error:', error);
      return null;
    }
  };

  const createUpcomingVideo = async (thumbnailUrl: string) => {
    try {
      console.log('📝 Creating upcoming video...');
      
      const videoData = {
        ...formData,
         posterUrl: thumbnailUrl,
        isActive: true,
        isUpcoming: true,
        views: 0,
      };

      const response = await api.post('/posters/create', videoData);
      
      if (response.data.success) {
        console.log('✅ Upcoming video created:', response.data.data);
        return response.data.data;
      }
      
      throw new Error(response.data.message || 'Failed to create video');
    } catch (error: any) {
      console.error('❌ Create video error:', error);
      throw error;
    }
  };

  // ==================== SUBMIT HANDLER ====================

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setUploading(true);
      
      // 1. Upload thumbnail
      const thumbnailUrl = await uploadThumbnail();
      
      if (!thumbnailUrl) {
        Alert.alert('Upload Failed', 'Failed to upload thumbnail');
        return;
      }

      // 2. Create upcoming video record
      const createdVideo = await createUpcomingVideo(thumbnailUrl);
      
      Alert.alert(
        'Success!',
        'Upcoming video added successfully!',
        [
          {
            text: 'Add Another',
            onPress: () => resetForm()
          },
          {
            text: 'View List',
            onPress: () => router.push('/admin/UploadUpcomingVideoScreen')
          }
        ]
      );
      
    } catch (error: any) {
      console.error('❌ Submit error:', error);
      Alert.alert(
        'Upload Failed',
        error.message || 'Failed to add upcoming video'
      );
    } finally {
      setUploading(false);
    }
  };

  // ==================== HELPER FUNCTIONS ====================

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category: '',
      releaseDate: getNextWeekDate(),
      isFree: false,
      isFeatured: false,
      duration: 0,
    });
    setThumbnailUri(null);
    setHours('0');
    setMinutes('0');
    setSeconds('0');
  };

  const formatDuration = (totalSeconds: number): string => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    
    if (h > 0) {
      return `${h}h ${m}m ${s}s`;
    } else if (m > 0) {
      return `${m}m ${s}s`;
    }
    return `${s}s`;
  };

  // ==================== RENDER ====================

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Upcoming Video</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView 
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Thumbnail Upload Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thumbnail</Text>
          <Text style={styles.sectionSubtitle}>
            Upload a poster/thumbnail for the upcoming video
          </Text>
          
          <TouchableOpacity 
            style={styles.thumbnailContainer}
            onPress={pickThumbnail}
            activeOpacity={0.8}
          >
            {thumbnailUri ? (
              <Image 
                source={{ uri: thumbnailUri }} 
                style={styles.thumbnailImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.thumbnailPlaceholder}>
                <Ionicons name="image-outline" size={48} color={COLORS.gray} />
                <Text style={styles.thumbnailText}>Tap to select thumbnail</Text>
                <Text style={styles.thumbnailHint}>
                  Recommended: 1280x720 (16:9)
                </Text>
              </View>
            )}
            
            {thumbnailUri && (
              <TouchableOpacity 
                style={styles.changeThumbnailButton}
                onPress={pickThumbnail}
              >
                <Ionicons name="camera" size={20} color="#fff" />
                <Text style={styles.changeThumbnailText}>Change</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>

        {/* Video Details Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Video Details</Text>
          
          {/* Title */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter video title"
              value={formData.title}
              onChangeText={(text) => setFormData(prev => ({ ...prev, title: text }))}
              placeholderTextColor={COLORS.gray}
            />
          </View>

          {/* Description */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Enter video description"
              value={formData.description}
              onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
              placeholderTextColor={COLORS.gray}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Category */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Category *</Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.categoriesScroll}
            >
              {VIDEO_CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryButton,
                    formData.category === cat && styles.categoryButtonActive
                  ]}
                  onPress={() => setFormData(prev => ({ ...prev, category: cat }))}
                >
                  <Text style={[
                    styles.categoryButtonText,
                    formData.category === cat && styles.categoryButtonTextActive
                  ]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Release Date */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Release Date *</Text>
            <TextInput
              style={styles.input}
              value={formData.releaseDate}
              onChangeText={(text) => setFormData(prev => ({ ...prev, releaseDate: text }))}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.gray}
            />
            <Text style={styles.hint}>
              Format: YYYY-MM-DD (e.g., {getNextWeekDate()})
            </Text>
          </View>

          {/* Duration */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Duration *</Text>
            <View style={styles.durationContainer}>
              <View style={styles.durationInputGroup}>
                <Text style={styles.durationLabel}>Hours</Text>
                <TextInput
                  style={styles.durationInput}
                  value={hours}
                  onChangeText={setHours}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
              
              <View style={styles.durationInputGroup}>
                <Text style={styles.durationLabel}>Minutes</Text>
                <TextInput
                  style={styles.durationInput}
                  value={minutes}
                  onChangeText={setMinutes}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
              
              <View style={styles.durationInputGroup}>
                <Text style={styles.durationLabel}>Seconds</Text>
                <TextInput
                  style={styles.durationInput}
                  value={seconds}
                  onChangeText={setSeconds}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
            </View>
            
            <View style={styles.durationPreview}>
              <Ionicons name="time-outline" size={16} color={COLORS.primary} />
              <Text style={styles.durationPreviewText}>
                Total: {formatDuration(formData.duration)}
              </Text>
            </View>
          </View>

          {/* Toggles */}
          <View style={styles.togglesContainer}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLabelContainer}>
                <Ionicons name="lock-open-outline" size={20} color={COLORS.gray} />
                <Text style={styles.toggleLabel}>Free Video</Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  formData.isFree && styles.toggleButtonActive
                ]}
                onPress={() => setFormData(prev => ({ ...prev, isFree: !prev.isFree }))}
              >
                <Text style={[
                  styles.toggleButtonText,
                  formData.isFree && styles.toggleButtonTextActive
                ]}>
                  {formData.isFree ? 'Yes' : 'No'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleLabelContainer}>
                <Ionicons name="star-outline" size={20} color={COLORS.gray} />
                <Text style={styles.toggleLabel}>Featured</Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  formData.isFeatured && styles.toggleButtonActive
                ]}
                onPress={() => setFormData(prev => ({ ...prev, isFeatured: !prev.isFeatured }))}
              >
                <Text style={[
                  styles.toggleButtonText,
                  formData.isFeatured && styles.toggleButtonTextActive
                ]}>
                  {formData.isFeatured ? 'Yes' : 'No'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity 
          style={[
            styles.submitButton,
            uploading && styles.submitButtonDisabled
          ]}
          onPress={handleSubmit}
          disabled={uploading}
          activeOpacity={0.8}
        >
          {uploading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="cloud-upload" size={20} color="#fff" />
              <Text style={styles.submitButtonText}>Add Upcoming Video</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Preview Note */}
        <View style={styles.noteContainer}>
          <Ionicons name="information-circle" size={20} color={COLORS.primary} />
          <Text style={styles.noteText}>
            This will create an upcoming video entry. The actual video file can be uploaded later.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ==================== STYLES ====================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.dark,
  },
  headerRight: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.dark,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 16,
  },
  thumbnailContainer: {
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.grayLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  thumbnailText: {
    fontSize: 16,
    color: COLORS.gray,
    marginTop: 12,
    marginBottom: 4,
  },
  thumbnailHint: {
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'center',
  },
  changeThumbnailButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  changeThumbnailText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.dark,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: COLORS.dark,
    backgroundColor: '#f8f9fa',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  hint: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  categoriesScroll: {
    marginHorizontal: -4,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  categoryButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  categoryButtonText: {
    fontSize: 12,
    color: COLORS.gray,
    fontWeight: '500',
  },
  categoryButtonTextActive: {
    color: '#fff',
  },
  durationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  durationInputGroup: {
    flex: 1,
    marginHorizontal: 4,
  },
  durationLabel: {
    fontSize: 12,
    color: COLORS.gray,
    marginBottom: 4,
    textAlign: 'center',
  },
  durationInput: {
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: COLORS.dark,
    backgroundColor: '#f8f9fa',
    textAlign: 'center',
    fontWeight: '500',
  },
  durationPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    borderRadius: 8,
  },
  durationPreviewText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
    marginLeft: 6,
  },
  togglesContainer: {
    marginTop: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  toggleLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toggleLabel: {
    fontSize: 14,
    color: COLORS.dark,
    marginLeft: 8,
  },
  toggleButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e9ecef',
    minWidth: 60,
    alignItems: 'center',
  },
  toggleButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  toggleButtonText: {
    fontSize: 14,
    color: COLORS.gray,
    fontWeight: '500',
  },
  toggleButtonTextActive: {
    color: '#fff',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(51, 154, 240, 0.1)',
    padding: 16,
    borderRadius: 8,
    marginBottom: 32,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.info,
    marginLeft: 8,
    lineHeight: 18,
  },
});