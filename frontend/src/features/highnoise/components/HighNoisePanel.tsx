import React, { useState } from 'react';

import { Slider } from '../../../shared/components/ui/Slider';
import { Switch } from '../../../shared/components/ui/Switch';

export interface HighNoiseConfig {
  enabled: boolean;
  highNoiseSteps: number;
  lowNoiseSteps: number;
  highNoiseSeed?: number;
}

export interface HighNoisePanelProps {
  config: HighNoiseConfig;
  onChange: (config: HighNoiseConfig) => void;
  disabled?: boolean;
  /** 当前模型是否支持 High Noise 功能 */
  isSupported?: boolean;
}

/**
 * High Noise 双阶段采样配置面板
 * 适用于 Wan2.2 模型，提升高噪区域的生成质量
 */
export const HighNoisePanel: React.FC<HighNoisePanelProps> = ({
  config,
  onChange,
  disabled = false,
  isSupported = false,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(true);

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  const updateField = <K extends keyof HighNoiseConfig>(field: K, value: HighNoiseConfig[K]) => {
    onChange({ ...config, [field]: value });
  };

  const handleToggle = (checked: boolean) => {
    updateField('enabled', checked);
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
      {/* 标题栏 - 可点击折叠 */}
      <button
        type="button"
        onClick={toggleCollapse}
        className="flex w-full items-center justify-between px-4 py-3 transition-colors hover:bg-gray-100 dark:hover:bg-gray-750"
      >
        <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
          双阶段采样
        </h4>
        <span
          className={`transform transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {/* 内容区域 */}
      {!isCollapsed && (
        <div className="rounded-b-lg border-t border-gray-200 bg-white px-4 pb-4 pt-3 dark:border-gray-700 dark:bg-gray-800">
          {/* Switch 开关 */}
          <div className="flex items-center justify-between">
            <div>
              <h5 className="text-sm font-medium text-gray-900 dark:text-gray-100">
                启用双阶段采样
              </h5>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                适用于 Wan2.2 模型，优化高噪区域细节
              </p>
            </div>
            <Switch
              checked={config.enabled}
              onChange={handleToggle}
              disabled={disabled}
            />
          </div>

          {/* 不支持时的警告提示（仅在开启且不支持时显示）*/}
          {config.enabled && !isSupported && (
            <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-900/20">
              <div className="flex items-start gap-2">
                <span className="text-orange-600 dark:text-orange-400">⚠️</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
                    High Noise 双阶段采样仅支持 Wan2.2 模型
                  </p>
                  <p className="mt-1 text-xs text-orange-700 dark:text-orange-400">
                    当前模型不是 Wan2.2 系列，High Noise 功能已禁用。
                    请切换到 Wan2.2 模型以使用此功能。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 配置参数 - 仅当支持且开启时显示 */}
          {config.enabled && isSupported && (
            <div className="mt-4 space-y-4">
              {/* High Noise Steps */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    高噪阶段步数
                  </label>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {config.highNoiseSteps}
                  </span>
                </div>
                <Slider
                  value={config.highNoiseSteps}
                  onChange={(value) => updateField('highNoiseSteps', value)}
                  min={0}
                  max={50}
                  step={1}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  第一阶段（高噪）的采样步数，建议 10-20
                </p>
              </div>

              {/* Low Noise Steps */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    低噪阶段步数
                  </label>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {config.lowNoiseSteps}
                  </span>
                </div>
                <Slider
                  value={config.lowNoiseSteps}
                  onChange={(value) => updateField('lowNoiseSteps', value)}
                  min={0}
                  max={50}
                  step={1}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  第二阶段（低噪）的采样步数，建议 10-20
                </p>
              </div>

              {/* High Noise Seed */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  高噪阶段种子（可选）
                </label>
                <input
                  type="number"
                  value={config.highNoiseSeed ?? ''}
                  onChange={(e) =>
                    updateField('highNoiseSeed', e.target.value ? Number(e.target.value) : undefined)
                  }
                  placeholder="留空则使用主种子"
                  disabled={disabled}
                  className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  为高噪阶段指定独立种子，留空则使用主种子
                </p>
              </div>

              {/* 使用说明 */}
              <div className="mt-4 rounded border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-400">
                <p className="mb-1 font-medium">💡 使用提示:</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>总步数 = 高噪步数 + 低噪步数</li>
                  <li>适用于复杂场景或需要精细控制的生成</li>
                  <li>会增加约 30-50% 的生成时间</li>
                  <li>建议从高噪10 + 低噪10开始尝试</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HighNoisePanel;
