// services/video.ts
import api from './api';
import { VideoResponse, Video, DownloadedVideo } from '../types/index';

// ✅ Helper function - সঠিকভাবে full URL তৈরি করে
const getFullVideoUrl = (relativePath: string | undefined): string | undefined => {
  if (!relativePath) {
    console.warn('⚠️ [getFullVideoUrl] No path provided');
    return undefined;
  }
  
  // যদি ইতিমধ্যে সম্পূর্ণ URL হয়
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
    console.log('✅ [getFullVideoUrl] Already full URL:', relativePath);
    return relativePath;
  }
  
  // ✅ IMPORTANT: baseURL থেকে '/api' remove করে video path যোগ করুন
  const baseURL = api.defaults.baseURL?.replace('/api', '') || 'http://192.168.1.9:5000';
  
  // যদি path '/' দিয়ে শুরু না হয়, তাহলে যোগ করুন
  const cleanPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  const fullUrl = `${baseURL}${cleanPath}`;
  
  console.log('========================================');
  console.log('🔗 [getFullVideoUrl] Converting URL');
  console.log('========================================');
  console.log('Base URL:', baseURL);
  console.log('Relative Path:', relativePath);
  console.log('Clean Path:', cleanPath);
  console.log('Full URL:', fullUrl);
  console.log('========================================');
  
  return fullUrl;
};

