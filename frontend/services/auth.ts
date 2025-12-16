import api from './api';
import { AuthResponse, User } from '@/types';
import { API_BASE_URL, STORAGE_KEYS } from '@/utils/constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// New implementation for token refresh logic
const attemptTokenRefresh = async (): Promise<boolean> => {
    try {
        const refreshToken = await AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
        if (!refreshToken) {
            console.log('⚠️ [AuthService] No refresh token found.');
            return false;
        }

        const refreshResult = await authService.refreshToken(refreshToken);
        
        if (refreshResult.success) {
            console.log('✅ [AuthService] Token successfully refreshed.');
            // Tokens are auto-saved inside refreshToken function
            return true;
        }
        return false;
    } catch (error) {
        console.error('❌ [AuthService] Failed to refresh token.', error);
        return false;
    }
};


export const authService = {
  login: async (phoneNumber: string, password: string): Promise<AuthResponse> => { // ✅ CHANGED
    try {
      // ✅ IMPROVED: Trim phone number
      const trimmedPhoneNumber = phoneNumber.trim();
      
      console.log('🔐 [AuthService] Login request to:', `${API_BASE_URL}/api/auth/login`);
      console.log('📱 [AuthService] Login phone number:', trimmedPhoneNumber); // ✅ CHANGED
      
      const response = await api.post('/auth/login', { 
        phoneNumber: trimmedPhoneNumber, // ✅ CHANGED
        password 
      });
      
      console.log('✅ [AuthService] Login response:', response.data.success);
      
      // ✅ NEW: Verify response structure
      if (!response.data.data?.accessToken || !response.data.data?.refreshToken) {
        console.error('❌ [AuthService] Missing tokens in response');
        throw new Error('Invalid response from server - tokens missing');
      }
      
      return response.data;
    } catch (error: any) {
      console.error('❌ [AuthService] Login error details:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url,
      });
      
      // ✅ IMPROVED: Better error messages
      if (error.response?.status === 401) {
        throw new Error('Invalid phone number or password'); // ✅ CHANGED
      } else if (error.response?.status === 404) {
        throw new Error('User not found');
      } else if (!error.response) {
        throw new Error('Network error. Check your connection.');
      }
      
      throw error;
    }
  },

  // ✅ CRITICAL FIX: Added username parameter (was missing!)
  register: async (
    username: string, 
    name: string, 
    phoneNumber: string, // ✅ CHANGED
    password: string
  ): Promise<AuthResponse> => {
    try {
      // ✅ IMPROVED: Trim and validate all inputs
      const trimmedUsername = username.trim();
      const trimmedName = name.trim();
      const trimmedPhoneNumber = phoneNumber.trim(); // ✅ CHANGED
      
      // ✅ NEW: Basic validation
      if (!trimmedUsername || trimmedUsername.length < 3) {
        throw new Error('Username must be at least 3 characters');
      }
      
      if (!trimmedName) {
        throw new Error('Name is required');
      }
      
      // ✅ CHANGED: Phone number validation
      if (!trimmedPhoneNumber || trimmedPhoneNumber.length < 10) {
        throw new Error('Valid phone number is required (10-15 digits)'); // ✅ CHANGED
      }
      
      if (!password || password.length < 6) {
        throw new Error('Password must be at least 6 characters');
      }
      
      console.log('📝 [AuthService] Register request to:', `${API_BASE_URL}/api/auth/register`);
      console.log('📝 [AuthService] Registration data:', {
        username: trimmedUsername,
        name: trimmedName,
        phoneNumber: trimmedPhoneNumber, // ✅ CHANGED
        passwordLength: password.length
      });
      
      const response = await api.post('/auth/register', {
        username: trimmedUsername,
        name: trimmedName,
        phoneNumber: trimmedPhoneNumber, // ✅ CHANGED
        password,
      });
      
      console.log('✅ [AuthService] Register response:', {
        success: response.data.success,
        userId: response.data.data?.user?._id,
        hasTokens: !!(response.data.data?.accessToken && response.data.data?.refreshToken)
      });
      
      // ✅ NEW: Verify response structure
      if (!response.data.data?.accessToken || !response.data.data?.refreshToken) {
        console.error('❌ [AuthService] Missing tokens in registration response');
        throw new Error('Invalid response from server - tokens missing');
      }
      
      return response.data;
    } catch (error: any) {
      console.error('❌ [AuthService] Register error:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url,
      });
      
      // ✅ IMPROVED: More detailed error handling
      if (error.response?.status === 400) {
        const serverMessage = error.response?.data?.message;
        if (serverMessage) {
          throw new Error(serverMessage);
        }
        throw new Error('Registration failed. Please check your input.');
      } else if (error.response?.status === 409) {
        throw new Error('User already exists with this phone number or username'); // ✅ CHANGED
      } else if (error.response?.status === 500) {
        throw new Error('Server error. Please try again later.');
      } else if (!error.response) {
        throw new Error('Network error. Check your connection.');
      }
      
      throw error;
    }
  },

  getProfile: async (): Promise<{ success: boolean; data: { user: User } }> => {
    try {
      console.log('👤 [AuthService] Fetching user profile...');
      
      // ✅ NEW: Check if token exists before request
      const token = await AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (!token) {
        console.warn('⚠️ [AuthService] No token found, profile request may fail');
      }
      
      const response = await api.get('/auth/profile');
      
      console.log('✅ [AuthService] Profile fetched:', {
        userId: response.data.data?.user?._id,
        phoneNumber: response.data.data?.user?.phoneNumber // ✅ CHANGED
      });
      
      return response.data;
    } catch (error: any) {
      console.error('❌ [AuthService] Get profile error:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
      });
      
      // ✅ IMPROVED: Handle 401 specifically
      if (error.response?.status === 401) {
        console.warn('⚠️ [AuthService] Unauthorized - token may be expired');
        
        // 🚨 CRITICAL FIX: Attempt to refresh token on 401
        const refreshed = await attemptTokenRefresh();
        
        if (refreshed) {
          // If successful, retry the profile fetch immediately
          console.log('🔄 [AuthService] Retrying profile fetch after refresh...');
          return authService.getProfile(); // Recursive call to retry
        }
        
        // If refresh failed, throw the original error
        throw new Error('Session expired. Please login again.');
      }
      
      throw error;
    }
  },

  logout: async (): Promise<{ success: boolean; message: string }> => {
    try {
      console.log('🚪 [AuthService] Logout request to:', `${API_BASE_URL}/api/auth/logout`);
      
      // Get token for debugging
      const token = await AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      console.log('🔑 [AuthService] Token available:', !!token);
      
      // ✅ IMPROVED: Only call API if token exists
      if (!token) {
        console.warn('⚠️ [AuthService] No token found, skipping API call');
        return {
          success: true,
          message: 'Local logout completed (no token found)'
        };
      }
      
      const response = await api.post('/auth/logout', {});
      
      console.log('✅ [AuthService] Logout API success:', {
        status: response.status,
        data: response.data,
      });
      
      return response.data;
      
    } catch (error: any) {
      console.error('❌ [AuthService] Logout API failed:', {
        message: error.message,
        code: error.code,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url,
        baseURL: error.config?.baseURL,
      });
      
      // ✅ IMPROVED: Even if API fails, return success for local cleanup
      return {
        success: true,
        message: 'Local logout completed (API call failed)'
      };
    }
  },

  refreshToken: async (refreshToken: string): Promise<{
    success: boolean;
    data: {
      accessToken: string;
      refreshToken: string;
    };
  }> => {
    try {
      console.log('🔄 [AuthService] Refresh token request');
      
      // ✅ NEW: Validate refresh token
      if (!refreshToken || refreshToken.trim() === '') {
        throw new Error('Refresh token is required');
      }
      
      const response = await api.post('/auth/refresh', { refreshToken });
      
      console.log('✅ [AuthService] Token refreshed successfully');
      
      // ✅ NEW: Verify new tokens received
      if (!response.data.data?.accessToken || !response.data.data?.refreshToken) {
        throw new Error('Invalid refresh response - tokens missing');
      }
      
      // ✅ NEW: Auto-save new tokens
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, response.data.data.accessToken),
        AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.data.data.refreshToken),
      ]);
      
      console.log('💾 [AuthService] New tokens saved to storage');
      
      return response.data;
    } catch (error: any) {
      console.error('❌ [AuthService] Refresh token error:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
      });
      
      // ✅ IMPROVED: Clear storage on refresh failure
      if (error.response?.status === 401 || error.response?.status === 403) {
        console.warn('⚠️ [AuthService] Refresh token invalid, clearing storage');
        await AsyncStorage.multiRemove([
          STORAGE_KEYS.ACCESS_TOKEN,
          STORAGE_KEYS.REFRESH_TOKEN,
          STORAGE_KEYS.USER_DATA,
        ]);
        throw new Error('Session expired. Please login again.');
      }
      
      throw error;
    }
  },
  
  // ✅ NEW: Helper function to check if user is authenticated
  isAuthenticated: async (): Promise<boolean> => {
    try {
      const token = await AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      return !!token;
    } catch (error) {
      console.error('❌ [AuthService] Error checking authentication:', error);
      return false;
    }
  },
  
  // ✅ NEW: Helper function to get stored user
  getStoredUser: async (): Promise<User | null> => {
    try {
      const userJson = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
      if (userJson) {
        return JSON.parse(userJson);
      }
      return null;
    } catch (error) {
      console.error('❌ [AuthService] Error getting stored user:', error);
      return null;
    }
  },
};