import { type FC, useEffect } from 'react';

import { cn } from '@utils/cn';

export interface ToastProps {
  /** 消息类型 */
  type?: 'success' | 'error' | 'info' | 'warning';
  /** 标题 */
  title?: string;
  /** 消息内容 */
  message: string;
  /** 关闭回调 */
  onClose: () => void;
  /** 自动关闭时间 (ms) */
  duration?: number;
  className?: string;
}

/**
 * 通知提示组件
 */
export const Toast: FC<ToastProps> = ({
  type = 'info',
  title,
  message,
  onClose,
  duration = 3000,
  className,
}) => {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const icons = {
    success: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
    error: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M6 18L18 6M6 6l12 12"
        />
      </svg>
    ),
    info: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
    warning: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
        />
      </svg>
    ),
  };

  const bgColors = {
    success: 'bg-green-50 dark:bg-green-900/20 border-green-500',
    error: 'bg-red-50 dark:bg-red-900/20 border-red-500',
    info: 'bg-blue-50 dark:bg-blue-900/20 border-blue-500',
    warning: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-500',
  };

  const textColors = {
    success: 'text-green-800 dark:text-green-300',
    error: 'text-red-800 dark:text-red-300',
    info: 'text-blue-800 dark:text-blue-300',
    warning: 'text-yellow-800 dark:text-yellow-300',
  };

  return (
    <div
      className={cn(
        'flex items-start rounded-lg border-l-4 p-4 shadow-lg',
        'animate-slide-in-right',
        bgColors[type],
        className,
      )}
    >
      <div className={cn('flex-shrink-0', textColors[type])}>{icons[type]}</div>
      <div className="ml-3 flex-1">
        {title && <h4 className={cn('font-medium', textColors[type])}>{title}</h4>}
        <p className={cn('mt-1 text-sm', textColors[type])}>{message}</p>
      </div>
      <button
        onClick={onClose}
        className={cn(
          'ml-4 inline-flex rounded-md p-1.5 hover:bg-black/5 focus:outline-none',
          textColors[type],
        )}
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
};
