import axios from 'axios';
import React, { useState } from 'react';

import { Slider } from '../../../shared/components/ui/Slider';
import { Switch } from '../../../shared/components/ui/Switch';

export interface ControlNetPanelProps {
  enabled: boolean;
  modelPath: string;
  imagePath: string;
  strength: number;
  canny: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onModelPathChange: (path: string) => void;
  onImagePathChange: (path: string) => void;
  onStrengthChange: (strength: number) => void;
  onCannyChange: (canny: boolean) => void;
  availableModels?: Array<{ name: string; path: string }>;
  currentModel?: {
    name: string;
    architectureType?: string;
  };
}

/**
 * ControlNet 配置面板组件
 * ControlNet 仅支持 SD1.5 架构模型
 */
export const ControlNetPanel: React.FC<ControlNetPanelProps> = ({
  enabled,
  modelPath,
  imagePath,
  strength,
  canny,
  onEnabledChange,
  onModelPathChange,
  onImagePathChange,
  onStrengthChange,
  onCannyChange,
  availableModels = [],
  currentModel,
}) => {
  const [uploading, setUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(true);

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  // 检测当前模型是否为 SD1.5
  const isSD15Model =
    currentModel?.architectureType === 'sd15' ||
    currentModel?.name.toLowerCase().includes('sd1.5') ||
    currentModel?.name.toLowerCase().includes('sd15');

  const isControlNetSupported = isSD15Model;
  const showWarning = !isControlNetSupported && enabled;
  const isDisabled = !isControlNetSupported;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    setUploading(true);
    try {
      // 显示预览
      const previewUrl = URL.createObjectURL(file);
      setImagePreview(previewUrl);

      // 上传文件到服务器
      const formData = new FormData();
      formData.append('file', file);
      formData.append('subdir', 'controlnet/images');

      const response = await axios.post('/api/v1/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data.success) {
        const filePath = response.data.data.path;
        onImagePathChange(filePath);
      }
    } catch (error) {
      console.error('上传控制图失败:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = () => {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
    onImagePathChange('');
  };

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
      {/* 标题栏 - 可点击折叠 */}
      <button
        type="button"
        onClick={toggleCollapse}
        className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">ControlNet 控制</span>
        <span
          className={`transform transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {/* 内容区域 */}
      {!isCollapsed && (
        <div className="p-4">
          {/* Switch 开关 */}
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              启用 ControlNet
            </span>
            <Switch
              checked={enabled}
              onChange={onEnabledChange}
              size="md"
            />
          </div>

          {enabled && (
            <div className="space-y-4">
          {/* 不支持的模型警告 */}
          {!isControlNetSupported && (
            <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-900/20">
              <div className="flex items-start gap-2">
                <span className="text-orange-600 dark:text-orange-400">⚠️</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
                    ControlNet 仅支持 SD1.5 模型
                  </p>
                  <p className="mt-1 text-xs text-orange-700 dark:text-orange-400">
                    当前模型 "{currentModel?.name || '未知'}" 不是 SD1.5 架构,ControlNet 功能已禁用。
                    请切换到 SD1.5 模型以使用此功能。
                  </p>
                </div>
              </div>
            </div>
          )}

          {isControlNetSupported && (
            <>
          {/* ControlNet 模型选择 */}
          <div>
            <label className="mb-1 block text-xs text-gray-600 dark:text-gray-400">
              ControlNet 模型
            </label>
            {availableModels.length > 0 ? (
              <select
                value={modelPath}
                onChange={(e) => onModelPathChange(e.target.value)}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700"
              >
                <option value="">请选择 ControlNet 模型</option>
                {availableModels.map((model) => (
                  <option key={model.path} value={model.path}>
                    {model.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                <p className="font-medium">暂无可用的 ControlNet 模型</p>
                <p className="mt-1 text-xs">
                  请前往「模型管理」→「ControlNet模型」标签页扫描并添加模型
                </p>
              </div>
            )}
          </div>

          {/* 控制图上传 */}
          <div>
            <label className="mb-1 block text-xs text-gray-600 dark:text-gray-400">
              控制图
            </label>

            {/* 上传区域 */}
            <div className="space-y-2">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={uploading}
                className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
              />

              {uploading && (
                <p className="text-xs text-blue-600 dark:text-blue-400">上传中...</p>
              )}

              {/* 图片预览 */}
              {imagePreview && (
                <div className="relative mt-2">
                  <img
                    src={imagePreview}
                    alt="ControlNet 控制图"
                    className="h-32 w-full rounded-lg border border-gray-300 object-contain dark:border-gray-600"
                  />
                  <button
                    onClick={handleRemoveImage}
                    className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white text-sm shadow hover:bg-red-600"
                    title="移除图片"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 强度滑块 */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs text-gray-600 dark:text-gray-400">强度</label>
              <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
                {strength.toFixed(2)}
              </span>
            </div>
            <Slider
              value={strength}
              onChange={(value) => onStrengthChange(value)}
              min={0}
              max={1}
              step={0.05}
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              控制强度：0（无控制）- 1（完全控制）
            </p>
          </div>

          {/* Canny 预处理 */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="canny-checkbox"
              checked={canny}
              onChange={(e) => onCannyChange(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="canny-checkbox" className="text-xs text-gray-700 dark:text-gray-300">
              启用 Canny 边缘检测预处理
            </label>
          </div>
          </>
          )}
            </div>
          )}

          {!enabled && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              启用 ControlNet 以使用控制图引导图像生成
            </p>
          )}
        </div>
      )}
    </div>
  );
};
