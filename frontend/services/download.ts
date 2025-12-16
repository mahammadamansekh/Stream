import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';

export const DownloadService = {
  async downloadVideo(
    url: string,
    fileName: string,
    onProgress?: (progress: number) => void
  ): Promise<string> {
    const downloadDir = `${FileSystem.documentDirectory}downloads/`;
    
    // Create directory if not exists
    const dirInfo = await FileSystem.getInfoAsync(downloadDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(downloadDir, { intermediates: true });
    }

    const fileUri = `${downloadDir}${fileName}`;
    
    const downloadResumable = FileSystem.createDownloadResumable(
      url,
      fileUri,
      {},
      (downloadProgress) => {
        const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
        onProgress?.(progress);
      }
    );

    const result = await downloadResumable.downloadAsync();
    
    if (!result) {
      throw new Error('Download failed');
    }

    // Save to media library on Android
    if (Platform.OS === 'android') {
      const asset = await MediaLibrary.createAssetAsync(result.uri);
      await MediaLibrary.createAlbumAsync('VideoStreamApp', asset, false);
    }

    return result.uri;
  },

  async getDownloadedVideos(): Promise<string[]> {
    const downloadDir = `${FileSystem.documentDirectory}downloads/`;
    const dirInfo = await FileSystem.getInfoAsync(downloadDir);
    
    if (!dirInfo.exists) {
      return [];
    }

    const files = await FileSystem.readDirectoryAsync(downloadDir);
    return files.map(file => `${downloadDir}${file}`);
  },

  async deleteDownloadedVideo(fileUri: string): Promise<void> {
    await FileSystem.deleteAsync(fileUri);
  },

  async getDownloadInfo(fileUri: string): Promise<FileSystem.FileInfo> {
    return await FileSystem.getInfoAsync(fileUri);
  },
};