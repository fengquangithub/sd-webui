import React from 'react';

import { Select } from '../../../shared/components/ui/Select';

export interface SamplerSelectProps {
  /** 当前采样器 */
  value: string;
  /** 变化回调 */
  onChange: (value: string) => void;
  /** 是否禁用 */
  disabled?: boolean;
}

/**
 * 采样器类型定义
 */
export const SAMPLERS = [
  { value: 'euler_a', label: 'Euler a', description: '快速，适合大多数场景' },
  { value: 'euler', label: 'Euler', description: '最快速度，质量稍低' },
  { value: 'heun', label: 'Heun', description: '高质量，速度较慢' },
  { value: 'dpm2', label: 'DPM2', description: '平衡速度和质量' },
  { value: 'dpm2_a', label: 'DPM2 a', description: 'DPM2 的改进版本' },
  { value: 'dpm++_2s_a', label: 'DPM++ 2S a', description: '快速高质量' },
  { value: 'dpm++_2m', label: 'DPM++ 2M', description: '推荐，速度快质量好' },
  { value: 'dpm++_2m_sde', label: 'DPM++ 2M SDE', description: '更多细节' },
  { value: 'dpm++_3m_sde', label: 'DPM++ 3M SDE', description: '最高质量，最慢' },
  { value: 'dpm_fast', label: 'DPM Fast', description: '优化速度' },
  { value: 'dpm_adaptive', label: 'DPM Adaptive', description: '自适应步数' },
  { value: 'lcm', label: 'LCM', description: '潜在一致性模型，超快' },
] as const;

/**
 * 采样器选择器
 */
export const SamplerSelect: React.FC<SamplerSelectProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
        采样器 (Sampler)
      </label>
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={SAMPLERS.map((s) => ({ value: s.value, label: s.label }))}
        disabled={disabled}
        className="w-full"
      />

      {/* 采样器说明 */}
      <div className="text-xs text-gray-500 dark:text-gray-400">
        {SAMPLERS.find((s) => s.value === value)?.description || ''}
      </div>

      {/* 推荐标签 */}
      {value === 'dpm++_2m' && (
        <div className="inline-block rounded bg-green-100 px-2 py-1 text-xs text-green-800 dark:bg-green-900 dark:text-green-200">
          ✓ 推荐用于大多数场景
        </div>
      )}

      {value === 'lcm' && (
        <div className="inline-block rounded bg-blue-100 px-2 py-1 text-xs text-blue-800 dark:bg-blue-900 dark:text-blue-200">
          ⚡ LCM 模式需要专用模型
        </div>
      )}
    </div>
  );
};

export default SamplerSelect;