export const videoService = {
  // Get all videos with pagination and filters
  getAllVideos: async (
    page: number = 1,
    limit: number = 10,
    category?: string,
    search?: string,
    free?: boolean
  ): Promise<VideoResponse> => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });
    
    if (category) params.append('category', category);
    if (search) params.append('search', search);
    if (free !== undefined) params.append('free', free.toString());
    
    const response = await api.get(`/videos?${params.toString()}`);
    
    // ✅ Convert all video URLs to full URLs
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // ✅ Get video by ID
  getVideoById: async (id: string): Promise<{ 
    success: boolean; 
    data: Video;
    message?: string 
  }> => {
    try {
      console.log('========================================');
      console.log('🔍 [videoService] Fetching video');
      console.log('========================================');
      console.log('Video ID:', id);
      console.log('========================================');
      
      const response = await api.get(`/videos/${id}`);
      
      console.log('========================================');
      console.log('📦 [videoService] Response received');
      console.log('========================================');
      console.log('Success:', response.data?.success);
      console.log('Has Data:', !!response.data?.data);
      console.log('========================================');
      
      if (response.data?.success === true && response.data?.data) {
        const videoData = response.data.data;
        
        console.log('========================================');
        console.log('✅ [videoService] Video data found');
        console.log('========================================');
        console.log('Title:', videoData.title);
        console.log('Original URL:', videoData.url);
        console.log('Original Thumbnail:', videoData.thumbnailUrl);
        console.log('========================================');
        
        // ✅ Convert URLs
        const fullVideoUrl = getFullVideoUrl(videoData.url);
        const fullThumbnailUrl = getFullVideoUrl(videoData.thumbnailUrl);
        
        console.log('========================================');
        console.log('🎬 [videoService] Final URLs');
        console.log('========================================');
        console.log('Video URL:', fullVideoUrl);
        console.log('Thumbnail URL:', fullThumbnailUrl);
        console.log('========================================');
        
        // ✅ Validate URL
        if (!fullVideoUrl) {
          console.error('❌ [videoService] Failed to generate full URL');
          return {
            success: false,
            data: {} as Video,
            message: 'Failed to generate video URL'
          };
        }
        
        const finalData = {
          ...videoData,
          url: fullVideoUrl,
          thumbnailUrl: fullThumbnailUrl
        };
        
        console.log('========================================');
        console.log('✅ [videoService] Returning video data');
        console.log('========================================');
        console.log('Final URL:', finalData.url);
        console.log('========================================');
        
        return {
          success: true,
          data: finalData
        };
      }
      
      if (response.data?.success === false) {
        return {
          success: false,
          data: {} as Video,
          message: response.data.message || 'Video not found'
        };
      }
      
      console.warn('⚠️ [videoService] Unexpected response structure');
      return {
        success: false,
        data: {} as Video,
        message: 'Unexpected response format'
      };
      
    } catch (error: any) {
      console.error('========================================');
      console.error('❌ [videoService] Error');
      console.error('========================================');
      console.error('Message:', error.message);
      console.error('Response:', error.response?.data);
      console.error('========================================');
      
      return {
        success: false,
        data: {} as Video,
        message: error.response?.data?.message || 'Failed to fetch video'
      };
    }
  },

  // Alternative method (keep for compatibility)
  getVideo: async (id: string): Promise<{ success: boolean; data: any }> => {
    return videoService.getVideoById(id);
  },

  // Stream video URL
  getStreamUrl: (id: string, token: string): string => {
    return `${api.defaults.baseURL}/videos/${id}/stream`;
  },

  // Get video categories
  getCategories: async (): Promise<string[]> => {
    try {
      const response = await api.get('/videos/categories');
      return response.data?.data || [];
    } catch (error) {
      console.warn('⚠️ Failed to fetch categories, using default');
      return ['action', 'comedy', 'drama', 'documentary', 'sci-fi', 'horror', 'romance', 'animation'];
    }
  },

  // Upload function
  uploadVideo: async (formData: FormData): Promise<any> => {
    const response = await api.post('/videos', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Increment views function
  incrementViews: async (videoId: string) => {
    try {
      const response = await api.patch(`/videos/${videoId}/view`);
      return response.data;
    } catch (error: any) {
      console.log('⚠️ Views increment failed (not critical)');
      return { 
        success: false
      };
    }
  },

  // Search videos
  searchVideos: async (query: string, page: number = 1, limit: number = 10) => {
    const params = new URLSearchParams({
      search: query,
      page: page.toString(),
      limit: limit.toString()
    });
    
    const response = await api.get(`/videos?${params.toString()}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // Get videos by category
  getVideosByCategory: async (category: string, page: number = 1, limit: number = 10) => {
    const params = new URLSearchParams({
      category: category,
      page: page.toString(),
      limit: limit.toString()
    });
    
    const response = await api.get(`/videos?${params.toString()}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // Update video (admin)
  updateVideo: async (videoId: string, data: any) => {
    const response = await api.put(`/videos/${videoId}`, data);
    return response.data;
  },

  // Delete video (admin)
  deleteVideo: async (videoId: string) => {
    const response = await api.delete(`/videos/${videoId}`);
    return response.data;
  },

  // Get featured videos
  getFeaturedVideos: async (limit: number = 10) => {
    const response = await api.get(`/videos?isFeatured=true&limit=${limit}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // Get free videos
  getFreeVideos: async (page: number = 1, limit: number = 10) => {
    const params = new URLSearchParams({
      free: 'true',
      page: page.toString(),
      limit: limit.toString()
    });
    
    const response = await api.get(`/videos?${params.toString()}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // ✅ Get related videos
  getRelatedVideos: async (videoId: string, limit: number = 5) => {
    const params = new URLSearchParams({
      limit: limit.toString()
    });
    
    const response = await api.get(`/videos/${videoId}/related?${params.toString()}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // ✅ Get trending videos
  getTrendingVideos: async (limit: number = 10) => {
    const response = await api.get(`/videos/trending?limit=${limit}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // ✅ Get recently added videos
  getRecentVideos: async (limit: number = 10) => {
    const response = await api.get(`/videos/recent?limit=${limit}`);
    
    if (response.data?.data?.videos) {
      response.data.data.videos = response.data.data.videos.map((video: Video) => ({
        ...video,
        url: getFullVideoUrl(video.url),
        thumbnailUrl: getFullVideoUrl(video.thumbnailUrl)
      }));
    }
    
    return response.data;
  },

  // ✅ Like a video
  likeVideo: async (videoId: string) => {
    try {
      const response = await api.post(`/videos/${videoId}/like`);
      return response.data;
    } catch (error: any) {
      console.error('❌ [videoService] Like video error:', error);
      throw error;
    }
  },

  // ✅ Unlike a video
  unlikeVideo: async (videoId: string) => {
    try {
      const response = await api.delete(`/videos/${videoId}/like`);
      return response.data;
    } catch (error: any) {
      console.error('❌ [videoService] Unlike video error:', error);
      throw error;
    }
  },

  // ✅ Check if video is liked
  checkVideoLike: async (videoId: string) => {
    try {
      const response = await api.get(`/videos/${videoId}/like`);
      return response.data;
    } catch (error: any) {
      console.error('❌ [videoService] Check like error:', error);
      return { liked: false };
    }
  }
};

// ✅ Download Service
export const downloadService = {
  // ডাউনলোড করা ভিডিওগুলো ফেচ করতে
  getDownloadedVideos: async (): Promise<DownloadedVideo[]> => {
    try {
      const response = await api.get('/downloads');
      return response.data?.data || [];
    } catch (error: any) {
      console.error('❌ [downloadService] Get downloads error:', error);
      throw error;
    }
  },

  // ভিডিও ডাউনলোড করতে
  downloadVideo: async (videoId: string) => {
    try {
      const response = await api.post(`/videos/${videoId}/download`);
      return response.data;
    } catch (error: any) {
      console.error('❌ [downloadService] Download video error:', error);
      throw error;
    }
  },

  // ডাউনলোড করা ভিডিও ডিলিট করতে
  deleteDownloadedVideo: async (downloadId: string) => {
    try {
      const response = await api.delete(`/downloads/${downloadId}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ [downloadService] Delete download error:', error);
      throw error;
    }
  },

  // সব ডাউনলোড ডিলিট করতে
  deleteAllDownloads: async () => {
    try {
      const response = await api.delete('/downloads');
      return response.data;
    } catch (error: any) {
      console.error('❌ [downloadService] Delete all downloads error:', error);
      throw error;
    }
  },

  // watched/unwatched মার্ক করতে
  markAsWatched: async (downloadId: string, watched: boolean) => {
    try {
      const response = await api.patch(`/downloads/${downloadId}`, {
        isWatched: watched
      });
      return response.data;
    } catch (error: any) {
      console.error('❌ [downloadService] Mark as watched error:', error);
      throw error;
    }
  },

  // ✅ Check download status
  checkDownloadStatus: async (videoId: string) => {
    try {
      const response = await api.get(`/downloads/status/${videoId}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ [downloadService] Check download status error:', error);
      return { downloaded: false };
    }
  },

  // ✅ Get download stats
  getDownloadStats: async () => {
    try {
      const response = await api.get('/downloads/stats');
      return response.data?.data || { totalVideos: 0, totalSize: 0, watchedCount: 0 };
    } catch (error: any) {
      console.error('❌ [downloadService] Get download stats error:', error);
      return { totalVideos: 0, totalSize: 0, watchedCount: 0 };
    }
  }
};

// ✅ Export all services
export default {
  videoService,
  downloadService
};