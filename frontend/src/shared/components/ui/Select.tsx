import { type FC, type SelectHTMLAttributes, useId } from 'react';

import { cn } from '@utils/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** 标签 */
  label?: string;
  /** 选项列表 - 如果提供了 options，将使用 options 而不是 children */
  options?: SelectOption[];
  /** 错误信息 */
  error?: string;
  /** 是否可搜索 (基础实现) */
  searchable?: boolean;
}

/**
 * 下拉选择框组件
 */
export const Select: FC<SelectProps> = ({
  className,
  label,
  options = [], // 设置默认值为空数组
  error,
  id,
  ...props
}) => {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn(
          'w-full rounded-lg border bg-white px-3 py-2 dark:bg-gray-800',
          'text-gray-900 dark:text-gray-100',
          'focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500',
          error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600',
          'cursor-pointer',
          className,
        )}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
