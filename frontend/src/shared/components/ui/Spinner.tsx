import { type FC } from 'react';

import { cn } from '@utils/cn';

export interface SpinnerProps {
  /** 尺寸 */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * 加载旋转图标组件
 */
export const Spinner: FC<SpinnerProps> = ({ size = 'md', className }) => {
  const sizes = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  return (
    <svg
      className={cn('animate-spin', sizes[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
};

export interface BadgeProps {
  /** 变体 */
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info';
  /** 尺寸 */
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  className?: string;
}

/**
 * 徽章组件
 */
export const Badge: FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  children,
  className,
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full font-medium',
        {
          default: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
          primary: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
          success: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
          warning: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
          error: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
          info: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-300',
        }[variant],
        {
          sm: 'px-2 py-0.5 text-xs',
          md: 'px-2.5 py-0.5 text-sm',
          lg: 'px-3 py-1 text-base',
        }[size],
        className,
      )}
    >
      {children}
    </span>
  );
};
