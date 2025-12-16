// services/poster.ts
import api from './api';
import { 
  Poster, 
  CreatePosterData, 
  UpdatePosterData,
  PosterUploadResponse,
  PosterCreateResponse,
  PostersResponse 
} from '../types/index';

export const posterService = {
  // Upload poster image
  uploadPoster: async (imageUri: string): Promise<string> => {
    try {
      console.log('📤 Uploading poster...');
      
      const formData = new FormData();
      const filename = imageUri.split('/').pop() || 'poster.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('poster', {
        uri: imageUri,
        name: filename,
        type: type,
      } as any);

      const response = await api.post<PosterUploadResponse>('/posters/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        // Return the URL (try different possible response fields)
        return response.data.data.url || 
               response.data.data.posterUrl || 
               response.data.data.thumbnailUrl;
      }
      
      throw new Error(response.data.message || 'Failed to upload poster');
    } catch (error: any) {
      console.error('❌ Poster upload error:', error);
      throw error;
    }
  },

  // Create poster entry
  createPoster: async (posterData: CreatePosterData): Promise<Poster> => {
    try {
      console.log('📝 Creating poster...');
      
      const response = await api.post<PosterCreateResponse>('/posters/create', posterData);
      
      if (response.data.success) {
        return response.data.data;
      }
      
      throw new Error(response.data.message || 'Failed to create poster');
    } catch (error: any) {
      console.error('❌ Create poster error:', error);
      throw error;
    }
  },

  // Get upcoming posters
  getUpcomingPosters: async (limit: number = 20): Promise<PostersResponse> => {
    try {
      const response = await api.get<PostersResponse>(`/posters/upcoming?limit=${limit}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ Get upcoming posters error:', error);
      throw error;
    }
  },

  // Get poster by ID
  getPosterById: async (id: string): Promise<Poster> => {
    try {
      const response = await api.get<{ success: boolean; data: Poster }>(`/posters/${id}`);
      
      if (response.data.success) {
        return response.data.data;
      }
      
      throw new Error('Poster not found');
    } catch (error: any) {
      console.error('❌ Get poster error:', error);
      throw error;
    }
  },

  // Set/remove reminder
  setPosterReminder: async (posterId: string, isReminderSet: boolean) => {
    try {
      const response = await api.post(`/posters/${posterId}/reminder`, { isReminderSet });
      return response.data;
    } catch (error: any) {
      console.error('❌ Set reminder error:', error);
      throw error;
    }
  },

  // Get all posters for admin
  getAllPosters: async (page: number = 1, limit: number = 20, search: string = '') => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(search && { search })
      });
      
      const response = await api.get<PostersResponse>(`/posters/admin/all?${params}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ Get all posters error:', error);
      throw error;
    }
  },

  // Update poster
  updatePoster: async (posterId: string, data: UpdatePosterData) => {
    try {
      const response = await api.put(`/posters/${posterId}`, data);
      return response.data;
    } catch (error: any) {
      console.error('❌ Update poster error:', error);
      throw error;
    }
  },

  // Delete poster (soft delete)
  deletePoster: async (posterId: string) => {
    try {
      const response = await api.delete(`/posters/${posterId}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ Delete poster error:', error);
      throw error;
    }
  },

  // Upload and create poster in one function
  uploadAndCreatePoster: async (imageUri: string, posterData: Omit<CreatePosterData, 'posterUrl'>) => {
    try {
      // 1. Upload image
      const posterUrl = await posterService.uploadPoster(imageUri);
      
      // 2. Create poster entry
      const completePosterData: CreatePosterData = {
        ...posterData,
        posterUrl
      };
      
      const createdPoster = await posterService.createPoster(completePosterData);
      
      return createdPoster;
    } catch (error: any) {
      console.error('❌ Upload and create poster error:', error);
      throw error;
    }
  }
};