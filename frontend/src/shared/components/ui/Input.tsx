import { type FC, type InputHTMLAttributes, useId } from 'react';

import { cn } from '@utils/cn';

export interface InputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'prefix' | 'suffix'
> {
  /** 输入框标签 */
  label?: string;
  /** 错误信息 */
  error?: string;
  /** 前缀内容 */
  prefix?: React.ReactNode;
  /** 后缀内容 */
  suffix?: React.ReactNode;
}

/**
 * 输入框组件
 *
 * @example
 * 基础用法:
 * ```tsx
 * <Input placeholder="请输入..." />
 * ```
 *
 * 带标签:
 * ```tsx
 * <Input label="提示词" placeholder="描述你想生成的画面" />
 * ```
 *
 * 带错误提示:
 * ```tsx
 * <Input error="提示词不能为空" />
 * ```
 */
export const Input: FC<InputProps> = ({
  className,
  label,
  error,
  prefix,
  suffix,
  id,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;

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
      <div
        className={cn(
          'relative flex items-center',
          'rounded-lg border bg-white dark:bg-gray-800',
          'focus-within:border-transparent focus-within:ring-2 focus-within:ring-blue-500',
          error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600',
          className,
        )}
      >
        {prefix && <div className="pl-3 text-gray-500 dark:text-gray-400">{prefix}</div>}
        <input
          id={inputId}
          className={cn(
            'w-full bg-transparent px-3 py-2',
            'text-gray-900 dark:text-gray-100',
            'placeholder-gray-400 dark:placeholder-gray-500',
            'focus:outline-none',
            prefix && 'pl-1',
            suffix && 'pr-1',
          )}
          {...props}
        />
        {suffix && <div className="pr-3 text-gray-500 dark:text-gray-400">{suffix}</div>}
      </div>
      {error && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
