import { type FC } from 'react';

import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';

export interface TaeModelCardProps {
  model: {
    id: number;
    name: string;
    path: string;
    format?: string;
    fileSize?: number;
    isActive: boolean;
  };
  isLoading?: boolean;
  onDelete?: () => void;
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes?: number): string {
  if (!bytes) {return '未知';}
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${gb.toFixed(2)} GB`;
  }
  return `${mb.toFixed(2)} MB`;
}

/**
 * TAE 模型卡片组件 (TAESD - Tiny AutoEncoder for Stable Diffusion)
 */
export const TaeModelCard: FC<TaeModelCardProps> = ({
  model,
  isLoading = false,
  onDelete,
}) => {
  return (
    <div className="flex h-full flex-col rounded-lg bg-white p-4 shadow-md transition-shadow hover:shadow-lg dark:bg-gray-800">
      {/* 头部 */}
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⚡</span>
          <div>
            <h3 className="max-w-[200px] truncate font-semibold text-gray-900 dark:text-gray-100">
              {model.name}
            </h3>
            {model.format && (
              <Badge variant="info" className="mt-1">
                {model.format}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* 信息 */}
      <div className="mb-4 flex-1 space-y-2 text-sm text-gray-600 dark:text-gray-400">
        <div className="flex justify-between">
          <span>格式:</span>
          <span>{model.format || '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span>大小:</span>
          <span>{formatFileSize(model.fileSize)}</span>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="mt-auto flex gap-2 pt-4">
        <Button size="sm" variant="danger" onClick={onDelete} disabled={isLoading} className="flex-1">
          删除
        </Button>
      </div>
    </div>
  );
};
