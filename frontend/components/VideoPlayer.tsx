import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Animated,
  ScrollView,
  StatusBar,
  Platform,
  BackHandler,
  PanResponder,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Video as ExpoVideo, AVPlaybackStatus, ResizeMode } from 'expo-av';
import * as ScreenOrientation from 'expo-screen-orientation';
import { COLORS } from '../utils/constants';
import { videoService } from '../services/video';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function VideoPlayerScreen() {
  const { id } = useLocalSearchParams();
  const videoId = Array.isArray(id) ? id[0] : id;
  
  const videoRef = useRef<ExpoVideo>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [video, setVideo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  

  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [showPlaybackRateMenu, setShowPlaybackRateMenu] = useState(false);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [orientationLock, setOrientationLock] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [dimensions, setDimensions] = useState({
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  });
  
  // Remove unused states
  const [showBrightnessIndicator, setShowBrightnessIndicator] = useState(false);
  const [showVolumeIndicator, setShowVolumeIndicator] = useState(false);
  const [showDoubleTapLeft, setShowDoubleTapLeft] = useState(false);
  const [showDoubleTapRight, setShowDoubleTapRight] = useState(false);
  
  // Animation refs
  const controlsOpacity = useRef(new Animated.Value(1)).current;
  const brightnessOpacity = useRef(new Animated.Value(0)).current;
  const volumeOpacity = useRef(new Animated.Value(0)).current;
  const doubleTapOpacity = useRef(new Animated.Value(0)).current;
  
  // Timeout refs
  const controlsTimeout = useRef<NodeJS.Timeout | null>(null);
  const indicatorTimeout = useRef<NodeJS.Timeout | null>(null);
  const lastTapTime = useRef<number>(0);
  const doubleTapTimeout = useRef<NodeJS.Timeout | null>(null);
  
  // Video state refs
  const viewCountedRef = useRef(false);
  const [tapPosition, setTapPosition] = useState({ x: 0, y: 0 });

  const isLandscape = orientation === 'landscape';
  
  // Calculate video dimensions (YouTube-like responsive)
  const videoAspectRatio = 16 / 9;
  let videoWidth = dimensions.width;
  let videoHeight = dimensions.width / videoAspectRatio;
  
  if (isLandscape) {
    videoWidth = dimensions.width;
    videoHeight = dimensions.height;
  } else {
    videoHeight = Math.min(dimensions.width / videoAspectRatio, dimensions.height * 0.6);
  }

  // Clean up timeouts
  useEffect(() => {
    return () => {
      [controlsTimeout, indicatorTimeout, doubleTapTimeout].forEach(ref => {
        if (ref.current) {
          clearTimeout(ref.current);
        }
      });
    };
  }, []);

  // Handle orientation changes
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      const { width, height } = window;
      setDimensions({ width, height });
      const isLandscapeNow = width > height;
      setOrientation(isLandscapeNow ? 'landscape' : 'portrait');
      StatusBar.setHidden(isLandscapeNow, 'fade');
      showControlsWithAnimation();
    });

    return () => {
      subscription?.remove();
    };
  }, []);

  // Fetch video data
  useEffect(() => {
    const fetchVideo = async () => {
      if (!videoId) {
        setError('No video ID provided');
        setLoading(false);
        return;
      }

      try {
        const response = await videoService.getVideoById(videoId);
        if (response.success && response.data) {
          setVideo(response.data);
        } else {
          setError(response.message || 'Failed to load video');
        }
      } catch (error: any) {
        setError(error.message || 'Failed to load video');
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [videoId]);

  // Handle Android back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isLandscape) {
        // Lock to portrait when back pressed in landscape
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
          .then(() => {
            setOrientation('portrait');
            setOrientationLock('portrait');
          })
          .catch(console.error);
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [isLandscape]);

  // Auto-hide controls
  useEffect(() => {
    if (showControls && isPlaying) {
      if (controlsTimeout.current) clearTimeout(controlsTimeout.current);
      controlsTimeout.current = setTimeout(() => {
        hideControls();
      }, 3000);
    }

    return () => {
      if (controlsTimeout.current) {
        clearTimeout(controlsTimeout.current);
      }
    };
  }, [showControls, isPlaying]);

  const hideControls = () => {
    Animated.timing(controlsOpacity, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowControls(false);
      setShowPlaybackRateMenu(false);
    });
  };

  const showControlsWithAnimation = useCallback(() => {
    setShowControls(true);
    Animated.timing(controlsOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!isLandscape) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        setOrientation('landscape');
        setOrientationLock('landscape');
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        setOrientation('portrait');
        setOrientationLock('portrait');
      }
      showControlsWithAnimation();
    } catch (error) {
      console.error('Orientation toggle error:', error);
    }
  };
  
