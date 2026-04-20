import React from 'react';

import { Slider } from '../../../shared/components/ui/Slider';

export interface StepsSliderProps {
  /** 当前值 */
  value: number;
  /** 变化回调 */
  onChange: (value: number) => void;
  /** 是否禁用 */
  disabled?: boolean;
}

/**
 * 采样步数滑块 - 范围 1-150
 */
export const StepsSlider: React.FC<StepsSliderProps> = ({ value, onChange, disabled = false }) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">采样步数</label>
        <span className="rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-400">
          {value}
        </span>
      </div>
      <Slider value={value} onChange={onChange} min={1} max={150} step={1} />
      <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>快速 (1)</span>
        <span>标准 (20-30)</span>
        <span>高质量 (50+)</span>
      </div>
    </div>
  );
};

export default StepsSlider;
