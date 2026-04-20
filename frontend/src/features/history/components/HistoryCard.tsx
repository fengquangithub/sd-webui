import { type FC, memo, useMemo } from 'react';

import { Badge } from '../../../shared/components/ui/Badge';

import type { HistoryRecord } from '../api/historyApi';

interface HistoryCardProps {
  record: HistoryRecord;
  isSelected: boolean;
  isSelectMode: boolean;
  onToggleFavorite: () => void;
  onDelete: () => void;
  onToggleSelection: () => void;
  onViewDetail?: () => void;
}

/**
 * 历史记录卡片组件 - 使用 memo 优化渲染
 */
export const HistoryCard: FC<HistoryCardProps> = memo(
  ({ record, isSelected, isSelectMode, onToggleFavorite, onDelete, onToggleSelection, onViewDetail }) => {
    // 使用 useMemo 避免重复计算
    const formattedDate = useMemo(
      () => new Date(record.createdAt).toLocaleDateString(),
      [record.createdAt],
    );

    const promptPreview = useMemo(
      () => record.prompt.slice(0, 40) + (record.prompt.length > 40 ? '...' : ''),
      [record.prompt],
    );

    /**
     * 格式化时间为可读字符串(智能显示天-时-分-秒)
     */
    const formatTime = (seconds: number): string => {
      const days = Math.floor(seconds / 86400);
      const hours = Math.floor((seconds % 86400) / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const secs = Math.round(seconds % 60);

      const parts: string[] = [];
      if (days > 0) {
        parts.push(`${days}天`);
      }
      if (hours > 0) {
        parts.push(`${hours}时`);
      }
      if (minutes > 0) {
        parts.push(`${minutes}分`);
      }
      if (secs > 0 || parts.length === 0) {
        parts.push(`${secs}秒`);
      }

      return parts.join('');
    };

    return (
      <div
        className={`group relative h-full overflow-hidden rounded-lg bg-white shadow-md transition-shadow hover:shadow-lg dark:bg-gray-800 ${
          isSelectMode && isSelected ? 'ring-2 ring-blue-500' : ''
        }`}
        onClick={isSelectMode ? onToggleSelection : undefined}
      >
        {/* 选择框 */}
        {isSelectMode && (
          <div className="absolute left-2 top-2 z-10" onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onToggleSelection}
              className="h-5 w-5 cursor-pointer rounded"
            />
          </div>
        )}

        {/* 收藏按钮 */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          className="absolute right-2 top-2 z-10 rounded-full bg-black/50 p-1.5 transition-colors hover:bg-black/70"
          title={record.isFavorite ? '取消收藏' : '加入收藏'}
        >
          {record.isFavorite ? '⭐' : '☆'}
        </button>

        {/* 状态标签 */}
        <div
          className="absolute left-2 top-2 z-10"
          style={{ display: isSelectMode ? 'none' : 'block' }}
        >
          {record.status === 'failed' ? (
            <Badge variant="danger" className="text-xs">
              生成失败
            </Badge>
          ) : record.status === 'running' ? (
            <Badge variant="warning" className="text-xs">
              生成中...
            </Badge>
          ) : record.status === 'pending' ? (
            <Badge variant="default" className="text-xs">
              等待中
            </Badge>
          ) : (
            <Badge variant="info" className="text-xs">
              {record.mode === 'txt2img'
                ? '文生图'
                : record.mode === 'img2img'
                  ? '图生图'
                  : record.mode === 'inpaint'
                    ? '修复'
                    : record.mode === 'upscale'
                      ? '放大'
                      : record.mode === 'video'
                        ? '视频'
                        : '未知'}
            </Badge>
          )}
        </div>

        {/* 缩略图 - 使用懒加载 */}
        <div className="aspect-square bg-gray-100 dark:bg-gray-700">
          {record.status === 'failed' && !record.imageUrl ? (
            // 失败状态且没有图片：显示撕裂的图片图标
            <div className="flex h-full w-full items-center justify-center bg-red-50 text-red-400 dark:bg-red-900/20">
              <svg
                className="h-16 w-16"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                />
              </svg>
            </div>
          ) : record.mode === 'video' && record.outputVideoPath ? (
            // 视频模式：显示视频缩略图
            <video
              src={record.outputVideoPath.startsWith('http')
                ? record.outputVideoPath
                : `/api/v1/files/output/${record.outputVideoPath.split('/').pop()}`}
              className="h-full w-full object-cover"
              preload="metadata"
            />
          ) : record.imageUrl ? (
            // 有图片 URL：显示图片
            <img
              src={record.imageUrl}
              alt={record.prompt.slice(0, 50)}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
              onError={(e) => {
                // 图片加载失败时显示默认占位图
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
                const placeholder = target.parentElement?.querySelector('.placeholder');
                if (placeholder) {
                  placeholder.classList.remove('hidden');
                }
              }}
            />
          ) : (
            // 没有图片 URL 但不是失败状态：显示加载中占位图
            <div className="flex h-full w-full items-center justify-center bg-gray-100 text-gray-400 dark:bg-gray-700">
              <svg
                className="h-12 w-12 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
          )}
          {/* 默认占位图（隐藏） */}
          <div className="placeholder hidden h-full w-full items-center justify-center bg-gray-200 text-gray-400 dark:bg-gray-600">
            <svg
              className="h-12 w-12"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m4 16 8.586-8.586a2 2 0 0 1 2.828 0L16 7.999l-8 8H4v-4Z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m10 16 2-2m0 0 2-2m-2 2V8"
              />
            </svg>
          </div>
        </div>

        {/* 信息区域 */}
        <div className="p-3">
          {/* 日期和模式 */}
          <div className="mb-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>{formattedDate}</span>
            <span>{record.generationTime ? formatTime(record.generationTime / 1000) : ''}</span>
          </div>

          {/* 提示词预览 */}
          <div
            className="mb-2 truncate text-sm text-gray-700 dark:text-gray-300"
            title={record.prompt}
          >
            {promptPreview}
          </div>

          {/* 参数信息 */}
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <div className="flex gap-2">
              <span>{record.steps}步</span>
              <span>CFG:{record.cfgScale}</span>
            </div>
            <span>#{record.seed}</span>
          </div>
        </div>

        {/* Hover 操作按钮 */}
        {!isSelectMode && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-black/70 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onViewDetail?.();
              }}
              className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100"
            >
              查看详情
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-600"
            >
              删除
            </button>
          </div>
        )}
      </div>
    );
  },
);

HistoryCard.displayName = 'HistoryCard';
