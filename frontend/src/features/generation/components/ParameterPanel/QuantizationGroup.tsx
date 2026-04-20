import React, { useState } from 'react';

import type { GenerationParams } from './index';

export interface QuantizationGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
}

const WEIGHT_TYPE_OPTIONS = [
  { value: '', label: '默认 (使用模型原始类型)' },
  { value: 'f32', label: 'F32 (32-bit float)' },
  { value: 'f16', label: 'F16 (16-bit float)' },
  { value: 'q4_0', label: 'Q4_0 (4-bit quantized)' },
  { value: 'q4_1', label: 'Q4_1 (4-bit quantized)' },
  { value: 'q5_0', label: 'Q5_0 (5-bit quantized)' },
  { value: 'q5_1', label: 'Q5_1 (5-bit quantized)' },
  { value: 'q8_0', label: 'Q8_0 (8-bit quantized)' },
  { value: 'q2_K', label: 'Q2_K (2-bit K-quants)' },
  { value: 'q3_K', label: 'Q3_K (3-bit K-quants)' },
  { value: 'q4_K', label: 'Q4_K (4-bit K-quants)' },
];

/**
 * 量化参数组 - 权重类型和 Tensor 类型规则
 * 与 LoRA 配置保持一致的折叠卡片样式
 */
export const QuantizationGroup: React.FC<QuantizationGroupProps> = ({
  params,
  onChange,
  disabled = false,
}) => {
  const [collapsed, setCollapsed] = useState(true);

  const updateParam = <K extends keyof GenerationParams>(key: K, value: GenerationParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">量化参数</span>
        <span
          className={`transform transition-transform ${collapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {!collapsed && (
        <div className="p-4 space-y-4">
          {/* 权重类型 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              权重类型
            </label>
            <select
              value={params.weightType || ''}
              onChange={(e) => updateParam('weightType', e.target.value || undefined)}
              disabled={disabled}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {WEIGHT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              全局权重类型。如果未指定，默认使用权重文件的原始类型
            </p>
          </div>

          {/* Tensor 类型规则 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Tensor 类型规则
            </label>
            <input
              type="text"
              value={params.tensorTypeRules || ''}
              onChange={(e) => updateParam('tensorTypeRules', e.target.value || undefined)}
              disabled={disabled}
              placeholder="如：^vae\\.=f16,model\\.=q8_0"
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              按 Tensor 模式设置权重类型。例如：^vae\.=f16,model\.=q8_0 表示 VAE 使用 F16，模型使用 Q8_0
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
