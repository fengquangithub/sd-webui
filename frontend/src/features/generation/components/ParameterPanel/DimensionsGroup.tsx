import React, { useState } from 'react';

import { ImageSizeInput } from '../ImageSizeInput';

import type { GenerationParams } from './index';

export interface DimensionsGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
}

/**
 * 尺寸设置组 - 图像宽度和高度
 */
export const DimensionsGroup: React.FC<DimensionsGroupProps> = ({
  params,
  onChange,
  disabled = false,
}) => {
  const [collapsed, setCollapsed] = useState(true);

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">图像尺寸</span>
        <span
          className={`transform transition-transform ${collapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {!collapsed && (
        <div className="p-4">
          <ImageSizeInput
            width={params.width}
            height={params.height}
            onChange={(width, height) => {
              onChange({ ...params, width, height });
            }}
            disabled={disabled}
          />
        </div>
      )}
    </div>
  );
};
