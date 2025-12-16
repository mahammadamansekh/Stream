// import React, { useState, useRef, useEffect } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   Dimensions,
//   Alert,
//   ActivityIndicator,
//   ScrollView,
// } from 'react-native';
// import { useLocalSearchParams, router } from 'expo-router';
// import { Ionicons } from '@expo/vector-icons';
// import { Video, AVPlaybackStatus } from 'expo-av';
// import { COLORS } from '../../utils/constants';
// import { videoService } from '../../services/video';
// import { Video as VideoType } from '../../types';

// const { width } = Dimensions.get('window');
// const VIDEO_HEIGHT = width * (9 / 16);

// export default function VideoPlayerScreen() {
//   const { id } = useLocalSearchParams();
//   const videoId = Array.isArray(id) ? id[0] : id;

//   const videoRef = useRef<Video>(null);

//   const [video, setVideo] = useState<VideoType | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');

//   const [isPlaying, setIsPlaying] = useState(false);
//   const [showControls, setShowControls] = useState(true);
//   const [currentTime, setCurrentTime] = useState(0);
//   const [duration, setDuration] = useState(0);

//   // ============================
//   // Fetch video from backend
//   // ============================
//   useEffect(() => {
//     const fetchVideo = async () => {
//       if (!videoId) {
//         setError('No video ID provided');
//         setLoading(false);
//         return;
//       }

//       try {
//         console.log('🎬 Fetching video ID:', videoId);
//         const response = await videoService.getVideoById(videoId);

//         if (response.success && response.data) {
//           console.log('✅ Video loaded:', response.data.title);
//           setVideo(response.data);
//         } else {
//           setError(response.message || 'Failed to load video');
//           Alert.alert('Error', 'Video not found');
//         }
//       } catch (err) {
//         console.error('❌ Error fetching video:', err);
//         setError('Failed to load video');
//         Alert.alert('Error', 'Failed to load video');
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchVideo();
//   }, [videoId]);

//   // ============================
//   // ✅ FIXED: Correct video URL
//   // ============================
//   const getVideoUrl = (): string => {
//     if (!video || !video.url) {
//       console.log('❌ No video URL found');
//       return '';
//     }

//     const url = video.url.trim();
//     console.log('🎥 Playing video URL:', url);
//     return url;
//   };

//   const handlePlayPause = async () => {
//     if (!videoRef.current) return;

//     if (isPlaying) {
//       await videoRef.current.pauseAsync();
//     } else {
//       await videoRef.current.playAsync();
//     }
//     setIsPlaying(!isPlaying);
//   };

//   const handlePlaybackStatusUpdate = (status: AVPlaybackStatus) => {
//     if (!status.isLoaded) return;

//     setCurrentTime(status.positionMillis / 1000);
//     setDuration(status.durationMillis ? status.durationMillis / 1000 : 0);
//   };

//   const formatTime = (seconds: number) => {
//     const mins = Math.floor(seconds / 60);
//     const secs = Math.floor(seconds % 60);
//     return `${mins}:${secs.toString().padStart(2, '0')}`;
//   };

//   // ============================
//   // Loading State
//   // ============================
//   if (loading) {
//     return (
//       <View style={styles.loadingContainer}>
//         <ActivityIndicator size="large" color={COLORS.primary} />
//         <Text style={styles.loadingText}>Loading video...</Text>
//       </View>
//     );
//   }

//   // ============================
//   // Error State
//   // ============================
//   if (error || !video) {
//     return (
//       <View style={styles.errorContainer}>
//         <Ionicons name="alert-circle" size={64} color={COLORS.primary} />
//         <Text style={styles.errorTitle}>Video Not Found</Text>
//         <Text style={styles.errorText}>{error}</Text>
//         <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
//           <Ionicons name="arrow-back" size={20} color="#fff" />
//           <Text style={styles.backButtonText}>Go Back</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }

//   const videoUrl = getVideoUrl();

