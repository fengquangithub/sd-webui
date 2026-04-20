import React, { useState, useRef } from 'react';
import { Button } from '../../../shared/components/ui/Button';
import { Switch } from '../../../shared/components/ui/Switch';

export interface ReferenceImage {
  file?: File;
  path: string;
  index: number;
  previewUrl?: string;
}

export interface ReferenceImageUploaderProps {
  images: ReferenceImage[];
  onChange: (images: ReferenceImage[]) => void;
  increaseRefIndex?: boolean;
  disableAutoResize?: boolean;
  onIncreaseRefIndexChange?: (value: boolean) => void;
  onDisableAutoResizeChange?: (value: boolean) => void;
  disabled?: boolean;
}

/**
 * Reference Image Uploader 组件
 * 用于 Flux Kontext 模型的参考图引导功能
 */
export const ReferenceImageUploader: React.FC<ReferenceImageUploaderProps> = ({
  images,
  onChange,
  increaseRefIndex = true,
  disableAutoResize = false,
  onIncreaseRefIndexChange,
  onDisableAutoResizeChange,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  // 处理文件选择
  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const newImages: ReferenceImage[] = Array.from(files).map((file, idx) => ({
      file,
      path: URL.createObjectURL(file), // 临时使用 object URL
      index: images.length + idx + 1,
      previewUrl: URL.createObjectURL(file),
    }));

    onChange([...images, ...newImages]);
  };

  // 处理拖拽放置
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  // 处理拖拽进入
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  // 处理拖拽离开
  const handleDragLeave = () => {
    setDragOver(false);
  };

  // 移除图像
  const handleRemoveImage = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    // 重新索引
    newImages.forEach((img, i) => {
      img.index = i + 1;
    });
    onChange(newImages);
  };

  // 上移图像
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newImages = [...images];
    [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]];
    // 重新索引
    newImages.forEach((img, i) => {
      img.index = i + 1;
    });
    onChange(newImages);
  };

  // 下移图像
  const handleMoveDown = (index: number) => {
    if (index === images.length - 1) return;
    const newImages = [...images];
    [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];
    // 重新索引
    newImages.forEach((img, i) => {
      img.index = i + 1;
    });
    onChange(newImages);
  };

  // 清空所有图像
  const handleClearAll = () => {
    // 释放 object URLs
    images.forEach((img) => {
      if (img.previewUrl && img.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(img.previewUrl);
      }
    });
    onChange([]);
  };

  return (
    <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-800 dark:bg-cyan-900/20">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <h4 className="text-sm font-medium text-cyan-900 dark:text-cyan-100">
            参考图 (Flux Kontext)
          </h4>
          <p className="mt-1 text-xs text-cyan-700 dark:text-cyan-400">
            上传参考图像引导 Flux 模型生成符合预期的结果
          </p>
        </div>
        <div className="rounded bg-cyan-200 px-2 py-1 text-xs font-medium text-cyan-800 dark:bg-cyan-800 dark:text-cyan-200">
          {images.length > 0 ? `${images.length} 张` : '未添加'}
        </div>
      </div>

      {/* 上传区域 */}
      <div
        className={`mb-4 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
          dragOver
            ? 'border-cyan-500 bg-cyan-100 dark:border-cyan-400 dark:bg-cyan-900/40'
            : 'border-cyan-300 hover:border-cyan-400 dark:border-cyan-700 dark:hover:border-cyan-600'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFileSelect(e.target.files)}
          className="hidden"
          disabled={disabled}
        />
        <div className="text-cyan-600 dark:text-cyan-400">
          <svg
            className="mx-auto mb-2 h-10 w-10"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
          <p className="text-sm">拖拽图片到此处，或点击选择文件</p>
          <p className="mt-1 text-xs text-cyan-500 dark:text-cyan-600">
            支持 JPG、PNG、WebP 格式
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          className="mt-3"
        >
          选择图片
        </Button>
      </div>

      {/* 参考图列表 */}
      {images.length > 0 && (
        <div className="mb-4 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-cyan-900 dark:text-cyan-100">
              已添加的参考图
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              disabled={disabled}
              className="text-xs text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              清空全部
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="relative group overflow-hidden rounded-lg border border-cyan-200 bg-white dark:border-cyan-800 dark:bg-gray-800"
              >
                {/* 序号标签 */}
                <div className="absolute left-2 top-2 z-10 rounded bg-black/60 px-2 py-1 text-xs font-medium text-white">
                  #{img.index}
                </div>

                {/* 预览图 */}
                <div className="aspect-square overflow-hidden">
                  <img
                    src={img.previewUrl || img.path}
                    alt={`参考图 ${img.index}`}
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* 操作按钮 */}
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveUp(idx)}
                      disabled={idx === 0 || disabled}
                      className="rounded bg-white/90 p-1.5 text-gray-700 hover:bg-white disabled:opacity-50"
                      title="上移"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveDown(idx)}
                      disabled={idx === images.length - 1 || disabled}
                      className="rounded bg-white/90 p-1.5 text-gray-700 hover:bg-white disabled:opacity-50"
                      title="下移"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      disabled={disabled}
                      className="rounded bg-red-500/90 p-1.5 text-white hover:bg-red-600 disabled:opacity-50"
                      title="删除"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 选项设置 */}
      <div className="space-y-3 border-t border-cyan-200 pt-3 dark:border-cyan-800">
        {/* 自动递增索引 */}
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-medium text-cyan-900 dark:text-cyan-100">
              自动递增索引
            </label>
            <p className="text-xs text-cyan-600 dark:text-cyan-500">
              按添加顺序自动分配索引 (1, 2, 3...)
            </p>
          </div>
          <Switch
            checked={increaseRefIndex}
            onChange={onIncreaseRefIndexChange || (() => {})}
            disabled={disabled}
          />
        </div>

        {/* 禁用自动缩放 */}
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-medium text-cyan-900 dark:text-cyan-100">
              禁用自动缩放
            </label>
            <p className="text-xs text-cyan-600 dark:text-cyan-500">
              保持参考图原始尺寸，不进行自动调整
            </p>
          </div>
          <Switch
            checked={disableAutoResize}
            onChange={onDisableAutoResizeChange || (() => {})}
            disabled={disabled}
          />
        </div>
      </div>

      {/* 使用说明 */}
      <div className="mt-4 rounded border border-cyan-200 bg-white p-3 text-xs text-cyan-700 dark:border-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400">
        <p className="font-medium mb-1">💡 使用提示:</p>
        <ul className="list-disc pl-4 space-y-1">
          <li>仅适用于 Flux Kontext 架构模型</li>
          <li>建议上传 1-3 张高质量参考图</li>
          <li>参考图应与目标生成内容相关</li>
          <li>可通过拖拽调整参考图顺序</li>
        </ul>
      </div>
    </div>
  );
};

export default ReferenceImageUploader;
