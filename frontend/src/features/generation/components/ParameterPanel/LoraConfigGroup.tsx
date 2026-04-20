import React, { useState, useEffect } from 'react';

import { LoraPresetSelector } from '@/features/lora/components/LoraPresetSelector';
import { LoraSelector } from '@/features/lora/components/LoraSelector';
import { loraService } from '@/services/loraService';
import { presetApi } from '@/services/presetService';
import { useSettingsStore } from '@/shared/stores/settingsStore';

import { Button } from '../../../../shared/components/ui/Button';

import type { GenerationParams } from './index';
import type { LoraModel, LoraPreset, Preset } from 'shared/src/types/lora';

export interface LoraConfigGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  onPromptChange?: (prompt: string) => void;
  onNegativePromptChange?: (negativePrompt: string) => void;
  onClearPreset?: () => void;
  disabled?: boolean;
}

/**
 * LoRA 配置组 - LoRA 选择器、预设管理
 */
export const LoraConfigGroup: React.FC<LoraConfigGroupProps> = ({
  params,
  onChange,
  onPromptChange,
  onNegativePromptChange,
  onClearPreset,
  disabled = false,
}) => {
  const [availableLoras, setAvailableLoras] = useState<LoraModel[]>([]);
  const [loraPresets, setLoraPresets] = useState<LoraPreset[]>([]);
  const [themePresets, setThemePresets] = useState<Preset[]>([]);
  const [collapsedLora, setCollapsedLora] = useState(true);
  const [collapsedPreset, setCollapsedPreset] = useState(true);

  // 获取全局默认设置
  const { getSetting } = useSettingsStore();

  // 加载 LoRA 模型列表和预设
  useEffect(() => {
    const loadLoraData = async () => {
      try {
        console.info('[LoraConfigGroup] 开始加载 LoRA 数据...');

        // 先尝试获取已有的 LoRA 模型
        let models = await loraService.getLoraModels();
        console.info('[LoraConfigGroup] getLoraModels 返回:', models);

        // 如果没有模型,尝试从设置中读取 LoRA 目录并扫描
        if (models.length === 0) {
          console.info('[LoraConfigGroup] 数据库中没有 LoRA 模型,尝试自动扫描');
          try {
            const settingsResponse = await fetch('/api/v1/settings');
            const settingsData = await settingsResponse.json();
            console.info('[LoraConfigGroup] 系统设置:', settingsData);
            const settings = settingsData.data || {};
            const loraDir = settings['paths.loraDir'];

            if (loraDir) {
              console.info('[LoraConfigGroup] 未找到 LoRA 模型,尝试扫描目录:', loraDir);
              const scanResult = await loraService.scanLoraModels(loraDir);
              console.info('[LoraConfigGroup] 扫描结果:', scanResult);

              // 重新获取模型列表
              models = await loraService.getLoraModels();
              console.info('[LoraConfigGroup] 扫描后重新获取模型列表:', models);
            } else {
              console.warn('[LoraConfigGroup] 系统设置中未找到 paths.loraDir 配置');
            }
          } catch (scanError) {
            console.error('[LoraConfigGroup] 自动扫描 LoRA 目录失败:', scanError);
          }
        }

        console.info('[LoraConfigGroup] 设置 availableLoras:', models);
        setAvailableLoras(models);
      } catch (error) {
        console.error('[LoraConfigGroup] 加载 LoRA 模型失败:', error);
      }
    };

    loadLoraData();
  }, []);

  // 加载 LoRA 预设列表
  useEffect(() => {
    loraService.getLoraPresets().then(setLoraPresets).catch(console.error);
  }, []);

  // 加载主题风格预设（从预设管理接口）
  useEffect(() => {
    presetApi
      .getPresets()
      .then((presets) => {
        console.log('[LoraConfigGroup] 加载的预设数据:', presets);
        setThemePresets(presets);
      })
      .catch(console.error);
  }, []);

  return (
    <div className="space-y-4">
      {/* LoRA 配置卡片 - 默认折叠 */}
      <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
        <button
          type="button"
          onClick={() => setCollapsedLora(!collapsedLora)}
          className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
        >
          <span className="font-medium text-gray-900 dark:text-gray-100">LoRA 配置</span>
          <span
            className={`transform transition-transform ${collapsedLora ? '' : 'rotate-180'}`}
          >
            ▼
          </span>
        </button>

        {!collapsedLora && (
          <div className="p-4">
            {/* LoRA 选择器 */}
            <LoraSelector
              key={`lora-${availableLoras.length}`}
              value={params.loraConfig || []}
              onChange={(loraConfig) => {
                const newParams = { ...params, loraConfig };
                onChange(newParams);
              }}
              availableLoras={availableLoras}
              maxCount={5}
            />

            {/* LoRA 应用模式 */}
            <div className="mt-4 space-y-2 border-t border-gray-200 pt-4 dark:border-gray-700">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                LoRA 应用模式
              </label>
              <select
                value={params.loraApplyMode ?? 'auto'}
                onChange={(e) => {
                  onChange({
                    ...params,
                    loraApplyMode: e.target.value as 'auto' | 'immediately' | 'at_runtime',
                  });
                }}
                disabled={disabled}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
                <option value="auto">auto (自动)</option>
                <option value="immediately">immediately (立即)</option>
                <option value="at_runtime">at_runtime (运行时)</option>
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                控制 LoRA 权重何时生效。auto: 根据架构自动选择；immediately: 立即应用；at_runtime: 运行时应用
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 快速应用预设卡片 - 默认折叠 */}
      <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
        <button
          type="button"
          onClick={() => setCollapsedPreset(!collapsedPreset)}
          className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
        >
          <span className="font-medium text-gray-900 dark:text-gray-100">主题风格</span>
          <span
            className={`transform transition-transform ${collapsedPreset ? '' : 'rotate-180'}`}
          >
            ▼
          </span>
        </button>

        {!collapsedPreset && (
          <div className="space-y-2 p-3">
            {/* 主题风格预设卡片选择器 */}
            <LoraPresetSelector
              presets={themePresets}
              onSelect={(preset) => {
                console.log('[LoraConfigGroup] 接收到预设应用:', preset);
                // 应用预设的完整配置
                const fullPreset = preset as Preset;
                const updatedParams: any = { ...params };

                // 应用 LoRA 配置
                if (fullPreset.loraConfig) {
                  updatedParams.loraConfig = fullPreset.loraConfig;
                  console.log('[LoraConfigGroup] 应用 LoRA 配置:', fullPreset.loraConfig);
                }

                // 应用提示词
                if (fullPreset.prompt) {
                  updatedParams.prompt = fullPreset.prompt;
                  if (onPromptChange) {
                    onPromptChange(fullPreset.prompt);
                  }
                  console.log('[LoraConfigGroup] 应用提示词:', fullPreset.prompt);
                }

                // 应用反向提示词
                if (fullPreset.negativePrompt) {
                  updatedParams.negativePrompt = fullPreset.negativePrompt;
                  if (onNegativePromptChange) {
                    onNegativePromptChange(fullPreset.negativePrompt);
                  }
                  console.log('[LoraConfigGroup] 应用反向提示词:', fullPreset.negativePrompt);
                }

                // 应用参数（采样器、步数、CFG Scale、种子、尺寸）
                if (fullPreset.parameters) {
                  console.log('[LoraConfigGroup] 应用参数:', fullPreset.parameters);
                  if (fullPreset.parameters.sampler) {
                    updatedParams.sampler = fullPreset.parameters.sampler;
                  }
                  if (fullPreset.parameters.steps) {
                    updatedParams.steps = fullPreset.parameters.steps;
                  }
                  if (fullPreset.parameters.cfgScale) {
                    updatedParams.cfgScale = fullPreset.parameters.cfgScale;
                  }
                  if (fullPreset.parameters.seed !== undefined) {
                    updatedParams.seed = fullPreset.parameters.seed;
                  }
                  if (fullPreset.parameters.width) {
                    updatedParams.width = fullPreset.parameters.width;
                  }
                  if (fullPreset.parameters.height) {
                    updatedParams.height = fullPreset.parameters.height;
                  }
                }

                console.log('[LoraConfigGroup] 最终更新的参数:', updatedParams);
                onChange(updatedParams);
              }}
              onClear={() => {
                // 清空提示词
                if (onPromptChange) {
                  onPromptChange('');
                }
                if (onNegativePromptChange) {
                  onNegativePromptChange('');
                }

                // 恢复全局默认参数
                const defaultParams: GenerationParams = {
                  steps: Number(getSetting('generation.defaultSteps')) || 20,
                  cfgScale: Number(getSetting('generation.defaultCfgScale')) || 7,
                  seed: -1,
                  width: Number(getSetting('generation.defaultWidth')) || 512,
                  height: Number(getSetting('generation.defaultHeight')) || 512,
                  sampler: getSetting('generation.defaultSampler') as string || 'dpm++_2m',
                  batchCount: 1,
                  batchSize: 1,
                };
                onChange(defaultParams);

                // 通知父组件清理
                if (onClearPreset) {
                  onClearPreset();
                }
              }}
            />
            {/* 保存当前配置为预设按钮 */}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={async () => {
                // eslint-disable-next-line no-alert
                const presetName = window.prompt('请输入预设名称:');
                if (!presetName) {
                  return;
                }

                try {
                  // 构建预设数据
                  const presetData = {
                    name: presetName,
                    description: '从当前配置保存',
                    category: 'custom',
                    loraConfig: params.loraConfig && params.loraConfig.length > 0 ? params.loraConfig : undefined,
                    prompt: '', // 需要从父组件获取
                    negativePrompt: '', // 需要从父组件获取
                    parameters: {
                      sampler: params.sampler,
                      steps: params.steps,
                      cfgScale: params.cfgScale,
                      seed: params.seed,
                      width: params.width,
                      height: params.height,
                    },
                  };

                  await presetApi.createPreset(presetData);
                  // eslint-disable-next-line no-alert
                  alert('预设保存成功!');
                } catch (error: any) {
                  console.error('保存预设失败:', error);
                  // eslint-disable-next-line no-alert
                  alert(error.response?.data?.error || '保存预设失败');
                }
              }}
              disabled={disabled}
            >
              💾 保存当前配置为预设
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
