import React from 'react';

import { Slider } from '../../../shared/components/ui/Slider';

export interface CfgScaleSliderProps {
  /** 当前值 */
  value: number;
  /** 变化回调 */
  onChange: (value: number) => void;
  /** 是否禁用 */
  disabled?: boolean;
}

/**
 * CFG Scale 滑块 - 提示词引导系数，范围 0-30
 */
export const CfgScaleSlider: React.FC<CfgScaleSliderProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">CFG Scale</label>
        <span className="rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-400">
          {parseFloat(value.toString()).toFixed(1)}
        </span>
      </div>
      <Slider value={value} onChange={onChange} min={0} max={30} step={0.5} showInput />
      <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>自由 (0-5)</span>
        <span>平衡 (7-10)</span>
        <span>严格 (15+)</span>
      </div>
    </div>
  );
};

export default CfgScaleSlider;
