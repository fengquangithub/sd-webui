import React, { useState } from 'react';

import { Slider } from '../../../../shared/components/ui/Slider';
import { Switch } from '../../../../shared/components/ui/Switch';

import type { GenerationParams } from './index';

export interface BatchGroupProps {
  params: GenerationParams;
  onChange: (params: GenerationParams) => void;
  disabled?: boolean;
}

/**
 * 批量设置组 - 批次数量、每批大小、缓存优化
 */
export const BatchGroup: React.FC<BatchGroupProps> = ({
  params,
  onChange,
  disabled = false,
}) => {
  const [collapsed, setCollapsed] = useState(true);
  const [cacheOptimizationEnabled, setCacheOptimizationEnabled] = useState(false);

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
        <span className="font-medium text-gray-900 dark:text-gray-100">批量生成</span>
        <span
          className={`transform transition-transform ${collapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {!collapsed && (
        <div className="space-y-4 px-4 pb-4 pt-3">
      {/* 批量设置 */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              批次数量
            </label>
            <span className="rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-400">
              {params.batchCount}
            </span>
          </div>
          <Slider
            value={params.batchCount}
            onChange={(value) => updateParam('batchCount', value)}
            min={1}
            max={10}
            step={1}
            showInput
          />
          <p className="text-xs text-gray-500 dark:text-gray-400">
            总共生成 {params.batchCount * params.batchSize} 张图像
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              每批大小
            </label>
            <span className="rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-400">
              {params.batchSize}
            </span>
          </div>
          <Slider
            value={params.batchSize}
            onChange={(value) => updateParam('batchSize', value)}
            min={1}
            max={4}
            step={1}
            showInput
          />
          <p className="text-xs text-gray-500 dark:text-gray-400">
            每次并行生成 {params.batchSize} 张图像(受显存限制)
          </p>
        </div>

        {/* 输出序列起始索引 */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            输出序列起始索引
          </label>
          <input
            type="number"
            value={params.outputBeginIdx ?? ''}
            onChange={(e) => updateParam('outputBeginIdx', e.target.value ? parseInt(e.target.value) : undefined)}
            min={0}
            placeholder="默认"
            disabled={disabled}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400">
            批量生成时的起始文件名索引
          </p>
        </div>
      </div>

      {/* 分隔线 */}
      <div className="border-t border-gray-200 dark:border-gray-700" />

      {/* 缓存优化 - 使用 Switch 控制 */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Cache 缓存优化
            </h4>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              通过缓存中间结果加速批量生成或相似提示词生成
            </p>
          </div>
          <Switch
            checked={cacheOptimizationEnabled}
            onChange={setCacheOptimizationEnabled}
            disabled={disabled}
            size="md"
          />
        </div>

        {cacheOptimizationEnabled && (
          <div className="space-y-3">
            {/* Cache Mode */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                缓存模式
              </label>
              <select
                value={params.cacheMode || 'none'}
                onChange={(e) => updateParam('cacheMode', e.target.value as 'none' | 'prompt' | 'all')}
                disabled={disabled}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="none">禁用缓存</option>
                <option value="prompt">仅缓存提示词编码</option>
                <option value="all">缓存全部中间结果</option>
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                prompt: 适合相同提示词不同种子；all: 适合批量生成
              </p>
            </div>

            {/* Cache Option */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                缓存选项
              </label>
              <select
                value={params.cacheOption || 'reuse'}
                onChange={(e) => updateParam('cacheOption', e.target.value as 'reuse' | 'update')}
                disabled={disabled || params.cacheMode === 'none'}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="reuse">复用现有缓存</option>
                <option value="update">更新缓存</option>
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                reuse: 使用已有缓存加速；update: 生成后更新缓存
              </p>
            </div>

            {/* SCM Mask (可选) */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                SCM Mask (0.0-1.0, 可选)
              </label>
              <input
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={params.scmMask ?? ''}
                onChange={(e) =>
                  updateParam('scmMask', e.target.value ? Number(e.target.value) : undefined)
                }
                placeholder="例如: 0.5"
                disabled={disabled || params.cacheMode === 'none'}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-500"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Self-Conditioning Mask，控制缓存复用程度
              </p>
            </div>

            {/* SCM Policy (可选) */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                SCM Policy (可选)
              </label>
              <input
                type="text"
                value={params.scmPolicy ?? ''}
                onChange={(e) => updateParam('scmPolicy', e.target.value || undefined)}
                placeholder="例如: linear"
                disabled={disabled || params.cacheMode === 'none'}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-500"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Self-Conditioning 策略，如 linear, cosine 等
              </p>
            </div>

            {/* 使用说明 */}
            <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
              <p className="mb-1 font-medium">💡 使用提示:</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>缓存可显著加速批量生成（30-50% 提速）</li>
                <li>适用于相同模型、相似提示词的连续生成</li>
                <li>切换模型后缓存会自动失效</li>
                <li>首次生成会稍慢（建立缓存），后续生成更快</li>
              </ul>
            </div>
          </div>
        )}
      </div>
        </div>
      )}
    </div>
  );
};
