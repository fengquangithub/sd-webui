import React, { useState } from 'react';

import { Slider } from '../../../shared/components/ui/Slider';
import { Switch } from '../../../shared/components/ui/Switch';

export interface SLGConfig {
  scale: number;
  skipLayerStart: number;
  skipLayerEnd: number;
  skipLayers: string;
}

export interface SLGPanelProps {
  config: SLGConfig;
  onChange: (config: SLGConfig) => void;
  disabled?: boolean;
}

/**
 * SLG (Skip Layer Guidance) 配置面板
 * 适用于 DiT 模型（如 SD3.5 Medium），推荐 Scale=2.5
 */
export const SLGPanel: React.FC<SLGPanelProps> = ({
  config,
  onChange,
  disabled = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isEnabled = config.scale > 0;

  const updateField = <K extends keyof SLGConfig>(field: K, value: SLGConfig[K]) => {
    onChange({ ...config, [field]: value });
  };

  const handleToggle = (checked: boolean) => {
    if (checked) {
      onChange({
        scale: 2.5,
        skipLayerStart: 0.01,
        skipLayerEnd: 0.2,
        skipLayers: '7,8,9',
      });
    } else {
      onChange({
        scale: 0,
        skipLayerStart: 0.01,
        skipLayerEnd: 0.2,
        skipLayers: '7,8,9',
      });
    }
  };

  const handleExpandToggle = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/50">
      {/* 标题和折叠按钮 */}
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={handleExpandToggle}
      >
        <div className="flex-1">
          <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Skip Layer Guidance (SLG)
          </h4>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            仅适用于 DiT 模型（如 SD3.5 Medium），推荐 Scale=2.5
          </p>
        </div>
        <div className="ml-4 flex items-center gap-2">
          <svg
            className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* 参数区域 - 仅在展开时显示 */}
      {isExpanded && (
        <div className="mt-4 space-y-4 border-t border-gray-200 pt-4 dark:border-gray-700">
          {/* 开关控制 */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
              启用 SLG
            </span>
            <Switch
              checked={isEnabled}
              onChange={handleToggle}
              disabled={disabled}
              size="sm"
            />
          </div>

          {/* 参数区域 - 仅在启用时显示 */}
          {isEnabled && (
            <>
              {/* SLG Scale */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                Scale
              </label>
              <span className="text-xs text-gray-500 dark:text-gray-400">{config.scale}</span>
            </div>
            <Slider
              value={config.scale}
              onChange={(value) => updateField('scale', value)}
              min={0}
              max={10}
              step={0.5}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              SLG 强度，推荐值 2.5
            </p>
          </div>

          {/* Skip Layer Start */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                Skip Layer Start
              </label>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {config.skipLayerStart}
              </span>
            </div>
            <Slider
              value={config.skipLayerStart}
              onChange={(value) => updateField('skipLayerStart', value)}
              min={0}
              max={1}
              step={0.01}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              开始跳过的归一化时间步（默认 0.01）
            </p>
          </div>

          {/* Skip Layer End */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                Skip Layer End
              </label>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {config.skipLayerEnd}
              </span>
            </div>
            <Slider
              value={config.skipLayerEnd}
              onChange={(value) => updateField('skipLayerEnd', value)}
              min={0}
              max={1}
              step={0.01}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              结束跳过的归一化时间步（默认 0.2）
            </p>
          </div>

          {/* Skip Layers */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
              Skip Layers
            </label>
            <input
              type="text"
              value={config.skipLayers}
              onChange={(e) => updateField('skipLayers', e.target.value)}
              placeholder="例如: 7,8,9"
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              要跳过的层索引，逗号分隔（默认 "7,8,9"）
            </p>
          </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SLGPanel;
