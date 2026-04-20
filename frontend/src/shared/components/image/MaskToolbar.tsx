import { type FC, useCallback } from 'react';

import { Button } from '@components/ui/Button';
import { cn } from '@utils/cn';

import { BRUSH_PRESETS } from './brushEngine';

import type { BrushType } from './brushEngine';

export interface MaskToolbarProps {
  /** 当前画笔大小 */
  brushSize: number;
  /** 画笔大小变化回调 */
  onBrushSizeChange: (size: number) => void;
  /** 当前画笔类型 */
  brushType?: BrushType;
  /** 画笔类型变化回调 */
  onBrushTypeChange?: (type: BrushType) => void;
  /** 是否可以撤销 */
  canUndo: boolean;
  /** 是否可以重做 */
  canRedo: boolean;
  /** 撤销操作 */
  onUndo: () => void;
  /** 重做操作 */
  onRedo: () => void;
  /** 清除蒙版 */
  onClear: () => void;
  /** 反转蒙版 */
  onInvert?: () => void;
  /** 下载蒙版 */
  onDownload: () => void;
  /** 是否禁用 */
  disabled?: boolean;
  /** 自定义类名 */
  className?: string;
}

/**
 * 蒙版工具栏组件
 *
 * 提供蒙版编辑所需的所有工具控制：
 * - 画笔大小调节
 * - 画笔类型选择
 * - 撤销/重做
 * - 清除/反转
 * - 导出蒙版
 *
 * @example
 * ```tsx
 * <MaskToolbar
 *   brushSize={20}
 *   onBrushSizeChange={setBrushSize}
 *   canUndo={true}
 *   canRedo={false}
 *   onUndo={handleUndo}
 *   onRedo={handleRedo}
 *   onClear={handleClear}
 *   onDownload={handleDownload}
 * />
 * ```
 */
export const MaskToolbar: FC<MaskToolbarProps> = ({
  brushSize,
  onBrushSizeChange,
  brushType = 'circle',
  onBrushTypeChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
  onInvert,
  onDownload,
  disabled = false,
  className,
}) => {
  /**
   * 处理画笔预设选择
   */
  const handlePresetSelect = useCallback(
    (preset: keyof typeof BRUSH_PRESETS) => {
      const options = BRUSH_PRESETS[preset];
      onBrushSizeChange(options.size);
      if (onBrushTypeChange) {
        onBrushTypeChange(options.type);
      }
    },
    [onBrushSizeChange, onBrushTypeChange],
  );

  /**
   * 获取画笔类型图标
   */
  const getBrushTypeIcon = (type: BrushType) => {
    switch (type) {
      case 'circle':
        return (
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="8" />
          </svg>
        );
      case 'square':
        return (
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <rect x="4" y="4" width="16" height="16" rx="2" />
          </svg>
        );
      case 'soft':
        return (
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="8">
              <animate attributeName="opacity" values="1;0.5;1" dur="2s" repeatCount="indefinite" />
            </circle>
          </svg>
        );
    }
  };

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800',
        className,
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      {/* 画笔大小控制 */}
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">画笔大小</label>
        <input
          type="range"
          min="5"
          max="100"
          value={brushSize}
          onChange={(e) => onBrushSizeChange(parseInt(e.target.value))}
          disabled={disabled}
          className="h-2 w-24 cursor-pointer appearance-none rounded-lg bg-gray-200 dark:bg-gray-700"
        />
        <span className="w-8 text-right text-xs text-gray-600 dark:text-gray-400">
          {brushSize}px
        </span>
      </div>

      {/* 画笔类型选择 */}
      {onBrushTypeChange && (
        <div className="flex items-center gap-1 border-l border-gray-300 pl-2 dark:border-gray-600">
          <label className="mr-1 text-xs font-medium text-gray-700 dark:text-gray-300">
            笔刷类型
          </label>
          {(['circle', 'square', 'soft'] as BrushType[]).map((type) => (
            <button
              key={type}
              onClick={() => onBrushTypeChange(type)}
              disabled={disabled}
              className={cn(
                'rounded p-2 transition-colors',
                brushType === type
                  ? 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700',
              )}
              title={`${type} brush`}
            >
              {getBrushTypeIcon(type)}
            </button>
          ))}
        </div>
      )}

      {/* 快速预设 */}
      <div className="flex items-center gap-1 border-l border-gray-300 pl-2 dark:border-gray-600">
        <label className="mr-1 text-xs font-medium text-gray-700 dark:text-gray-300">预设</label>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handlePresetSelect('small')}
          disabled={disabled}
          className="px-2 py-1 text-xs"
        >
          小
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handlePresetSelect('medium')}
          disabled={disabled}
          className="px-2 py-1 text-xs"
        >
          中
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handlePresetSelect('large')}
          disabled={disabled}
          className="px-2 py-1 text-xs"
        >
          大
        </Button>
      </div>

      {/* 撤销/重做 */}
      <div className="flex items-center gap-1 border-l border-gray-300 pl-2 dark:border-gray-600">
        <Button
          variant="ghost"
          size="sm"
          onClick={onUndo}
          disabled={disabled || !canUndo}
          title="撤销 (Ctrl+Z)"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
            />
          </svg>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRedo}
          disabled={disabled || !canRedo}
          title="重做 (Ctrl+Y)"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6"
            />
          </svg>
        </Button>
      </div>

      {/* 蒙版操作 */}
      <div className="flex items-center gap-1 border-l border-gray-300 pl-2 dark:border-gray-600">
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          disabled={disabled}
          className="text-red-600 hover:text-red-700 dark:text-red-400"
          title="清除所有蒙版"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </Button>

        {onInvert && (
          <Button variant="ghost" size="sm" onClick={onInvert} disabled={disabled} title="反转蒙版">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
              />
            </svg>
          </Button>
        )}

        <Button
          variant="primary"
          size="sm"
          onClick={onDownload}
          disabled={disabled}
          title="下载蒙版"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
        </Button>
      </div>
    </div>
  );
};
