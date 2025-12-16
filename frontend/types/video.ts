export interface Video {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  duration: number; // in seconds
  channelName: string;
  channelAvatar?: string;
  subscribers: number;
  uploadDate: string;
  tags: string[];
  category: string;
  isPremium: boolean;
  resolution?: string;
  size?: number; // in bytes
}

export interface VideoStats {
  likes: number;
  dislikes: number;
  views: number;
  shares: number;
  comments: number;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  likes: number;
  timestamp: Date;
  replies?: Comment[];
}

export interface VideoSource {
  uri: string;
  quality?: string;
  bitrate?: number;
}

export interface VideoPlayerProps {
  source: VideoSource | { uri: string };
  poster?: string;
  title?: string;
  description?: string;
  videoId: string;
  onBack?: () => void;
  autoPlay?: boolean;
}

export interface DownloadProgress {
  progress: number;
  totalBytes: number;
  downloadedBytes: number;
}

export interface RelatedVideo {
  id: string;
  title: string;
  thumbnailUrl: string;
  channelName: string;
  views: number;
  duration: number;
  uploadDate: string;
}