const toggleOrientationLock = async () => {
  try {
    if (orientationLock === 'auto') {
      if (isLandscape) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        setOrientationLock('landscape');
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        setOrientationLock('portrait');
      }
    } else {
      await ScreenOrientation.unlockAsync();
      setOrientationLock('auto');
    }
    
    // লক আইকনে ট্যাপ করলে controls টগল হবে
    if (showControls) {
      hideControls();
    } else {
      showControlsWithAnimation();
    }
    
  } catch (error) {
    console.error('Orientation lock error:', error);
  }
};

  const handlePlayPause = async () => {
    if (videoRef.current) {
      try {
        if (isPlaying) {
          await videoRef.current.pauseAsync();
        } else {
          await videoRef.current.playAsync();
        }
        showControlsWithAnimation();
      } catch (err) {
        console.error('Play/Pause error:', err);
      }
    }
  };

  const handleSeek = async (seconds: number) => {
    if (videoRef.current && duration > 0) {
      try {
        const newTime = Math.max(0, Math.min(currentTime + seconds, duration - 0.5));
        await videoRef.current.setPositionAsync(newTime * 1000);
        showControlsWithAnimation();
      } catch (err) {
        console.error('Seek error:', err);
      }
    }
  };

  const handleProgressBarSeek = async (value: number) => {
    if (videoRef.current && duration > 0) {
      const seekTime = value * duration;
      try {
        await videoRef.current.setPositionAsync(seekTime * 1000);
        showControlsWithAnimation();
      } catch (err) {
        console.error('Progress bar seek error:', err);
      }
    }
  };

  const handleMuteToggle = async () => {
    if (videoRef.current) {
      const newMuted = !isMuted;
      setIsMuted(newMuted);
      await videoRef.current.setVolumeAsync(newMuted ? 0 : volume);
      showControlsWithAnimation();
    }
  };

  const handlePlaybackRateChange = async (rate: number) => {
    setPlaybackRate(rate);
    setShowPlaybackRateMenu(false);
    if (videoRef.current) {
      try {
        await videoRef.current.setRateAsync(rate, true);
        showControlsWithAnimation();
      } catch (err) {
        console.error('Playback rate change error:', err);
      }
    }
  };

  const handlePlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (status.isLoaded) {
      setCurrentTime(status.positionMillis / 1000);
      if (status.durationMillis) {
        setDuration(status.durationMillis / 1000);
      }
      setIsPlaying(status.isPlaying);
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const playbackRates = [0.5, 0.75, 1.0,1.5,2.0];

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading video...</Text>
      </View>
    );
  }

  if (error || !video || !video.url) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={54} color={COLORS.primary} />
        <Text style={styles.errorTitle}>Cannot Load Video</Text>
        <Text style={styles.errorText}>{error || 'Video not available'}</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, isLandscape && styles.landscapeContainer]}>
      <StatusBar 
        hidden={isLandscape} 
        backgroundColor="#000" 
        barStyle="light-content" 
        translucent={true}
      />
      
      {/* Video Player Container */}
      <View 
        style={[
          styles.videoWrapper,
          { 
            height: videoHeight,
            width: videoWidth,
            alignSelf: 'center',
          },
        ]}
      >
        <ExpoVideo
          ref={videoRef}
          style={styles.video}
          source={{ uri: video.url }}
          resizeMode={ResizeMode.CONTAIN}
          shouldPlay={false}
          isLooping={false}
          volume={isMuted ? 0 : volume}
          rate={playbackRate}
          onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
          onError={(error) => {
            console.error('Video error:', error);
            setError('Failed to play video');
          }}
          useNativeControls={false}
        />

        {/* Touch area for controls */}
        <TouchableOpacity 
          style={styles.tapArea}
          activeOpacity={1}
          onPress={() => {
            if (showControls) {
              hideControls();
            } else {
              showControlsWithAnimation();
            }
          }}
        />

        {/* Video Controls */}
        {showControls && (
          <Animated.View 
            style={[
              styles.controlsContainer, 
              { opacity: controlsOpacity },
            ]}
          >
            {/* Top Bar */}
            <View style={[styles.topBar, isLandscape && styles.topBarLandscape]}>
              <TouchableOpacity 
                style={styles.controlButton}
                onPress={() => isLandscape ? toggleFullscreen() : router.back()}
              >
                <Ionicons 
                  name={isLandscape ? "chevron-down" : "arrow-back"} 
                  size={20} 
                  color="#fff" 
                />
              </TouchableOpacity>
              
              <View style={styles.topBarRight}>
                <TouchableOpacity 
                  style={styles.controlButton}
                  onPress={toggleOrientationLock}
                >
                  <Ionicons 
                    name={orientationLock === 'auto' ? "lock-open-outline" : "lock-closed-outline"} 
                    size={24} 
                    color="#fff" 
                  />
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.controlButton}
                  onPress={() => setShowPlaybackRateMenu(!showPlaybackRateMenu)}
                >
                  <Text style={styles.rateText}>{playbackRate}x</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Center Play/Pause Button */}
            <View style={styles.centerControls}>
              <TouchableOpacity 
                style={styles.seekButton}
                onPress={() => handleSeek(-10)}
              >
                <Ionicons name="play-back" size={36} color="#fff" />
                <Text style={styles.seekLabel}>10</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.playPauseButton}
                onPress={handlePlayPause}
              >
                <Ionicons 
                  name={isPlaying ? "pause" : "play"} 
                  size={40} 
                  color="#fff" 
                  // selfalign="center"

                />
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.seekButton}
                onPress={() => handleSeek(10)}
              >
                <Ionicons name="play-forward" size={36} color="#fff" />
                <Text style={styles.seekLabel}>10</Text>
              </TouchableOpacity>
            </View>



              <View style={styles.bottomButtons}>
                <TouchableOpacity 
                  style={styles.controlButton}
                  onPress={handleMuteToggle}
                >
                  <Ionicons 
                    name={isMuted ? "volume-mute" : "volume-high"} 
                    size={24} 
                    color="#fff" 
                  />
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.controlButton}
                  onPress={toggleFullscreen}
                >
                  <Ionicons 
                    name={isLandscape ? "contract" : "expand"} 
                    size={20} 
                    color="#fff" 
                  />
                </TouchableOpacity>
              </View>


            {/* Bottom Bar */}
            <View style={[styles.bottomBar, isLandscape && styles.bottomBarLandscape]}>
              <View style={styles.progressContainer}>
                <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
                


                <Slider
                  style={styles.slider}
                  value={duration > 0 ? currentTime / duration : 0}
                  minimumValue={0}
                  maximumValue={1}
                  minimumTrackTintColor="#FF0000"
                  maximumTrackTintColor="rgba(255,255,255,0.3)"
                  thumbTintColor="#FF0000"
                  onValueChange={handleProgressBarSeek}
                  onSlidingStart={() => {
                    if (controlsTimeout.current) {
                      clearTimeout(controlsTimeout.current);
                    }
                  }}
                  onSlidingComplete={() => {
                    if (isPlaying) {
                      hideControls();
                    }
                  }}
                />
                
                <Text style={styles.timeText}>{formatTime(duration)}</Text>
              </View>

            </View>

            {/* Playback Rate Menu */}
            {showPlaybackRateMenu && (
              <View style={[styles.rateMenu, isLandscape && styles.rateMenuLandscape]}>
                {playbackRates.map((rate) => (
                  <TouchableOpacity
                    key={rate}
                    style={[
                      styles.rateMenuItem,
                      playbackRate === rate && styles.rateMenuItemActive
                    ]}
                    onPress={() => handlePlaybackRateChange(rate)}
                  >
                    <Text style={[
                      styles.rateMenuText,
                      playbackRate === rate && styles.rateMenuTextActive
                    ]}>
                      {rate}x
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </Animated.View>
        )}
      </View>

      {/* Video Info - Hidden in landscape */}
      {!isLandscape && (
        <ScrollView 
          style={styles.infoSection} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.infoContent}
        >
          <Text style={styles.videoTitle}>{video.title}</Text>
          
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="eye-outline" size={16} color="#666" />
              <Text style={styles.metaText}>{video.views || 0} views</Text>
            </View>
            
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={16} color="#666" />
              <Text style={styles.metaText}>{formatTime(duration)}</Text>
            </View>

            {video.category && (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryText}>{video.category}</Text>
              </View>
            )}
          </View>

          {video.description && (
            <Text style={styles.description}>{video.description}</Text>
          )}

          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.actionBtn}>
              <Ionicons name="thumbs-up-outline" size={24} color={COLORS.primary} />
              <Text style={styles.actionBtnText}>Like</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn}>
              <Ionicons name="share-social-outline" size={24} color={COLORS.primary} />
              <Text style={styles.actionBtnText}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn}>
              <Ionicons name="download-outline" size={24} color={COLORS.primary} />
              <Text style={styles.actionBtnText}>Save</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  landscapeContainer: {
    backgroundColor: '#000',
  },
  videoWrapper: {
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  tapArea: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  controlsContainer: {
    ...StyleSheet.absoluteFillObject,
    // backgroundColor: 'rgba(227, 39, 39, 0.4)',
    justifyContent: 'space-between',
    zIndex: 2,
    paddingVertical: 8,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    // paddingBottom: 16,
    // backgroundColor: 'rgba(232, 35, 35, 0.5)',
  },
  topBarLandscape: {
    paddingTop: Platform.OS === 'ios' ? 20 : 10,
  },
  topBarRight: {
    flexDirection: 'row',
    gap: 12,
  },
  controlButton: {
    padding: 8,
    // backgroundColor: 'rgba(213, 30, 30, 0.5)', 
    borderRadius: 24,
    width: 42,
    height: 42,
    // alignItems: 'center',
    // justifyContent: 'center',
  },
  rateText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  centerControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 40,
    // backgroundColor:'rgba(45, 214, 19, 0.3)',
  },
  seekButton: {
    alignItems: 'center',
    padding: 10,
  },
  seekLabel: {
    color: '#fff',
    fontSize: 12,
    marginTop: 4,
  },
  playPauseButton: {
    // backgroundColor: 'rgba(0,0,0,0.6)',
    // borderRadius: 50,
    // padding: 20,
    // width: 80,
    // height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    paddingHorizontal: 16,
    // paddingBottom: 20,
    // backgroundColor: 'rgba(241, 28, 28, 0.5)',
  },
  bottomBarLandscape: {
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    // gap: 12,
    // marginBottom: 0,
    // backgroundColor: 'rgba(227, 30, 30, 0.3)',
  },
  timeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    minWidth: 45,
  },
  slider: {
    flex: 1,
    height: 10,
    // backgroundColor:'yellow'
  },
  bottomButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    // // gap: 16,
    // backgroundColor:'rgba(19, 222, 127, 0.3)',
    
  },
  rateMenu: {
    position: 'absolute',
    top: 70,
    right: 16,
    backgroundColor: 'rgba(24, 20, 20, 0.95)',
    borderRadius: 20,
    overflow: 'hidden',
    minWidth: 30,
  },
  rateMenuLandscape: {
    top: 60,
  },
  rateMenuItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(237, 149, 8, 0.1)',
  },
  rateMenuItemActive: {
    backgroundColor: '#FF0000',
  },
  rateMenuText: {
    color: '#fff',
    fontSize: 10,
    textAlign: 'center',
  },
  rateMenuTextActive: {
    fontWeight: 'bold',
  },
  infoSection: {
    flex: 1,
    backgroundColor: '#fff',
  },
  infoContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  videoTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: '#666',
  },
  categoryBadge: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 16,
  },
  actionBtn: {
    alignItems: 'center',
    gap: 6,
  },
  actionBtnText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 20,
  },
  loadingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 12,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#ccc',
    textAlign: 'center',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});