//   if (!videoUrl) {
//     return (
//       <View style={styles.errorContainer}>
//         <Ionicons name="videocam-off" size={64} color={COLORS.primary} />
//         <Text style={styles.errorTitle}>Video Unavailable</Text>
//         <Text style={styles.errorText}>Video URL is missing or invalid.</Text>
//         <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
//           <Ionicons name="arrow-back" size={20} color="#fff" />
//           <Text style={styles.backButtonText}>Go Back</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }

//   // ============================
//   // Main UI
//   // ============================
//   return (
//     <View style={styles.container}>
//       {/* Video Player */}
//       <View style={styles.videoContainer}>
//         <Video
//           ref={videoRef}
//           style={styles.video}
//           source={{ uri: videoUrl }}
//           resizeMode="contain"
//           shouldPlay={false}
//           onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
//           onError={(e) => {
//             console.error('❌ Video error:', e);
//             Alert.alert('Error', 'Failed to play video');
//           }}
//         />

//         {/* Controls */}
//         <TouchableOpacity
//           style={styles.controlsOverlay}
//           onPress={() => setShowControls(!showControls)}
//           activeOpacity={0.8}
//         >
//           {showControls && (
//             <>
//               <View style={styles.topControls}>
//                 <TouchableOpacity onPress={() => router.back()}>
//                   <Ionicons name="arrow-back" size={24} color="#fff" />
//                 </TouchableOpacity>
//               </View>

//               <View style={styles.centerControls}>
//                 <TouchableOpacity onPress={handlePlayPause}>
//                   <Ionicons
//                     name={isPlaying ? 'pause' : 'play'}
//                     size={56}
//                     color="#fff"
//                   />
//                 </TouchableOpacity>
//               </View>

//               <View style={styles.bottomControls}>
//                 <Text style={styles.timeText}>
//                   {formatTime(currentTime)} / {formatTime(duration)}
//                 </Text>
//               </View>
//             </>
//           )}
//         </TouchableOpacity>
//       </View>

//       {/* Info */}
//       <ScrollView style={styles.infoContainer}>
//         <Text style={styles.videoTitle}>{video.title}</Text>
//         <Text style={styles.videoDescription}>{video.description}</Text>
//       </ScrollView>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: { flex: 1, backgroundColor: '#000' },
//   videoContainer: { height: VIDEO_HEIGHT },
//   video: { width: '100%', height: '100%' },
//   controlsOverlay: {
//     ...StyleSheet.absoluteFillObject,
//     justifyContent: 'space-between',
//     padding: 16,
//   },
//   topControls: { flexDirection: 'row' },
//   centerControls: { flex: 1, justifyContent: 'center', alignItems: 'center' },
//   bottomControls: { alignItems: 'center' },
//   timeText: { color: '#fff' },

//   infoContainer: { backgroundColor: '#fff', padding: 16 },
//   videoTitle: { fontSize: 22, fontWeight: 'bold', color: COLORS.dark },
//   videoDescription: { fontSize: 16, color: COLORS.gray, marginTop: 12 },

//   loadingContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     backgroundColor: '#000',
//   },
//   loadingText: { color: '#fff', marginTop: 12 },

//   errorContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     padding: 20,
//     backgroundColor: '#fff',
//   },
//   errorTitle: { fontSize: 22, fontWeight: 'bold', marginTop: 12 },
//   errorText: { color: COLORS.gray, textAlign: 'center', marginTop: 8 },
//   backButton: {
//     marginTop: 20,
//     flexDirection: 'row',
//     backgroundColor: COLORS.primary,
//     padding: 12,
//     borderRadius: 10,
//   },
//   backButtonText: { color: '#fff', marginLeft: 8, fontWeight: 'bold' },
// });


import { useLocalSearchParams } from 'expo-router';
import { View, StyleSheet } from 'react-native';
import VideoPlayer from '../../components/VideoPlayer';

export default function VideoScreen() {
  const { id } = useLocalSearchParams();

  if (!id) {
    return null;
  }

  return (
    <View style={styles.container}>
      <VideoPlayer videoId={id as string} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});