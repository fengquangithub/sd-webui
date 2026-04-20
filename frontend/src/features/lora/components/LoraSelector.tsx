import React, { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { Select } from '@/shared/components/ui/Select';
import { Slider } from '@/shared/components/ui/Slider';
import { loraService } from '@/services/loraService';
import type { LoraModel, LoraConfig } from '@shared/types/lora';

interface LoraSelectorProps {
  value: LoraConfig[];
  onChange: (config: LoraConfig[]) => void;
  availableLoras: LoraModel[];
  maxCount?: number;
}

export const LoraSelector: React.FC<LoraSelectorProps> = ({
  value,
  onChange,
  availableLoras,
  maxCount = 5,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<number | string>('');
  const [savingIds, setSavingIds] = useState<Set<number>>(new Set());

  const handleAddLora = () => {
    if (!selectedModelId) return;

    const model = availableLoras.find((m) => m.id === Number(selectedModelId));
    if (!model) return;

    console.log('[LoraSelector] Adding Lora:', model);
    console.log('[LoraSelector] Current value:', value);

    const newConfig: LoraConfig = {
      modelId: model.id,
      modelPath: model.path,
      weight: 1.0,
      // 从 metadata 中提取第一个 trigger word 作为默认触发词
      trigger: model.metadata?.triggerWords?.[0] || '',
    };

    const newValue = [...value, newConfig];
    console.log('[LoraSelector] New value:', newValue);
    console.log('[LoraSelector] Calling onChange with:', newValue);

    onChange(newValue);
    setSelectedModelId('');
  };

  const handleRemoveLora = (index: number) => {
    console.log('[LoraSelector] Removing Lora at index:', index);
    console.log('[LoraSelector] Current value:', value);
    const newValue = value.filter((_, i) => i !== index);
    console.log('[LoraSelector] New value after remove:', newValue);
    onChange(newValue);
  };

  const handleWeightChange = (index: number, weight: number) => {
    console.log('[LoraSelector] Weight change at index:', index, 'new weight:', weight);
    const newValue = value.map((config, i) =>
      i === index ? { ...config, weight } : config,
    );
    console.log('[LoraSelector] New value after weight change:', newValue);
    onChange(newValue);
  };

  const handleTriggerChange = (index: number, trigger: string) => {
    console.log('[LoraSelector] Trigger change at index:', index, 'new trigger:', trigger);
    const newValue = value.map((config, i) =>
      i === index ? { ...config, trigger } : config,
    );
    console.log('[LoraSelector] New value after trigger change:', newValue);
    onChange(newValue);
  };

  /**
   * 保存触发词到数据库（修正 metadata）
   */
  const handleSaveTrigger = async (index: number) => {
    const config = value[index];
    if (!config || !config.modelId) return;

    try {
      // 显示保存中状态
      setSavingIds((prev) => new Set(prev).add(config.modelId));

      // 调用 API 保存
      await loraService.updateLoraMetadata(config.modelId, {
        triggerWords: config.trigger ? [config.trigger] : [],
      });

      // 成功提示
      console.log(`✅ 触发词已保存到数据库！模型：${config.modelId}, 触发词：${config.trigger || '(空)'}`);
    } catch (error) {
      console.error('保存触发词失败:', error);
      throw error; // 抛出错误让调用方处理
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev);
        next.delete(config.modelId);
        return next;
      });
    }
  };

  const canAddMore = value.length < maxCount;

  // 过滤掉已选择的 LoRA
  const availableOptions = availableLoras.filter(
    (lora) => !value.some((v) => v.modelId === lora.id),
  );

  console.log('[LoraSelector] availableOptions:', availableOptions);

  // 构建 options 数组
  const selectOptions: { value: string; label: string }[] = [
    { value: '', label: '选择 LoRA 模型...' },
    ...availableOptions.map((lora) => ({
      value: String(lora.id),
      label: lora.name,
    })),
  ];

  return (
    <div className="space-y-3">
      {/* 添加区域 */}
      <div className="flex items-center gap-2">
        <Select
          value={selectedModelId.toString()}
          onChange={(e) => setSelectedModelId(e.target.value)}
          disabled={!canAddMore}
          className="flex-1"
          options={selectOptions}
        />
        <Button
          onClick={handleAddLora}
          disabled={!canAddMore || !selectedModelId}
          size="sm"
        >
          添加
        </Button>
      </div>

      {/* 已选择的 LoRA 列表 */}
      <div className="space-y-2">
        {value.map((config, index) => {
          const model = availableLoras.find((m) => m.id === config.modelId);
          return (
            <div
              key={`${config.modelId}-${index}`}
              className="flex flex-col gap-2 rounded-lg border p-2 bg-white dark:bg-gray-800"
            >
              {/* 第一行：名称和移除按钮 */}
              <div className="flex items-center gap-3">
                {/* 名称 */}
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-medium truncate block">
                    {model?.name || `LoRA ${config.modelId}`}
                  </span>
                </div>

                {/* 移除按钮 */}
                <button
                  onClick={() => handleRemoveLora(index)}
                  className="text-red-500 hover:text-red-700 p-1"
                  title="移除"
                  type="button"
                >
                  ✕
                </button>
              </div>

              {/* 第二行：权重、触发词和保存按钮 */}
              <div className="flex items-center gap-2">
                {/* 权重滑块 */}
                <div className="flex-1">
                  <Slider
                    value={config.weight}
                    min={-2}
                    max={2}
                    step={0.1}
                    onChange={(val) => handleWeightChange(index, val)}
                    className="w-full"
                  />
                </div>

                {/* 权重数值显示 */}
                <span className="text-sm w-12 text-right text-gray-600 dark:text-gray-400">
                  {config.weight.toFixed(1)}
                </span>

                {/* 触发词输入框 */}
                <input
                  type="text"
                  value={config.trigger || ''}
                  onChange={(e) => handleTriggerChange(index, e.target.value)}
                  placeholder="触发词"
                  className="w-32 rounded-md border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
                />

                {/* 保存按钮 */}
                <Button
                  onClick={() => handleSaveTrigger(index)}
                  disabled={savingIds.has(config.modelId)}
                  size="sm"
                  variant="primary"
                  title="保存触发词到数据库"
                >
                  {savingIds.has(config.modelId) ? '💾 保存中...' : '💾 保存'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 数量提示 */}
      <div className="text-xs text-gray-500 dark:text-gray-400">
        已选择 {value.length} / {maxCount} 个 LoRA
      </div>
    </div>
  );
};
