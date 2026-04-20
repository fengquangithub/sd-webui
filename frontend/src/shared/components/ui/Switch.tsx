import { type FC, useId } from 'react';

import { cn } from '@utils/cn';

export interface SwitchProps {
  /** 标签 */
  label?: string;
  /** 是否选中 */
  checked: boolean;
  /** 变更回调 */
  onChange: (checked: boolean) => void;
  /** 是否禁用 */
  disabled?: boolean;
  /** 尺寸 */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * 开关组件
 */
export const Switch: FC<SwitchProps> = ({
  label,
  checked,
  onChange,
  disabled = false,
  size = 'md',
  className,
}) => {
  const generatedId = useId();
  const switchId = `switch-${generatedId}`;

  const sizes = {
    sm: { width: 'w-8', height: 'h-4', knob: 'h-3 w-3', translate: 'translate-x-4' },
    md: { width: 'w-11', height: 'h-6', knob: 'h-5 w-5', translate: 'translate-x-5' },
    lg: { width: 'w-14', height: 'h-7', knob: 'h-6 w-6', translate: 'translate-x-7' },
  };

  const handleToggle = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  return (
    <div
      className={cn(
        'flex items-center',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <div
        className={cn(
          'relative flex cursor-pointer items-center rounded-full transition-colors duration-200 ease-in-out',
          'focus-within:ring-2 focus-within:ring-blue-500',
          checked ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600',
          sizes[size].width,
          sizes[size].height,
        )}
        onClick={handleToggle}
      >
        <span
          className={cn(
            'block transform rounded-full bg-white transition-transform duration-200 ease-in-out',
            sizes[size].knob,
            checked ? sizes[size].translate : 'translate-x-0.5',
          )}
        />
      </div>
      {label && (
        <span className="ml-3 cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300" onClick={handleToggle}>{label}</span>
      )}
      <input
        id={switchId}
        type="checkbox"
        checked={checked}
        onChange={() => {}}
        disabled={disabled}
        className="sr-only hidden"
      />
    </div>
  );
};
