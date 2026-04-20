import React, { useState } from 'react';

import { Slider } from '../../../../shared/components/ui/Slider';
import { Switch } from '../../../../shared/components/ui/Switch';
import { useSettingsStore } from '../../../../shared/stores/settingsStore';

import type { GenerationParams } from './index';

export interface OtherAdvancedGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
}

/**
 * 性能优化组 - 包含系统设置中的性能优化参数
 */
export const OtherAdvancedGroup: React.FC<OtherAdvancedGroupProps> = ({
  params,
  onChange,
  disabled = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // 从系统设置获取默认值
  const { getSetting, loaded } = useSettingsStore();
  const defaultOffloadToCpu = loaded ? getSetting('performanceOptimization.offloadToCpu') === 'true' : false;
  const defaultMmap = loaded ? getSetting('performanceOptimization.mmap') !== 'false' : true;
  const defaultFa = loaded ? getSetting('performanceOptimization.fa') === 'true' : false;
  const defaultClipOnCpu = loaded ? getSetting('performanceOptimization.clipOnCpu') === 'true' : false;
  const defaultVaeOnCpu = loaded ? getSetting('performanceOptimization.vaeOnCpu') === 'true' : false;
  const defaultControlNetCpu = loaded ? getSetting('performanceOptimization.controlNetCpu') === 'true' : false;
  const defaultDiffusionFa = loaded ? getSetting('performanceOptimization.diffusionFa') === 'true' : false;
  const defaultDiffusionConvDirect = loaded ? getSetting('performanceOptimization.diffusionConvDirect') === 'true' : false;
  const defaultVaeConvDirect = loaded ? getSetting('performanceOptimization.vaeConvDirect') === 'true' : false;
  const defaultForceSdxlVaeConvScale = loaded ? getSetting('performanceOptimization.forceSdxlVaeConvScale') === 'true' : false;
  const defaultVaeTileSize = loaded ? getSetting('performanceOptimization.vaeTileSize') || '' : '';
  const defaultVaeRelativeTileSize = loaded ? getSetting('performanceOptimization.vaeRelativeTileSize') === 'true' : false;
  const defaultVaeTileOverlap = loaded ? Number(getSetting('performanceOptimization.vaeTileOverlap')) || 8 : 8;
  const defaultVaeTiling = loaded ? getSetting('performanceOptimization.vaeTiling') === 'true' : false;

  const updateParam = <K extends keyof GenerationParams>(key: K, value: GenerationParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const handleExpandToggle = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900/50">
      {/* 标题和折叠按钮 */}
      <div
        className="flex cursor-pointer items-center justify-between"
        onClick={handleExpandToggle}
      >
        <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
          性能优化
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
          {/* 预测类型 */}
      <div className="mb-3 space-y-2">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          预测类型
        </label>
        <select
          value={params.predictionType ?? ''}
          onChange={(e) => updateParam('predictionType', (e.target.value as any) || undefined)}
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
        >
          <option value="">默认</option>
          <option value="eps">eps (SD1/SD2)</option>
          <option value="v">v (SDXL)</option>
          <option value="edm_v">edm_v</option>
          <option value="sd3_flow">sd3_flow</option>
          <option value="flux_flow">flux_flow</option>
          <option value="flux2_flow">flux2_flow</option>
        </select>
      </div>

      {/* CPU Offload */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            CPU Offload (卸载到CPU)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            将部分计算卸载到CPU，降低显存占用，但会降低生成速度
          </p>
        </div>
        <Switch
          checked={params.offloadToCpu ?? defaultOffloadToCpu}
          onChange={(checked) => updateParam('offloadToCpu', checked)}
          disabled={disabled}
        />
      </div>

      {/* MMAP */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            MMAP (内存映射)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            使用内存映射加载模型文件，减少内存占用并加快加载速度
          </p>
        </div>
        <Switch
          checked={params.mmap ?? defaultMmap}
          onChange={(checked) => updateParam('mmap', checked)}
          disabled={disabled}
        />
      </div>

      {/* Flash Attention */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            Flash Attention (快速注意力)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            使用Flash Attention加速注意力计算，需要硬件支持
          </p>
        </div>
        <Switch
          checked={params.fa ?? defaultFa}
          onChange={(checked) => updateParam('fa', checked)}
          disabled={disabled}
        />
      </div>

      {/* CLIP On CPU */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            CLIP 保持在 CPU (低显存模式)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            将CLIP文本编码器保持在CPU内存中，降低显存占用
          </p>
        </div>
        <Switch
          checked={params.clipOnCpu ?? defaultClipOnCpu}
          onChange={(checked) => updateParam('clipOnCpu', checked)}
          disabled={disabled}
        />
      </div>

      {/* VAE On CPU */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            VAE 保持在 CPU (低显存模式)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            将VAE解码器保持在CPU内存中，降低显存占用
          </p>
        </div>
        <Switch
          checked={params.vaeOnCpu ?? defaultVaeOnCpu}
          onChange={(checked) => updateParam('vaeOnCpu', checked)}
          disabled={disabled}
        />
      </div>

      {/* ControlNet On CPU */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            ControlNet 保持在 CPU (低显存模式)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            将ControlNet模型保持在CPU内存中，降低显存占用
          </p>
        </div>
        <Switch
          checked={params.controlNetCpu ?? defaultControlNetCpu}
          onChange={(checked) => updateParam('controlNetCpu', checked)}
          disabled={disabled}
        />
      </div>

      {/* FA Variants */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            Diffusion FA (扩散模型快速注意力)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            仅Diffusion模型使用Flash Attention
          </p>
        </div>
        <Switch
          checked={params.diffusionFa ?? defaultDiffusionFa}
          onChange={(checked) => updateParam('diffusionFa', checked)}
          disabled={disabled}
        />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            Diffusion Conv Direct (扩散模型直接卷积)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Diffusion使用直接卷积
          </p>
        </div>
        <Switch
          checked={params.diffusionConvDirect ?? defaultDiffusionConvDirect}
          onChange={(checked) => updateParam('diffusionConvDirect', checked)}
          disabled={disabled}
        />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            VAE Conv Direct (VAE直接卷积)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            VAE使用直接卷积
          </p>
        </div>
        <Switch
          checked={params.vaeConvDirect ?? defaultVaeConvDirect}
          onChange={(checked) => updateParam('vaeConvDirect', checked)}
          disabled={disabled}
        />
      </div>

      {/* SDXL VAE */}
      <div className="flex items-center justify-between">
        <div>
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
            Force SDXL VAE Conv Scale (强制SDXL VAE卷积缩放)
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            强制SDXL VAE使用conv scale
          </p>
        </div>
        <Switch
          checked={params.forceSdxlVaeConvScale ?? defaultForceSdxlVaeConvScale}
          onChange={(checked) => updateParam('forceSdxlVaeConvScale', checked)}
          disabled={disabled}
        />
      </div>

      {/* VAE Tiling 配置 */}
      <div className="mt-3">
        {/* 标题和开关 */}
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
            VAE Tiling (分块处理)
          </h4>
          <Switch
            checked={params.vaeTiling ?? defaultVaeTiling}
            onChange={(checked) => updateParam('vaeTiling', checked)}
            disabled={disabled}
          />
        </div>

        {/* Tile Size - 仅在开启时显示 */}
        {(params.vaeTiling ?? defaultVaeTiling) && (
          <>
            <div className="mb-3 space-y-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                Tile Size (分块大小)
              </label>
              <select
                value={params.vaeTileSize ?? defaultVaeTileSize}
                onChange={(e) => updateParam('vaeTileSize', e.target.value || undefined)}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
                <option value="">禁用</option>
                <option value="32x32">32x32 (低显存)</option>
                <option value="64x64">64x64 (平衡)</option>
                <option value="128x128">128x128 (高显存)</option>
                <option value="256x256">256x256 (最高质量)</option>
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                分块大小，越小越节省显存但可能影响质量
              </p>
            </div>

            {/* Relative Tile Size */}
            {params.vaeTileSize && (
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    Relative Tile Size (相对尺寸)
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    使用相对比例而非绝对像素
                  </p>
                </div>
                <Switch
                  checked={params.vaeRelativeTileSize ?? defaultVaeRelativeTileSize}
                  onChange={(checked) => updateParam('vaeRelativeTileSize', checked)}
                  disabled={disabled}
                />
              </div>
            )}

            {/* Tile Overlap */}
            {params.vaeTileSize && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    Tile Overlap (分块重叠)
                  </label>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {params.vaeTileOverlap ?? defaultVaeTileOverlap}
                  </span>
                </div>
                <Slider
                  value={params.vaeTileOverlap ?? defaultVaeTileOverlap}
                  onChange={(value) => updateParam('vaeTileOverlap', value)}
                  min={0}
                  max={32}
                  step={1}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  分块重叠像素，减少拼接痕迹
                </p>
              </div>
            )}
          </>
        )}
      </div>
        </>
      )}
    </div>
  );
};
