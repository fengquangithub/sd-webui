import { type FC } from 'react';

import { Button } from '../../../shared/components/ui/Button';

export interface PhotoMakerModelCardProps {
  model: {
    id: number;
    name: string;
    path: string;
    format?: string;
    fileSize?: number;
    description?: string;
    isActive: boolean;
    usageCount?: number;
    createdAt: string;
  };
  isLoading?: boolean;
  onDelete?: () => void;
}

export const PhotoMakerModelCard: FC<PhotoMakerModelCardProps> = ({
  model,
  isLoading,
  onDelete,
}) => {
  const formatFileSize = (bytes?: number) => {
    if (!bytes) {
      return '未知';
    }
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(2)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN');
  };

  return (
    <div className="flex h-full flex-col rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex-1">
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
            {model.name}
          </h3>
          {model.description && (
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
              {model.description}
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2 text-sm text-gray-600 dark:text-gray-400">
        <div className="flex justify-between">
          <span>格式：</span>
          <span className="font-medium">{model.format || 'safetensors'}</span>
        </div>
        <div className="flex justify-between">
          <span>大小：</span>
          <span className="font-medium">{formatFileSize(model.fileSize)}</span>
        </div>
        <div className="flex justify-between">
          <span>使用次数：</span>
          <span className="font-medium">{model.usageCount || 0}</span>
        </div>
        <div className="flex justify-between">
          <span>添加时间：</span>
          <span className="font-medium">{formatDate(model.createdAt)}</span>
        </div>
        <div className="truncate">
          <span className="text-gray-500">路径：</span>
          <span className="ml-1 text-xs">{model.path}</span>
        </div>
      </div>

      <div className="mt-auto flex gap-2 pt-4">
        <Button className="flex-1" variant="danger" size="sm" onClick={onDelete} disabled={isLoading}>
          {isLoading ? '删除中...' : '删除'}
        </Button>
      </div>
    </div>
  );
};
