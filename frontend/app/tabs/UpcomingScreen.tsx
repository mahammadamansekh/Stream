import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../utils/constants';
import api from '../../services/api';

interface Video {
  id: string;
  title: string;
  description: string;
  releaseDate: string;
  thumbnailUrl?: string;
  category: string;
  duration: number;
  isReminderSet: boolean;
  views?: number;
  isFree?: boolean;
}

export default function UpcomingScreen() {
  const [upcomingVideos, setUpcomingVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ==================== API FUNCTIONS ====================

  // Fetch upcoming videos from API
  const fetchUpcomingVideos = async () => {
    try {
      console.log('📡 Fetching upcoming videos...');
      const response = await api.get('/posters/upcoming');
      
      console.log('API Response:', response.data);
      
      if (response.data.success && response.data.data) {
        const videos: Video[] = response.data.data.map((video: any) => ({
          id: video._id || video.id,
          title: video.title || 'Untitled Video',
          description: video.description || 'No description available',
          releaseDate: video.releaseDate || video.createdAt || new Date().toISOString(),
          thumbnailUrl: video.thumbnailUrl,
          category: video.category || 'Uncategorized',
          duration: video.duration || 0,
          isReminderSet: video.isReminderSet || false,
          views: video.views || 0,
          isFree: video.isFree || false,
        }));
        
        setUpcomingVideos(videos);
        console.log(`✅ Loaded ${videos.length} upcoming videos`);
      } else {
        console.warn('⚠️ No upcoming videos found in response');
        console.log('Response:', response.data);
        setUpcomingVideos([]);
      }
    } catch (error: any) {
      console.error('❌ Error fetching upcoming videos:', error.message);
      console.error('Error status:', error.response?.status);
      console.error('Error data:', error.response?.data);
      
      // If API fails, show fallback message
      console.log('ℹ️ Using fallback data for upcoming videos');
      
      // Fallback: Show recently uploaded videos
      try {
        console.log('🔄 Trying to fetch recent videos as fallback...');
        const recentResponse = await api.get('/videos?limit=5&sort=-createdAt');
        
        if (recentResponse.data.success && recentResponse.data.data?.videos) {
          const recentVideos: Video[] = recentResponse.data.data.videos.map((video: any) => ({
            id: video._id || video.id,
            title: video.title || 'Recent Video',
            description: video.description || 'Newly uploaded content',
            releaseDate: video.createdAt || new Date().toISOString(),
            thumbnailUrl: video.thumbnailUrl,
            category: video.category || 'General',
            duration: video.duration || 0,
            isReminderSet: false,
            views: video.views || 0,
            isFree: video.isFree || false,
          }));
          
          setUpcomingVideos(recentVideos);
          console.log(`✅ Loaded ${recentVideos.length} recent videos as fallback`);
        } else {
          // Ultimate fallback: empty array
          setUpcomingVideos([]);
        }
      } catch (fallbackError) {
        console.error('❌ Fallback also failed:', fallbackError);
        setUpcomingVideos([]);
      }
    }
  };

  // Toggle reminder for a video
  const toggleReminder = async (videoId: string) => {
    try {
      const video = upcomingVideos.find(v => v.id === videoId);
      if (!video) return;

      const newReminderState = !video.isReminderSet;
      
      try {
        // Try to call the API
        const response = await api.post(`/videos/${videoId}/reminder`, {
          isReminderSet: newReminderState,
        });

        if (response.data.success) {
          // Update local state
          setUpcomingVideos(prev => 
            prev.map(v => 
              v.id === videoId 
                ? { ...v, isReminderSet: newReminderState }
                : v
            )
          );
          
          if (newReminderState) {
            Alert.alert('Reminder Set', `You'll be notified when "${video.title}" is released!`);
          } else {
            Alert.alert('Reminder Removed', `Reminder for "${video.title}" has been removed.`);
          }
        }
      } catch (apiError: any) {
        // If API fails, still update UI locally
        console.warn('⚠️ Reminder API not available, updating UI locally');
        setUpcomingVideos(prev => 
          prev.map(v => 
            v.id === videoId 
              ? { ...v, isReminderSet: newReminderState }
              : v
          )
        );
        
        if (newReminderState) {
          Alert.alert('Reminder Set', `You'll be notified when "${video.title}" is released!`);
        } else {
          Alert.alert('Reminder Removed', `Reminder for "${video.title}" has been removed.`);
        }
      }
    } catch (error: any) {
      console.error('❌ Error toggling reminder:', error.message);
    }
  };

  // ==================== HELPER FUNCTIONS ====================

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Coming Soon';
      }
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const eventDate = new Date(date);
      eventDate.setHours(0, 0, 0, 0);
      
      if (eventDate.getTime() === today.getTime()) {
        return 'Today';
      } else if (eventDate.getTime() === tomorrow.getTime()) {
        return 'Tomorrow';
      } else {
        return date.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric',
          year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
        }).replace(',', '');
      }
    } catch (error) {
      return 'Coming Soon';
    }
  };

  const daysUntilRelease = (dateString: string) => {
    try {
      const releaseDate = new Date(dateString);
      if (isNaN(releaseDate.getTime())) {
        return 'Coming soon';
      }
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      releaseDate.setHours(0, 0, 0, 0);
      
      const diffTime = releaseDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 0) return 'Releases today! 🎉';
      if (diffDays === 1) return 'Tomorrow';
      if (diffDays < 0) return 'Released';
      return `${diffDays} days to go`;
    } catch (error) {
      return 'Coming soon';
    }
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0:00';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:00`;
    }
    return `${minutes}:00`;
  };

  const formatViews = (views: number) => {
    if (!views) return '0 views';
    if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M views`;
    if (views >= 1000) return `${(views / 1000).toFixed(1)}K views`;
    return `${views} views`;
  };

  // ==================== DATA FETCHING ====================

  const loadData = async () => {
    setLoading(true);
    try {
      await fetchUpcomingVideos();
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchUpcomingVideos();
    setRefreshing(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // ==================== RENDER FUNCTIONS ====================

  const renderVideoItem = ({ item }: { item: Video }) => (
    <View style={styles.videoCard}>
      <View style={styles.videoHeader}>
        <View style={styles.releaseBadge}>
          <Ionicons name="time-outline" size={14} color="#fff" />
          <Text style={styles.releaseText}>{formatDate(item.releaseDate)}</Text>
        </View>
        <TouchableOpacity 
          onPress={() => toggleReminder(item.id)}
          style={styles.reminderButton}
          activeOpacity={0.7}
        >
          <Ionicons 
            name={item.isReminderSet ? 'notifications' : 'notifications-outline'} 
            size={20} 
            color={item.isReminderSet ? COLORS.primary : COLORS.gray} 
          />
        </TouchableOpacity>
      </View>
      
      <View style={styles.videoContent}>
        {item.thumbnailUrl ? (
          <Image 
            source={{ uri: item.thumbnailUrl }} 
            style={styles.thumbnail} 
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
            <Ionicons name="videocam-outline" size={40} color={COLORS.gray} />
          </View>
        )}
        <View style={styles.videoInfo}>
          <Text style={styles.videoTitle} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.videoDescription} numberOfLines={2}>
            {item.description || 'No description available'}
          </Text>
          
          <View style={styles.videoMeta}>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={12} color={COLORS.gray} />
              <Text style={styles.metaText}>{formatDuration(item.duration)}</Text>
            </View>
            
            {item.views !== undefined && (
              <View style={styles.metaItem}>
                <Ionicons name="eye-outline" size={12} color={COLORS.gray} />
                <Text style={styles.metaText}>{formatViews(item.views)}</Text>
              </View>
            )}
            
            {item.isFree && (
              <View style={styles.freeBadge}>
                <Ionicons name="lock-open-outline" size={10} color={COLORS.success} />
                <Text style={styles.freeText}>Free</Text>
              </View>
            )}
          </View>
          
          {item.category && (
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{item.category}</Text>
            </View>
          )}
          
          <View style={styles.countdownContainer}>
            <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
            <Text style={styles.countdownText}>{daysUntilRelease(item.releaseDate)}</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <Ionicons name="time-outline" size={80} color={COLORS.gray} />
      </View>
      <Text style={styles.emptyTitle}>No Upcoming Videos</Text>
      <Text style={styles.emptyText}>
        There are no upcoming videos at the moment.{'\n'}
        Check back later for new releases!
      </Text>
      <TouchableOpacity 
        style={styles.refreshButton}
        onPress={onRefresh}
        activeOpacity={0.8}
      >
        <Ionicons name="refresh" size={20} color="#fff" />
        <Text style={styles.refreshButtonText}>Refresh</Text>
      </TouchableOpacity>
    </View>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>Upcoming Videos</Text>
      <Text style={styles.headerSubtitle}>
        {upcomingVideos.length > 0 
          ? `${upcomingVideos.length} videos coming soon`
          : 'New videos coming soon'}
      </Text>
    </View>
  );

  // ==================== MAIN RETURN ====================

  return (
    <View style={styles.container}>
      {renderHeader()}
      
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading upcoming videos...</Text>
        </View>
      ) : upcomingVideos.length > 0 ? (
        <FlatList
          data={upcomingVideos}
          keyExtractor={(item) => item.id}
          renderItem={renderVideoItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.statsBar}>
              <Text style={styles.statsText}>
                {upcomingVideos.length} video{upcomingVideos.length !== 1 ? 's' : ''} coming soon
              </Text>
              <TouchableOpacity onPress={onRefresh} style={styles.refreshSmallButton}>
                <Ionicons name="refresh" size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        renderEmptyState()
      )}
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
    padding: 24,
    paddingTop: 48,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.dark,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
    borderRadius: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  statsText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.primary,
  },
  refreshSmallButton: {
    padding: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    paddingTop: 8,
  },
  videoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 16,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  videoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  releaseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  releaseText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  reminderButton: {
    padding: 4,
  },
  videoContent: {
    flexDirection: 'row',
  },
  thumbnail: {
    width: 100,
    height: 80,
    borderRadius: 8,
  },
  thumbnailPlaceholder: {
    backgroundColor: COLORS.grayLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoInfo: {
    flex: 1,
    marginLeft: 12,
  },
  videoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.dark,
    marginBottom: 4,
  },
  videoDescription: {
    fontSize: 12,
    color: COLORS.gray,
    marginBottom: 8,
    lineHeight: 16,
  },
  videoMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  metaText: {
    fontSize: 11,
    color: COLORS.gray,
    marginLeft: 4,
  },
  freeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(81, 207, 102, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  freeText: {
    fontSize: 10,
    color: COLORS.success,
    fontWeight: '500',
    marginLeft: 2,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(78, 205, 196, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  categoryText: {
    fontSize: 11,
    color: COLORS.secondary,
    fontWeight: '500',
  },
  countdownContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countdownText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '500',
    marginLeft: 6,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.gray,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    backgroundColor: '#fff',
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.dark,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  refreshButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
});