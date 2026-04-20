import { forwardRef, type TextareaHTMLAttributes, useId } from 'react';

import { cn } from '@utils/cn';

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** 标签 */
  label?: string;
  /** 错误信息 */
  error?: string;
  /** 是否显示字符计数 */
  showCount?: boolean;
  /** 最大字符数 */
  maxLength?: number;
  /** 自动高度 */
  autoResize?: boolean;
}

/**
 * 多行文本输入框组件
 */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  (
    {
      className,
      label,
      error,
      showCount = false,
      maxLength,
      autoResize = false,
      id,
      value,
      onChange,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const currentValue = (value as string) || '';
    const charCount = currentValue.length;

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (autoResize) {
        e.target.style.height = 'auto';
        e.target.style.height = `${e.target.scrollHeight}px`;
      }
      onChange?.(e);
    };

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <textarea
            id={inputId}
            ref={ref}
            className={cn(
              'w-full rounded-lg border bg-white px-3 py-2 dark:bg-gray-800',
              'text-gray-900 dark:text-gray-100',
              'placeholder-gray-400 dark:placeholder-gray-500',
              'focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500',
              error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600',
              'min-h-[100px] resize-y',
              className,
            )}
            maxLength={maxLength}
            value={currentValue}
            onChange={handleChange}
            {...props}
          />
          {showCount && maxLength && (
            <span className="absolute bottom-2 right-2 text-xs text-gray-400">
              {charCount}/{maxLength}
            </span>
          )}
        </div>
        {error && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    );
  },
);

TextArea.displayName = 'TextArea';
