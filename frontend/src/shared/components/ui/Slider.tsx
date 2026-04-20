import { type FC, type ChangeEvent, useId } from 'react';

import { cn } from '@utils/cn';

export interface SliderProps {
  /** 标签 */
  label?: string;
  /** 最小值 */
  min?: number;
  /** 最大值 */
  max?: number;
  /** 步长 */
  step?: number;
  /** 当前值 */
  value: number;
  /** 值变更回调 */
  onChange: (value: number) => void;
  /** 是否显示数值输入框 */
  showInput?: boolean;
  /** 是否显示标记点 */
  marks?: Array<{ value: number; label: string }>;
  className?: string;
}

/**
 * 滑块组件
 */
export const Slider: FC<SliderProps> = ({
  label,
  min = 0,
  max = 100,
  step = 1,
  value,
  onChange,
  showInput = false,
  marks,
  className,
}) => {
  const generatedId = useId();
  const sliderId = `slider-${generatedId}`;

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(Number(e.target.value));
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newValue = Number(e.target.value);
    if (newValue >= min && newValue <= max) {
      onChange(newValue);
    }
  };

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor={sliderId}
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            {label}
          </label>
          {showInput && (
            <input
              type="number"
              value={value}
              onChange={handleInputChange}
              min={min}
              max={max}
              step={step}
              className="w-20 rounded-md border bg-white px-2 py-1 text-right text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            />
          )}
          {!showInput && (
            <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{value}</span>
          )}
        </div>
      )}
      <div className="relative">
        <input
          id={sliderId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={handleChange}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-blue-600 dark:bg-gray-700"
        />
      </div>
      {marks && marks.length > 0 && (
        <div className="relative mt-2 flex justify-between">
          {marks.map((mark) => (
            <div key={mark.value} className="flex flex-col items-center">
              <div
                className={cn(
                  'h-1 w-1 rounded-full',
                  value >= mark.value ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600',
                )}
              />
              <span className="mt-1 text-xs text-gray-500">{mark.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
