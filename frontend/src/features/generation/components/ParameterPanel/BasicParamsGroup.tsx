import React, { useState } from 'react';

import { useSettingsStore } from '../../../../shared/stores/settingsStore';
import { CfgScaleSlider } from '../CfgScaleSlider';
import { SamplerSelect } from '../SamplerSelect';
import { SeedControl } from '../SeedControl';
import { StepsSlider } from '../StepsSlider';

import type { GenerationParams } from './index';

export interface BasicParamsGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
}

/**
 * 基础参数组 - 采样器、调度器、步数、CFG Scale、种子、RNG
 */
export const BasicParamsGroup: React.FC<BasicParamsGroupProps> = ({
  params,
  onChange,
  disabled = false,
}) => {
  const [collapsed, setCollapsed] = useState(true);
  const updateParam = <K extends keyof GenerationParams>(key: K, value: GenerationParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  // 从全局设置Store中获取默认调度器
  const { getSetting, loaded } = useSettingsStore();
  // 直接读取store值，不使用effect和state
  const defaultScheduler = loaded ? (getSetting('generation.defaultScheduler') || '') : '';
  // 使用系统设置中的默认调度器值
  const schedulerValue = params.scheduler !== undefined ? params.scheduler : defaultScheduler;

  // RNG 相关选项的折叠状态，默认折叠
  const [rngCollapsed, setRngCollapsed] = useState(true);

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">基础参数</span>
        <span
          className={`transform transition-transform ${collapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {!collapsed && (
        <div className="space-y-4 px-4 pb-4 pt-3">
      <SamplerSelect
        value={params.sampler}
        onChange={(value) => updateParam('sampler', value)}
        disabled={disabled}
      />

      {/* 调度器 */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          调度器 (Scheduler)
        </label>
        <select
          value={schedulerValue}
          onChange={(e) => updateParam('scheduler', (e.target.value as any) || undefined)}
          disabled={disabled}
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="">默认 (discrete)</option>
          <option value="discrete">Discrete</option>
          <option value="karras">Karras</option>
          <option value="exponential">Exponential</option>
          <option value="ays">AYS</option>
          <option value="gits">GITS</option>
          <option value="smoothstep">Smoothstep</option>
          <option value="sgm_uniform">SGM Uniform</option>
          <option value="simple">Simple</option>
          <option value="kl_optimal">KL Optimal</option>
          <option value="lcm">LCM</option>
          <option value="bong_tangent">Bong Tangent</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          去噪器 sigma 调度算法，影响生成质量和速度
        </p>
      </div>

      <StepsSlider
        value={params.steps}
        onChange={(value) => updateParam('steps', value)}
        disabled={disabled}
      />

      <CfgScaleSlider
        value={params.cfgScale}
        onChange={(value) => updateParam('cfgScale', value)}
        disabled={disabled}
      />

      <SeedControl
        value={params.seed}
        onChange={(value) => updateParam('seed', value)}
        disabled={disabled}
      />

      {/* 箭头分隔符 - 控制 RNG 选项展开/收起 */}
      <div className="flex items-center justify-center py-2">
        <button
          type="button"
          onClick={() => setRngCollapsed(!rngCollapsed)}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <span
            className={`transform transition-transform duration-200 ${rngCollapsed ? 'rotate-0' : 'rotate-180'}`}
          >
            ▼
          </span>
          <span>{rngCollapsed ? '高级随机选项' : '收起选项'}</span>
        </button>
      </div>

      {/* RNG 相关选项 - 折叠区域 */}
      {!rngCollapsed && (
        <>
          {/* RNG (随机数生成器) */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          RNG (随机数生成器)
        </label>
        <select
          value={params.rng ?? ''}
          onChange={(e) => updateParam('rng', (e.target.value as 'std_default' | 'cuda' | 'cpu') || undefined)}
          disabled={disabled}
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="">默认</option>
          <option value="cuda">cuda (SD WebUI)</option>
          <option value="cpu">cpu (ComfyUI)</option>
          <option value="std_default">std_default</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          控制生成过程的随机数生成方式，cuda 为 SD WebUI 默认，cpu 为 ComfyUI 默认
        </p>
      </div>

      {/* 采样器 RNG */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          采样器 RNG
        </label>
        <select
          value={params.samplerRng ?? ''}
          onChange={(e) => updateParam('samplerRng', (e.target.value as 'std_default' | 'cuda' | 'cpu') || undefined)}
          disabled={disabled}
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="">跟随主RNG</option>
          <option value="cuda">cuda</option>
          <option value="cpu">cpu</option>
          <option value="std_default">std_default</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          采样器专用的随机数生成器，不设置则跟随主 RNG
        </p>
      </div>
        </>
      )}
        </div>
      )}
    </div>
  );
};
