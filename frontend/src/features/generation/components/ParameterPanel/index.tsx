import React, { useState } from 'react';

import { useSettingsStore } from '@/shared/stores/settingsStore';

import { AdvancedSamplingGroup } from './AdvancedSamplingGroup';
import { CircularPaddingGroup } from './CircularPaddingGroup';
import { OtherAdvancedGroup } from './OtherAdvancedGroup';
import { Button } from '../../../../shared/components/ui/Button';
import { SLGPanel, type SLGConfig } from '../SLGPanel';

import type { LoraConfig } from 'shared/src/types/lora';

export interface GenerationParams {
  /** 采样步数 */
  steps: number;
  /** CFG Scale */
  cfgScale: number;
  /** 种子 */
  seed: number;
  /** 图像宽度 */
  width: number;
  /** 图像高度 */
  height: number;
  /** 采样器 */
  sampler: string;
  /** 批次数量 */
  batchCount: number;
  /** 每批大小 */
  batchSize: number;
  /** LoRA 模型目录 */
  loraModelDir?: string;
  /** LoRA 配置数组 */
  loraConfig?: LoraConfig[];
  /** ControlNet 配置 */
  controlNet?: {
    modelPath: string;
    imagePath: string;
    strength: number;
    canny?: boolean;
  };

  // === 高级采样参数 ===
  /** DDIM eta (0.0-1.0) */
  eta?: number;
  /** Flow Shift */
  flowShift?: number;
  /** Timestep Shift */
  timestepShift?: number;
  /** Sigmas (逗号分隔) */
  sigmas?: string;
  /** CLIP Skip (-1 到 12) */
  clipSkip?: number;
  /** 调度器类型 */
  scheduler?: 'discrete' | 'karras' | 'exponential' | 'ays' | 'gits' |
              'smoothstep' | 'sgm_uniform' | 'simple' | 'kl_optimal' | 'lcm' | 'bong_tangent';

  // === High Noise 双阶段采样配置 ===
  highNoiseConfig?: {
    enabled: boolean;
    highNoiseSteps: number;
    lowNoiseSteps: number;
    highNoiseSeed?: number;
    highNoiseCfgScale?: number;
    highNoiseImgCfgScale?: number;
    highNoiseGuidance?: number;
    highNoiseSlgScale?: number;
    highNoiseSkipLayerStart?: number;
    highNoiseSkipLayerEnd?: number;
    highNoiseEta?: number;
    highNoiseSamplingMethod?: string;
    highNoiseSkipLayers?: string;
  };

  // === SLG 配置 ===
  slg?: {
    scale: number;
    skipLayerStart: number;
    skipLayerEnd: number;
    skipLayers: string;
  };

  // === VAE Tiling 精细控制配置 ===
  vaeTileSize?: string;
  vaeRelativeTileSize?: boolean;
  vaeTileOverlap?: number;

  // === 循环填充配置 ===
  circular?: boolean;
  circularX?: boolean;
  circularY?: boolean;

  // === 输出序列控制 ===
  outputBeginIdx?: number;

  // === Tensor 类型 ===
  tensorTypeRules?: string;
  weightType?: string;

  // === RNG 配置 ===
  rng?: 'std_default' | 'cuda' | 'cpu';
  samplerRng?: 'std_default' | 'cuda' | 'cpu';

  // === Prediction Type Override ===
  predictionType?: 'eps' | 'v' | 'edm_v' | 'sd3_flow' | 'flux_flow' | 'flux2_flow';

  // === 预览增强选项 ===
  taesdPreviewOnly?: boolean;
  previewNoisy?: boolean;

  // === Flash Attention 变体 ===
  diffusionFa?: boolean;
  diffusionConvDirect?: boolean;
  vaeConvDirect?: boolean;

  // === Chroma/Qwen 模型专用参数 ===
  chromaT5MaskPad?: number;
  chromaDisableDitMask?: boolean;
  chromaEnableT5Mask?: boolean;
  qwenImageZeroCondT?: boolean;

  // === LoRA 应用模式 ===
  loraApplyMode?: 'auto' | 'immediately' | 'at_runtime';

  // === SDXL VAE 选项 ===
  forceSdxlVaeConvScale?: boolean;

  // === 缓存优化配置 ===
  cacheMode?: 'none' | 'prompt' | 'all';
  cacheOption?: 'reuse' | 'update';
  scmMask?: number;
  scmPolicy?: string;

  // === 性能优化配置 ===
  /** CPU Offload - 卸载到CPU */
  offloadToCpu?: boolean;
  /** MMAP - 内存映射 */
  mmap?: boolean;
  /** Flash Attention */
  fa?: boolean;
  /** CLIP On CPU */
  clipOnCpu?: boolean;
  /** VAE On CPU */
  vaeOnCpu?: boolean;
  /** ControlNet On CPU */
  controlNetCpu?: boolean;
  /** VAE Tiling - 是否启用 */
  vaeTiling?: boolean;
}

export interface ParameterPanelProps {
  /** 参数值 */
  params: GenerationParams;
  /** 参数变化回调 */
  onChange: (params: GenerationParams) => void;
  /** 是否禁用 */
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
 * 参数面板 - 整合所有生成参数控制
 */
export const ParameterPanel: React.FC<ParameterPanelProps> = ({
  params,
  onChange,
  disabled = false,
  showHighNoise = false,
  currentModel,
}) => {
  // ✅ 从全局 Store 获取默认参数（仅用于初始化）
  const globalSettings = useSettingsStore.getState().settings;

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
    advanced: true, // 默认折叠
  });

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  return (
    <div className="space-y-4">
      {/* 高级参数组 */}
      <div className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between bg-gray-50 px-4 py-3 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => toggleGroup('advanced')}
            className="dark:hover:bg-gray-750 -mx-4 flex flex-1 items-center justify-between px-4 py-2 transition-colors hover:bg-gray-100"
          >
            <span className="font-medium text-gray-900 dark:text-gray-100">高级选项</span>
            <span
              className={`transform transition-transform ${collapsedGroups.advanced ? '' : 'rotate-180'}`}
            >
              ▼
            </span>
          </button>

        </div>

        {!collapsedGroups.advanced && (
          <div className="space-y-4 p-4">
            {/* 高级采样参数折叠组 */}
            <AdvancedSamplingGroup
              params={params}
              onChange={onChange}
              disabled={disabled}
              showHighNoise={showHighNoise}
              currentModel={currentModel}
            />

            {/* SLG 配置面板 */}
            <SLGPanel
              config={params.slg || { scale: 0, skipLayerStart: 0.01, skipLayerEnd: 0.2, skipLayers: '7,8,9' }}
              onChange={(slgConfig: SLGConfig) => onChange({ ...params, slg: slgConfig })}
              disabled={disabled}
            />

            {/* 其他边缘功能（包含性能优化 + VAE Tiling） */}
            <OtherAdvancedGroup
              params={params}
              onChange={onChange}
              disabled={disabled}
            />

            {/* 循环填充配置 */}
            <CircularPaddingGroup
              params={params}
              onChange={onChange}
              disabled={disabled}
            />

            {
              <>
              </>
            }

            <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  onChange({
                    steps: 20,
                    cfgScale: 7.0,
                    seed: -1,
                    width: 512,
                    height: 512,
                    sampler: 'dpm++_2m',
                    batchCount: 1,
                    batchSize: 1,
                    loraConfig: [],
                  });
                }}
                disabled={disabled}
              >
                重置为默认值
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ParameterPanel;
