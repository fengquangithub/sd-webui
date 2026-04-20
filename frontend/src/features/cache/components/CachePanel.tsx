import React from 'react';

export interface CacheConfig {
  mode: 'none' | 'prompt' | 'all';
  option: 'reuse' | 'update';
  scmMask?: number;
  scmPolicy?: string;
}

export interface CachePanelProps {
  config: CacheConfig;
  onChange: (config: CacheConfig) => void;
  disabled?: boolean;
}

/**
 * Cache 缓存优化配置面板
 * 适用于需要重复生成相似内容的场景，提升生成速度
 */
export const CachePanel: React.FC<CachePanelProps> = ({
  config,
  onChange,
  disabled = false,
}) => {
  const updateField = <K extends keyof CacheConfig>(field: K, value: CacheConfig[K]) => {
    onChange({ ...config, [field]: value });
  };

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/20">
      <div className="mb-3">
        <h4 className="text-sm font-medium text-emerald-900 dark:text-emerald-100">
          Cache 缓存优化
        </h4>
        <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
          通过缓存中间结果加速批量生成或相似提示词生成
        </p>
      </div>

      <div className="space-y-4">
        {/* Cache Mode */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-emerald-900 dark:text-emerald-100">
            缓存模式
          </label>
          <select
            value={config.mode}
            onChange={(e) => updateField('mode', e.target.value as CacheConfig['mode'])}
            disabled={disabled}
            className="w-full rounded border border-emerald-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-100"
          >
            <option value="none">禁用缓存</option>
            <option value="prompt">仅缓存提示词编码</option>
            <option value="all">缓存全部中间结果</option>
          </select>
          <p className="text-xs text-emerald-600 dark:text-emerald-500">
            prompt: 适合相同提示词不同种子；all: 适合批量生成
          </p>
        </div>

        {/* Cache Option */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-emerald-900 dark:text-emerald-100">
            缓存选项
          </label>
          <select
            value={config.option}
            onChange={(e) => updateField('option', e.target.value as CacheConfig['option'])}
            disabled={disabled || config.mode === 'none'}
            className="w-full rounded border border-emerald-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-100"
          >
            <option value="reuse">复用现有缓存</option>
            <option value="update">更新缓存</option>
          </select>
          <p className="text-xs text-emerald-600 dark:text-emerald-500">
            reuse: 使用已有缓存加速；update: 生成后更新缓存
          </p>
        </div>

        {/* SCM Mask (可选) */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-emerald-900 dark:text-emerald-100">
            SCM Mask (0.0-1.0, 可选)
          </label>
          <input
            type="number"
            min="0"
            max="1"
            step="0.1"
            value={config.scmMask ?? ''}
            onChange={(e) =>
              updateField('scmMask', e.target.value ? Number(e.target.value) : undefined)
            }
            placeholder="例如: 0.5"
            disabled={disabled || config.mode === 'none'}
            className="w-full rounded border border-emerald-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-100"
          />
          <p className="text-xs text-emerald-600 dark:text-emerald-500">
            Self-Conditioning Mask，控制缓存复用程度
          </p>
        </div>

        {/* SCM Policy (可选) */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-emerald-900 dark:text-emerald-100">
            SCM Policy (可选)
          </label>
          <input
            type="text"
            value={config.scmPolicy ?? ''}
            onChange={(e) => updateField('scmPolicy', e.target.value || undefined)}
            placeholder="例如: linear"
            disabled={disabled || config.mode === 'none'}
            className="w-full rounded border border-emerald-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-100"
          />
          <p className="text-xs text-emerald-600 dark:text-emerald-500">
            Self-Conditioning 策略，如 linear, cosine 等
          </p>
        </div>

        {/* 使用说明 */}
        <div className="mt-4 rounded border border-emerald-200 bg-white p-3 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
          <p className="font-medium mb-1">💡 使用提示:</p>
          <ul className="list-disc pl-4 space-y-1">
            <li>缓存可显著加速批量生成（30-50% 提速）</li>
            <li>适用于相同模型、相似提示词的连续生成</li>
            <li>切换模型后缓存会自动失效</li>
            <li>首次生成会稍慢（建立缓存），后续生成更快</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default CachePanel;
