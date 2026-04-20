import { type FC } from 'react';

import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';

export interface ModelCardProps {
  model: {
    id: number;
    name: string;
    path: string;
    type: 'stable-diffusion' | 'upscale' | 'inpaint';
    architectureType?: 'separated' | 'integrated';
    vaePath?: string;
    llmPath?: string;
    isDefault: boolean;
    isActive: boolean;
    fileSize?: number;
    usageCount?: number;
    createdAt: string;
  };
  isLoading?: boolean;
  onLoad?: () => void;
  onUnload?: () => void;
  onSetDefault?: () => void;
  onDelete?: () => void;
  onConfigure?: () => void;
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes?: number): string {
  if (!bytes) {return '未知';}
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) {return `${gb.toFixed(2)} GB`;}
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

/**
 * 获取类型图标
 */
function getTypeIcon(type: string): string {
  switch (type) {
    case 'stable-diffusion':
      return '🎨';
    case 'upscale':
      return '🔍';
    case 'inpaint':
      return '✏️';
    default:
      return '📦';
  }
}

/**
 * 模型卡片组件
 */
export const ModelCard: FC<ModelCardProps> = ({
  model,
  isLoading = false,
  onLoad,
  onUnload,
  onSetDefault,
  onDelete,
  onConfigure,
}) => {
  const isSeparated = model.architectureType === 'separated';

  return (
    <div className="flex h-full flex-col rounded-lg bg-white p-4 shadow-md transition-shadow hover:shadow-lg dark:bg-gray-800">
      {/* 头部 */}
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{getTypeIcon(model.type)}</span>
          <div>
            <h3 className="max-w-[200px] truncate font-semibold text-gray-900 dark:text-gray-100">
              {model.name}
            </h3>
            <div className="mt-1 flex gap-1">
              {model.isDefault && (
                <Badge variant="warning">⭐ 默认</Badge>
              )}
              <Badge variant={isSeparated ? 'info' : 'default'}>
                {isSeparated ? '分离模型' : '混合模型'}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* 信息 */}
      <div className="mb-4 flex-1 space-y-2 text-sm text-gray-600 dark:text-gray-400">
        <div className="flex justify-between">
          <span>类型:</span>
          <span className="capitalize">{model.type.replace('-', ' ')}</span>
        </div>
        <div className="flex justify-between">
          <span>大小:</span>
          <span>{formatFileSize(model.fileSize)}</span>
        </div>
        <div className="flex justify-between">
          <span>使用次数:</span>
          <span>{model.usageCount || 0} 次</span>
        </div>
        {model.architectureType === 'separated' && (
          <>
            {model.vaePath && (
              <div className="mt-2 rounded bg-blue-50 p-2 text-xs dark:bg-blue-900/20">
                <div className="font-medium text-blue-700 dark:text-blue-300">VAE:</div>
                <div className="truncate text-blue-600 dark:text-blue-400" title={model.vaePath}>
                  {model.vaePath.split('/').pop()}
                </div>
              </div>
            )}
            {model.llmPath && (
              <div className="mt-2 rounded bg-purple-50 p-2 text-xs dark:bg-purple-900/20">
                <div className="font-medium text-purple-700 dark:text-purple-300">LLM:</div>
                <div className="truncate text-purple-600 dark:text-purple-400" title={model.llmPath}>
                  {model.llmPath.split('/').pop()}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 操作按钮 */}
      <div className="mt-auto flex gap-2 pt-4">
        {!model.isDefault && (
          <Button className="flex-1" size="sm" variant="secondary" onClick={onSetDefault} disabled={isLoading}>
            设为默认
          </Button>
        )}

        {/* 配置按钮 - 只有分离模型才显示 */}
        {model.architectureType === 'separated' && (
          <Button className="flex-1" size="sm" variant="primary" onClick={onConfigure} disabled={isLoading}>
            ⚙️ 配置
          </Button>
        )}

        <Button className="flex-1" size="sm" variant="danger" onClick={onDelete} disabled={isLoading}>
          删除
        </Button>
      </div>
    </div>
  );
};
