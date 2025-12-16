import axios, { InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_STORAGE_KEY = 'accessToken';

async function getAuthToken(): Promise<string | null> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    console.log(`[TOKEN] ${token ? 'Found' : 'Not found'}`);
    return token;
  } catch (e) {
    console.error('[TOKEN] Failed to retrieve:', e);
    return null;
  }
}

// ✅ FIXED: Remove /api from baseURL since backend already has it in routes
// Find your computer's IP: ipconfig (Windows) or ifconfig (Mac/Linux)
const API_BASE_URL = 'http://192.168.1.9:5000'; // ✅ Change this to your computer's IP

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 300000, // ✅ 5 minutes for large file uploads (was 15 seconds)
  headers: {
    'Accept': 'application/json',
  }
});

// Request Interceptor
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await getAuthToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Don't log for file uploads (too verbose)
    const isFileUpload = config.data instanceof FormData;
    
    console.log('========================================');
    console.log('➡️ [API REQUEST]');
    console.log('========================================');
    console.log('Method:', config.method?.toUpperCase());
    console.log('URL:', config.baseURL + config.url);
    console.log('Has Token:', !!token);
    console.log('Is File Upload:', isFileUpload);
    if (!isFileUpload) {
      console.log('Data:', config.data);
    }
    console.log('========================================');
    
    return config;
  },
  error => {
    console.error('[API REQUEST ERROR]:', error);
    return Promise.reject(error);
  }
);

// Response Interceptor
api.interceptors.response.use(
  res => {
    console.log('========================================');
    console.log('✅ [API SUCCESS]');
    console.log('========================================');
    console.log('Status:', res.status);
    console.log('URL:', res.config.url);
    console.log('========================================');
    return res;
  },
  err => {
    console.log('========================================');
    console.log('❌ [API ERROR]');
    console.log('========================================');
    console.log('Message:', err.message);
    console.log('Status:', err.response?.status);
    console.log('URL:', err.config?.url);
    console.log('Response Data:', err.response?.data);
    console.log('========================================');
    
    if (err.response?.status === 401) {
      console.warn('[AUTH] 401 Unauthorized - Token might be invalid');
    }
    
    if (err.code === 'ECONNABORTED') {
      console.error('[TIMEOUT] Request timeout - file might be too large');
    }
    
    if (err.message === 'Network Error') {
      console.error('[NETWORK] Cannot connect to server');
      console.error('Check: 1) Backend running 2) Correct IP 3) Same WiFi');
    }
    
    return Promise.reject(err);
  }
);

export default api;