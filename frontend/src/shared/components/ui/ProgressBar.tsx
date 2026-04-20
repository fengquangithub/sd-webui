import { memo } from 'react';

export type ProgressBarSize = 'sm' | 'md' | 'lg';

export interface ProgressBarProps {
  /** 进度值 (0-100) */
  value: number;
  /** 进度条大小 */
  size?: ProgressBarSize;
  /** 是否显示动画 */
  animated?: boolean;
  /** 是否显示条纹 */
  striped?: boolean;
  /** 自定义类名 */
  className?: string;
  /** 是否显示文本标签 */
  showLabel?: boolean;
  /** 自定义标签文本 */
  label?: string;
  /** 进度条颜色 */
  color?: 'blue' | 'green' | 'yellow' | 'red' | 'gray';
}

const sizeStyles: Record<ProgressBarSize, string> = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-4',
};

const colorStyles: Record<NonNullable<ProgressBarProps['color']>, string> = {
  blue: 'bg-blue-600 dark:bg-blue-500',
  green: 'bg-green-600 dark:bg-green-500',
  yellow: 'bg-yellow-500 dark:bg-yellow-400',
  red: 'bg-red-600 dark:bg-red-500',
  gray: 'bg-gray-600 dark:bg-gray-500',
};

export const ProgressBar = memo(({
  value,
  size = 'md',
  animated = false,
  striped = false,
  className,
  showLabel = false,
  label,
  color = 'blue',
}: ProgressBarProps) => {
  // 确保值在 0-100 之间
  const normalizedValue = Math.min(100, Math.max(0, value));

  const baseStyles = `w-full rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 ${sizeStyles[size]}`;
  const barStyles = `h-full ${colorStyles[color]} transition-all duration-300 ease-in-out`;

  // 条纹效果
  const stripedStyles = striped
    ? 'bg-stripes'
    : '';

  // 动画效果
  const animatedStyles = animated
    ? 'animate-progress'
    : '';

  return (
    <div className={className}>
      <div className={baseStyles}>
        <div
          className={`${barStyles} ${stripedStyles} ${animatedStyles}`}
          style={{ width: `${normalizedValue}%` }}
          role="progressbar"
          aria-valuenow={normalizedValue}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
      {showLabel && (
        <div className="mt-1 flex justify-between text-xs text-gray-600 dark:text-gray-400">
          <span>{label || '进度'}</span>
          <span>{Math.round(normalizedValue)}%</span>
        </div>
      )}
    </div>
  );
});

ProgressBar.displayName = 'ProgressBar';
