// types/index.ts

// User related types
export interface User {
  _id: string;
  id: string;
  phoneNumber: string; // ✅ CHANGED
  name: string;
  username?: string;
  isAdmin: boolean;
  isVerified: boolean;
  subscription?: {
    active: boolean;
    startedAt: string;
    expiresAt: string;
    plan?: string;
    type?: 'basic' | 'premium' | 'pro';
  };
  profilePicture?: string;
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginCredentials {
  phoneNumber: string; // ✅ CHANGED
  password: string;
}

export interface RegisterCredentials {
  name: string;
  phoneNumber: string; // ✅ CHANGED
  password: string;
  confirmPassword?: string;
  username?: string; // ✅ ADDED
}

// Video related types
export interface Video {
  _id: string;
  id: string;
  title: string;
  description: string;
  url: string;
  thumbnailUrl: string;
  duration: number;
  size?: string;
  views: number;
  likes: number;
  dislikes: number;
  category: string;
  categories?: string[];
  tags?: string[];
  isFree: boolean;
  isPremium: boolean;
  isFeatured: boolean;
  isActive: boolean;
  uploadedBy: {
    _id: string;
    id: string;
    name: string;
    phoneNumber?: string; // ✅ CHANGED
    profilePicture?: string;
  };
  uploadDate: string;
  createdAt: string;
  updatedAt: string;
  // Additional properties for UI
  isWatched?: boolean;
  isLiked?: boolean;
  isDownloaded?: boolean;
  progress?: number; // Watch progress (0-100)
  formattedDuration?: string;
}

export interface DownloadedVideo extends Omit<Video, 'id'> {
  id: string;
  downloadId?: string;
  downloadedDate: string;
  isWatched: boolean;
  localPath?: string;
  offlineUrl?: string;
  downloadSize: string;
}

export interface VideoResponse {
  success: boolean;
  message?: string;
  data?: {
    videos: Video[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  error?: string;
}

export interface SingleVideoResponse {
  success: boolean;
  message?: string;
  data?: Video;
  error?: string;
}

export interface VideoStats {
  totalVideos: number;
  totalViews: number;
  totalLikes: number;
  totalDuration: number;
}

export interface VideoUploadData {
  title: string;
  description: string;
  category: string;
  isFree: boolean;
  isFeatured?: boolean;
  tags?: string[];
}

// Poster/Upcoming content types
export interface Poster {
  id: string;
  _id?: string;
  title: string;
  description: string;
  category: string;
  posterUrl: string;
  thumbnailUrl: string;
  releaseDate: string;
  releaseDateFormatted?: string;
  duration: number;
  formattedDuration?: string;
  isFree: boolean;
  isFeatured: boolean;
  isActive: boolean;
  isUpcoming: boolean;
  views: number;
  uploadedBy?: {
    id: string;
    username: string;
    name: string;
    phoneNumber: string; // ✅ CHANGED
  };
  tags?: string[];
  language?: string;
  ageRestriction?: string;
  status?: 'draft' | 'scheduled' | 'published' | 'archived';
  statusText?: string;
  daysUntilRelease?: number;
  isReminderSet?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePosterData {
  title: string;
  description: string;
  category: string;
  posterUrl: string;
  releaseDate: string;
  duration: number;
  isFree: boolean;
  isFeatured: boolean;
  tags?: string[];
  language?: string;
  ageRestriction?: string;
  status?: 'draft' | 'scheduled' | 'published' | 'archived';
}

export interface UpdatePosterData {
  title?: string;
  description?: string;
  category?: string;
  posterUrl?: string;
  releaseDate?: string;
  duration?: number;
  isFree?: boolean;
  isFeatured?: boolean;
  isActive?: boolean;
  tags?: string[];
  language?: string;
  ageRestriction?: string;
  status?: 'draft' | 'scheduled' | 'published' | 'archived';
}

export interface PosterUploadResponse {
  success: boolean;
  message: string;
  data: {
    filename: string;
    url: string;
    posterUrl: string;
    thumbnailUrl: string;
    size: number;
    mimetype: string;
  };
}

export interface PosterCreateResponse {
  success: boolean;
  message: string;
  data: Poster;
}

export interface PostersResponse {
  success: boolean;
  data: Poster[];
  count: number;
  message?: string;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

// Download related types
export interface Download {
  _id: string;
  id: string;
  userId: string;
  videoId: string;
  video: Video;
  downloadedDate: string;
  isWatched: boolean;
  localPath?: string;
  offlineUrl?: string;
  downloadSize: string;
  progress?: number;
  status: 'pending' | 'downloading' | 'completed' | 'failed';
}

export interface DownloadStats {
  totalDownloads: number;
  totalSize: string;
  watchedCount: number;
  unwatchedCount: number;
}

// Subscription related types
export interface Subscription {
  _id: string;
  userId: string;
  plan: 'basic' | 'premium' | 'pro';
  status: 'active' | 'expired' | 'cancelled';
  startedAt: string;
  expiresAt: string;
  autoRenew: boolean;
  paymentMethod?: string;
  lastPaymentDate?: string;
  nextPaymentDate?: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  currency: string;
  duration: number; // in days
  features: string[];
  description: string;
  isPopular?: boolean;
}

export interface Payment {
  _id: string;
  userId: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  paymentMethod: string;
  transactionId: string;
  paymentDate: string;
}

// API response types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  statusCode?: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: {
    items: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  message?: string;
}

// Category types
export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  videoCount?: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Watch history types
export interface WatchHistory {
  _id: string;
  userId: string;
  videoId: string;
  video: Video;
  watchedAt: string;
  progress: number; // percentage (0-100)
  duration: number; // total duration in seconds
  watchedDuration: number; // watched duration in seconds
}

// Notification types
export interface Notification {
  _id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'video' | 'system';
  data?: any;
  isRead: boolean;
  createdAt: string;
  readAt?: string;
}

// Settings types
export interface UserSettings {
  userId: string;
  autoPlay: boolean;
  videoQuality: 'auto' | '360p' | '480p' | '720p' | '1080p';
  downloadQuality: '360p' | '480p' | '720p';
  downloadOverWifiOnly: boolean;
  pushNotifications: boolean;
  emailNotifications: boolean;
  language: string;
  theme: 'light' | 'dark' | 'auto';
  createdAt: string;
  updatedAt: string;
}

// Stats types
export interface PlatformStats {
  totalUsers: number;
  totalVideos: number;
  totalDownloads: number;
  totalViews: number;
  totalWatchTime: number;
  activeUsersToday: number;
  newUsersToday: number;
  revenueToday?: number;
  storageUsed?: string;
}

// Error types
export interface ApiError {
  message: string;
  statusCode: number;
  errors?: Record<string, string[]>;
  timestamp?: string;
}

// Form types
export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'textarea' | 'select' | 'date' | 'file';
  required?: boolean;
  placeholder?: string;
  options?: Array<{ label: string; value: string }>;
  validation?: {
    pattern?: RegExp;
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
  };
  errorMessage?: string;
}

// App constants
export interface AppConfig {
  apiUrl: string;
  uploadUrl: string;
  videoFormats: string[];
  imageFormats: string[];
  maxFileSize: number;
  maxVideoSize: number;
  maxThumbnailSize: number;
  supportedVideoQualities: string[];
  defaultVideoQuality: string;
}

// Component props
export interface VideoCardProps {
  video: Video;
  onPress?: (video: Video) => void;
  onDownload?: (video: Video) => void;
  onLike?: (video: Video) => void;
  showActions?: boolean;
  compact?: boolean;
  horizontal?: boolean;
}

export interface VideoPlayerProps {
  videoId: string;
  videoUrl: string;
  videoTitle: string;
  thumbnailUrl?: string;
  autoPlay?: boolean;
  onPlay?: () => void;
  onPause?: () => void;
  onEnd?: () => void;
  onError?: (error: any) => void;
  onBack?: () => void;
  showControls?: boolean;
  style?: any;
}

// Navigation types
export type RootStackParamList = {
  Home: undefined;
  VideoPlayer: { videoId: string; videoUrl?: string };
  Downloads: undefined;
  Upcoming: undefined;
  Profile: undefined;
  Login: undefined;
  Register: undefined;
  AdminDashboard: undefined;
  UploadVideo: undefined;
  VideoList: undefined;
  EditVideo: { videoId: string };
  Categories: undefined;
  Settings: undefined;
  Subscription: undefined;
  Payment: { plan: string };
  Search: { query?: string };
  Notifications: undefined;
  WatchHistory: undefined;
  About: undefined;
  Help: undefined;
};

// Hook return types
export interface UseAuthReturn {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (credentials: RegisterCredentials) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => Promise<void>;
  refreshToken: () => Promise<void>;
}

export interface UseVideosReturn {
  videos: Video[];
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  page: number;
  total: number;
  fetchVideos: (params?: any) => Promise<void>;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  searchVideos: (query: string) => Promise<void>;
  getVideoById: (id: string) => Promise<Video | null>;
  likeVideo: (videoId: string) => Promise<void>;
  unlikeVideo: (videoId: string) => Promise<void>;
}

export interface UseDownloadsReturn {
  downloads: DownloadedVideo[];
  isLoading: boolean;
  error: string | null;
  stats: DownloadStats;
  fetchDownloads: () => Promise<void>;
  downloadVideo: (video: Video) => Promise<void>;
  deleteDownload: (downloadId: string) => Promise<void>;
  deleteAllDownloads: () => Promise<void>;
  markAsWatched: (downloadId: string, watched: boolean) => Promise<void>;
  getDownloadStats: () => Promise<DownloadStats>;
}