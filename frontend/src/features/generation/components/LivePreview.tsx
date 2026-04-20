import React, { useState, useCallback } from 'react';

import { Button } from '@components/ui/Button';
import { Slider } from '@components/ui/Slider';
import { Switch } from '@components/ui/Switch';
import { cn } from '@utils/cn';

import {
  usePreview,
  usePreviewWebSocket,
  type PreviewConfig,
} from '../hooks/usePreview';

export interface LivePreviewProps {
  taskId?: string;
  className?: string;
  // 预览选项参数
  taesdPreviewOnly?: boolean;
  previewNoisy?: boolean;
  onPreviewOptionsChange?: (options: { taesdPreviewOnly?: boolean; previewNoisy?: boolean }) => void;
}

/**
 * 实时预览组件
 */
export const LivePreview: React.FC<LivePreviewProps> = ({ 
  taskId, 
  className,
  taesdPreviewOnly = false,
  previewNoisy = false,
  onPreviewOptionsChange,
}) => {
  const [showConfig, setShowConfig] = useState(false);

  const { config, currentPreview, updateConfig } = usePreview({
    enabled: true,
    onPreviewUpdate: (preview) => {
      console.log('Preview updated:', preview);
    },
  });

  const { connected } = usePreviewWebSocket();

  // 处理配置变更
  const handleConfigChange = useCallback(
    async (key: keyof PreviewConfig, value: any) => {
      await updateConfig({ [key]: value });
    },
    [updateConfig],
  );

  if (!taskId) {
    return (
      <div className={cn('rounded-lg bg-gray-100 p-8 text-center dark:bg-gray-800', className)}>
        <div className="text-gray-400 dark:text-gray-500">暂无生成任务</div>
      </div>
    );
  }

  return (
    <div className={cn('relative', className)}>
      {/* 预览图显示区域 */}
      <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-900">
        {currentPreview ? (
          <>
            <img
              src={currentPreview.imageData}
              alt={`Step ${currentPreview.step}`}
              className="h-full w-full object-contain"
            />

            {/* 进度覆盖层 */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
              <div className="mb-2 flex items-center justify-between text-white">
                <span className="text-sm font-medium">步骤 {currentPreview.step}</span>
                <span className="text-sm">{currentPreview.progress.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${currentPreview.progress}%` }}
                />
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <div className="text-center text-gray-500 dark:text-gray-400">
              <div className="mb-2 text-4xl">⏳</div>
              <p>等待预览...</p>
            </div>
          </div>
        )}

        {/* WebSocket 连接状态 */}
        <div className="absolute right-2 top-2">
          <div
            className={cn('h-3 w-3 rounded-full', connected ? 'bg-green-500' : 'bg-red-500')}
            title={connected ? '已连接' : '未连接'}
          />
        </div>

        {/* 配置按钮 */}
        <button
          onClick={() => setShowConfig(!showConfig)}
          className="absolute left-2 top-2 rounded-lg bg-black/50 p-2 text-white transition-colors hover:bg-black/70"
          title="预览设置"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        </button>
      </div>

      {/* 配置面板 */}
      {showConfig && config && (
        <div className="absolute left-2 top-12 z-10 min-w-[200px] rounded-lg bg-white p-4 shadow-xl dark:bg-gray-800">
          <h4 className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">预览设置</h4>

          {/* 启用开关 */}
          <div className="mb-3 flex items-center justify-between">
            <label className="text-sm text-gray-700 dark:text-gray-300">启用预览</label>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => handleConfigChange('enabled', e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
          </div>

          {/* 频率滑块 */}
          <div className="mb-3">
            <label className="mb-1 block text-sm text-gray-700 dark:text-gray-300">
              预览频率：每 {config.frequency} 步
            </label>
            <Slider
              value={config.frequency}
              min={1}
              max={10}
              step={1}
              onChange={(value) => handleConfigChange('frequency', value)}
            />
          </div>

          {/* 质量选择 */}
          <div className="mb-3">
            <label className="mb-1 block text-sm text-gray-700 dark:text-gray-300">预览质量</label>
            <div className="flex gap-1">
              {(['low', 'medium', 'high'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => handleConfigChange('quality', q)}
                  className={cn(
                    'flex-1 rounded px-2 py-1 text-xs',
                    config.quality === q
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
                  )}
                >
                  {q === 'low' && '低'}
                  {q === 'medium' && '中'}
                  {q === 'high' && '高'}
                </button>
              ))}
            </div>
          </div>

          {/* 最大尺寸 */}
          <div className="mb-3">
            <label className="mb-1 block text-sm text-gray-700 dark:text-gray-300">
              最大尺寸：{config.maxSize}px
            </label>
            <Slider
              value={config.maxSize}
              min={256}
              max={1024}
              step={64}
              onChange={(value) => handleConfigChange('maxSize', value)}
            />
          </div>

          {/* 分隔线 */}
          <div className="my-3 border-t border-gray-200 dark:border-gray-700" />

          {/* 预览增强选项 */}
          <div className="space-y-3">
            {/* TAESD Preview Only */}
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm text-gray-700 dark:text-gray-300">
                  TAESD Preview Only
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  仅用TAESD解码预览
                </p>
              </div>
              <Switch
                checked={taesdPreviewOnly}
                onChange={(checked) => onPreviewOptionsChange?.({ taesdPreviewOnly: checked })}
              />
            </div>

            {/* Preview Noisy */}
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm text-gray-700 dark:text-gray-300">
                  Preview Noisy
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  预览去噪输入
                </p>
              </div>
              <Switch
                checked={previewNoisy}
                onChange={(checked) => onPreviewOptionsChange?.({ previewNoisy: checked })}
              />
            </div>
          </div>

          {/* 关闭按钮 */}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowConfig(false)}
            className="mt-2 w-full"
          >
            关闭
          </Button>
        </div>
      )}
    </div>
  );
};

export default LivePreview;
