import { type FC, type ChangeEvent } from 'react';

import { cn } from '@utils/cn';

export interface DenoisingControlProps {
  /** 去噪强度值 (0-1) */
  value: number;
  /** 变化回调 */
  onChange: (value: number) => void;
  /** 是否禁用 */
  disabled?: boolean;
  /** 自定义类名 */
  className?: string;
}

/**
 * 去噪强度控制组件
 *
 * 用于 img2img 模式，控制重绘幅度
 * - 值越小，保留原图越多
 * - 值越大，变化越大
 *
 * @example
 * ```tsx
 * <DenoisingControl
 *   value={0.75}
 *   onChange={(v) => console.log(v)}
 * />
 * ```
 */
export const DenoisingControl: FC<DenoisingControlProps> = ({
  value,
  onChange,
  disabled = false,
  className,
}) => {
  /**
   * 处理滑块变化
   */
  const handleSliderChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newValue = parseFloat(e.target.value);
    onChange(newValue);
  };

  /**
   * 处理输入框变化
   */
  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newValue = parseFloat(e.target.value);
    if (!isNaN(newValue) && newValue >= 0 && newValue <= 1) {
      onChange(newValue);
    }
  };

  /**
   * 获取描述文字
   */
  const getDescription = () => {
    if (value < 0.3) {
      return '微调 - 保留大部分原图内容';
    } else if (value < 0.5) {
      return '轻度修改 - 保持原图结构';
    } else if (value < 0.7) {
      return '中度修改 - 平衡原图与生成';
    } else if (value < 0.85) {
      return '重度修改 - 大幅改变原图';
    } else {
      return '完全重绘 - 几乎不受原图影响';
    }
  };

  /**
   * 获取颜色等级
   */
  const getLevelColor = () => {
    if (value < 0.3) {return 'text-green-600 dark:text-green-400';}
    if (value < 0.5) {return 'text-blue-600 dark:text-blue-400';}
    if (value < 0.7) {return 'text-yellow-600 dark:text-yellow-400';}
    if (value < 0.85) {return 'text-orange-600 dark:text-orange-400';}
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className={cn('space-y-3', className)}>
      {/* 标题和数值 */}
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">去噪强度</label>
        <div className="flex items-center gap-2">
          <span className={cn('text-xs font-medium', getLevelColor())}>{value.toFixed(2)}</span>
        </div>
      </div>

      {/* 滑块 */}
      <div className="relative mb-6">
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={value}
          onChange={handleSliderChange}
          disabled={disabled}
          className={cn(
            'h-2 w-full cursor-pointer appearance-none rounded-lg',
            'bg-gradient-to-r from-green-400 via-blue-400 via-orange-400 via-yellow-400 to-red-400',
            'disabled:cursor-not-allowed disabled:opacity-50',
            'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900',
          )}
        />

        {/* 刻度标记 */}
        <div className="absolute left-0 right-0 top-full mt-1 flex justify-between text-xs text-gray-400">
          <span>0.0</span>
          <span>0.25</span>
          <span>0.5</span>
          <span>0.75</span>
          <span>1.0</span>
        </div>
      </div>

      {/* 输入框 */}
      <div className="flex items-center gap-2">
        <input
          type="number"
          min="0"
          max="1"
          step="0.01"
          value={value.toFixed(2)}
          onChange={handleInputChange}
          disabled={disabled}
          className={cn(
            'flex-1 rounded-md border px-3 py-1.5 text-sm',
            'bg-white dark:bg-gray-800',
            'border-gray-300 dark:border-gray-600',
            'text-gray-900 dark:text-gray-100',
            'focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500',
            'disabled:cursor-not-allowed disabled:opacity-50',
          )}
        />
      </div>

      {/* 描述文字 */}
      <div className={cn('text-xs', getLevelColor())}>{getDescription()}</div>

      {/* 使用建议 */}
      <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50">
        <h4 className="mb-2 text-xs font-medium text-gray-700 dark:text-gray-300">使用建议</h4>
        <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
          <li>• 0.2-0.4：修复瑕疵、轻微调整</li>
          <li>• 0.4-0.6：风格转换、细节增强</li>
          <li>• 0.6-0.8：创意重绘、大幅度修改</li>
          <li>• 0.8-1.0：基于构图重新创作</li>
        </ul>
      </div>
    </div>
  );
};
