import { type FC, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';

interface VideoPlayerProps {
  videoUrl: string; // /api/v1/files/output/video_xxx.mp4
  posterUrl?: string; // 封面图（可选，使用第一帧）
  width?: number;
  height?: number;
  autoPlay?: boolean;
  controls?: boolean;
  onDownload?: () => void;
}

export const VideoPlayer: FC<VideoPlayerProps> = ({
  videoUrl,
  posterUrl,
  width,
  height,
  autoPlay = false,
  controls = true,
  onDownload,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  const [videoWidth, setVideoWidth] = useState<number | null>(null);
  const [videoHeight, setVideoHeight] = useState<number | null>(null);

  const handleLoadedMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const video = e.currentTarget;
    setDuration(video.duration);
    setVideoWidth(video.videoWidth);
    setVideoHeight(video.videoHeight);
    setIsLoading(false);
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDownload = () => {
    if (onDownload) {
      onDownload();
    } else {
      // 默认下载行为
      const link = document.createElement('a');
      link.href = videoUrl;
      link.download = videoUrl.split('/').pop() || 'video.mp4';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (hasError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-8 dark:border-gray-700 dark:bg-gray-900">
        <div className="mb-4 text-6xl">🎬</div>
        <p className="text-lg font-medium text-gray-600 dark:text-gray-400">视频加载失败</p>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-500">
          文件可能不存在或格式不支持
        </p>
        <Button variant="secondary" className="mt-4" onClick={handleDownload}>
          尝试下载
        </Button>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      {/* 视频容器 */}
      <div
        className="relative overflow-hidden rounded-lg bg-black"
        style={{
          width: width ? `${width}px` : '100%',
          aspectRatio: videoWidth && videoHeight ? `${videoWidth}/${videoHeight}` : '16/9',
        }}
      >
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
            <Spinner size="lg" />
          </div>
        )}

        <video
          src={videoUrl}
          poster={posterUrl}
          className="h-full w-full object-contain"
          controls={controls}
          autoPlay={autoPlay}
          preload="metadata"
          onLoadedMetadata={handleLoadedMetadata}
          onError={handleError}
        />
      </div>

      {/* 视频信息栏 */}
      {(duration !== null || videoWidth !== null) && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
          <div className="flex items-center gap-4">
            {duration !== null && (
              <span>时长: {formatDuration(duration)}</span>
            )}
            {videoWidth !== null && videoHeight !== null && (
              <span>分辨率: {videoWidth}×{videoHeight}</span>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={handleDownload}>
            下载视频
          </Button>
        </div>
      )}
    </div>
  );
};
