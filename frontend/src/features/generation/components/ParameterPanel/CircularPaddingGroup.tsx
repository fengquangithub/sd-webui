import React from 'react';

import { Switch } from '../../../../shared/components/ui/Switch';

import type { GenerationParams } from './index';

export interface CircularPaddingGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
}

/**
 * 循环填充配置组 - Circular、CircularX、CircularY
 */
export const CircularPaddingGroup: React.FC<CircularPaddingGroupProps> = ({
  params,
  onChange,
  disabled = false,
}) => {
  const updateParam = <K extends keyof GenerationParams>(key: K, value: GenerationParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900/50">
      <h4 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
        循环填充
      </h4>

      {/* Circular Padding */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            卷积循环填充
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            启用卷积的循环边界处理
          </p>
        </div>
        <Switch
          checked={params.circular ?? false}
          onChange={(checked) => updateParam('circular', checked)}
          disabled={disabled}
        />
      </div>

      {/* CircularX */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            X轴循环RoPE
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            仅在宽度方向启用循环包裹
          </p>
        </div>
        <Switch
          checked={params.circularX ?? false}
          onChange={(checked) => updateParam('circularX', checked)}
          disabled={disabled}
        />
      </div>

      {/* CircularY */}
      <div className="flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            Y轴循环RoPE
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            仅在高度方向启用循环包裹
          </p>
        </div>
        <Switch
          checked={params.circularY ?? false}
          onChange={(checked) => updateParam('circularY', checked)}
          disabled={disabled}
        />
      </div>
    </div>
  );
};
