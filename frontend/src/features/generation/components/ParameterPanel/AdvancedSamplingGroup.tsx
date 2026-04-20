import React, { useState } from 'react';

import { Slider } from '../../../../shared/components/ui/Slider';
import { Switch } from '../../../../shared/components/ui/Switch';

import type { GenerationParams } from './index';

export interface AdvancedSamplingGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
  /** 是否显示 High Noise 双阶段采样选项（仅视频生成和Wan2.2模型支持） */
  showHighNoise?: boolean;
  /** 当前选中的模型信息 */
  currentModel?: {
    name: string;
    architectureType?: string;
  };
}

/**
 * 高级采样参数组 - Eta、Flow Shift、Timestep Shift、Sigmas、Clip Skip、Scheduler、High Noise
 */
export const AdvancedSamplingGroup: React.FC<AdvancedSamplingGroupProps> = ({
  params,
  onChange,
  disabled = false,
  showHighNoise = false,
  currentModel,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const updateParam = <K extends keyof GenerationParams>(key: K, value: GenerationParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const handleExpandToggle = () => {
    setIsExpanded(!isExpanded);
  };

  // 判断是否应该禁用 Flow Shift
  const isFlowShiftDisabled = React.useMemo(() => {
    if (!currentModel?.architectureType) {
      return false;
    }
    // Flow Shift 仅适用于 Flow Matching 架构（SD3、Flux、WAN等）
    const flowArchitectures = ['sd3', 'flux', 'dit'];
    return !flowArchitectures.includes(currentModel.architectureType);
  }, [currentModel]);

  // 判断是否应该禁用 Timestep Shift
  const isTimestepShiftDisabled = React.useMemo(() => {
    if (!currentModel?.name) {
      return false;
    }
    // Timestep Shift 仅适用于 NitroFusion 系列模型
    const modelName = currentModel.name.toLowerCase();
    return !modelName.includes('nitro');
  }, [currentModel]);

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900/50">
      {/* 标题和折叠按钮 */}
      <div
        className="flex cursor-pointer items-center justify-between"
        onClick={handleExpandToggle}
      >
        <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
          高级采样参数
        </h4>
        <svg
          className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* 参数区域 - 仅在展开时显示 */}
      {isExpanded && (
        <>

      {/* Eta */}
      <div className="mb-3 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            DDIM Eta
          </label>
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {params.eta ?? 0}
          </span>
        </div>
        <Slider
          value={params.eta ?? 0}
          onChange={(value) => updateParam('eta', value)}
          min={0}
          max={1}
          step={0.05}
        />
        <p className="text-xs text-gray-500 dark:text-gray-400">
          DDIM 采样器的 eta 参数,影响生成随机性(默认 0)
        </p>
      </div>

      {/* Flow Shift */}
      <div className="mb-3 space-y-2">
        <label className={`text-xs font-medium ${isFlowShiftDisabled ? 'text-gray-400 dark:text-gray-600' : 'text-gray-700 dark:text-gray-300'}`}>
          Flow Shift
        </label>
        <input
          type="number"
          value={params.flowShift ?? ''}
          onChange={(e) => updateParam('flowShift', e.target.value ? Number(e.target.value) : undefined)}
          placeholder="例如: 7.0"
          disabled={isFlowShiftDisabled || disabled}
          className={`w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${
            isFlowShiftDisabled
              ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-600'
              : 'border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100'
          }`}
        />
        <p className={`text-xs ${isFlowShiftDisabled ? 'text-orange-500 dark:text-orange-400' : 'text-gray-500 dark:text-gray-400'}`}>
          {isFlowShiftDisabled
            ? '当前模型不支持此参数（仅 SD3/Flux/WAN 等 Flow Matching 架构支持）'
            : 'Flow 模型的时间步偏移参数'}
        </p>
      </div>

      {/* Timestep Shift */}
      <div className="mb-3 space-y-2">
        <label className={`text-xs font-medium ${isTimestepShiftDisabled ? 'text-gray-400 dark:text-gray-600' : 'text-gray-700 dark:text-gray-300'}`}>
          Timestep Shift
        </label>
        <input
          type="number"
          value={params.timestepShift ?? ''}
          onChange={(e) => updateParam('timestepShift', e.target.value ? Number(e.target.value) : undefined)}
          placeholder="例如: 1"
          disabled={isTimestepShiftDisabled || disabled}
          className={`w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${
            isTimestepShiftDisabled
              ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-600'
              : 'border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100'
          }`}
        />
        <p className={`text-xs ${isTimestepShiftDisabled ? 'text-orange-500 dark:text-orange-400' : 'text-gray-500 dark:text-gray-400'}`}>
          {isTimestepShiftDisabled
            ? '当前模型不支持此参数（仅 NitroFusion 系列模型支持）'
            : 'NitroFusion 模型的时间步偏移'}
        </p>
      </div>

      {/* Sigmas */}
      <div className="mb-3 space-y-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          Custom Sigmas
        </label>
        <input
          type="text"
          value={params.sigmas ?? ''}
          onChange={(e) => updateParam('sigmas', e.target.value || undefined)}
          placeholder="例如: 14.61,7.8,3.5,0.0"
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
        />
        <p className="text-xs text-gray-500 dark:text-gray-400">
          自定义 sigma 值序列,逗号分隔
        </p>
      </div>

      {/* Clip Skip */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          CLIP Skip
        </label>
        <select
          value={params.clipSkip ?? -1}
          onChange={(e) => updateParam('clipSkip', Number(e.target.value))}
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
        >
          <option value={-1}>不跳过 (-1)</option>
          {[...Array(12)].map((_, i) => (
            <option key={i + 1} value={i + 1}>
              跳过 {i + 1} 层
            </option>
          ))}
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          CLIP 模型跳过的层数,可改善某些模型的生成质量
        </p>
      </div>

      {/* High Noise 双阶段采样 - 仅视频生成和Wan2.2模型支持 */}
      {showHighNoise && (
        <div className="mb-3 space-y-3 rounded border border-gray-300 p-3 dark:border-gray-600">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
              High Noise 双阶段采样
            </label>
            <Switch
              checked={params.highNoiseConfig?.enabled ?? false}
              onChange={(checked) => {
                const newConfig = params.highNoiseConfig || {
                  enabled: false,
                  highNoiseSteps: 10,
                  lowNoiseSteps: 10,
                };
                updateParam('highNoiseConfig', { ...newConfig, enabled: checked });
              }}
            />
          </div>

          {params.highNoiseConfig?.enabled && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-gray-600 dark:text-gray-400">High Noise Steps</label>
                  <input
                    type="number"
                    value={params.highNoiseConfig.highNoiseSteps}
                    onChange={(e) => updateParam('highNoiseConfig', {
                      ...params.highNoiseConfig!,
                      highNoiseSteps: Number(e.target.value),
                    })}
                    className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-600 dark:text-gray-400">Low Noise Steps</label>
                  <input
                    type="number"
                    value={params.highNoiseConfig.lowNoiseSteps}
                    onChange={(e) => updateParam('highNoiseConfig', {
                      ...params.highNoiseConfig!,
                      lowNoiseSteps: Number(e.target.value),
                    })}
                    className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-800"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-600 dark:text-gray-400">High Noise CFG Scale</label>
                <input
                  type="number"
                  step="0.1"
                  value={params.highNoiseConfig.highNoiseCfgScale ?? ''}
                  onChange={(e) => updateParam('highNoiseConfig', {
                    ...params.highNoiseConfig!,
                    highNoiseCfgScale: e.target.value ? Number(e.target.value) : undefined,
                  })}
                  placeholder="默认同 cfgScale"
                  className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-800"
                />
              </div>

              <div>
                <label className="text-xs text-gray-600 dark:text-gray-400">High Noise Guidance</label>
                <input
                  type="number"
                  step="0.1"
                  value={params.highNoiseConfig.highNoiseGuidance ?? ''}
                  onChange={(e) => updateParam('highNoiseConfig', {
                    ...params.highNoiseConfig!,
                    highNoiseGuidance: e.target.value ? Number(e.target.value) : undefined,
                  })}
                  placeholder="默认 3.5"
                  className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-800"
                />
              </div>
            </>
          )}

          <p className="text-xs text-gray-500 dark:text-gray-400">
            双阶段采样:先高噪声后低噪声,适合复杂场景
          </p>
        </div>
      )}
        </>
      )}
    </div>
  );
};
