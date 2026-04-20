import React, { useState } from 'react';

import type { LoraPreset, Preset } from 'shared/src/types/lora';

interface LoraPresetSelectorProps {
  presets: (LoraPreset | Preset)[];
  onSelect: (preset: LoraPreset | Preset) => void;
  onClear?: () => void;
  category?: string;
}

export const LoraPresetSelector: React.FC<LoraPresetSelectorProps> = ({
  presets,
  onSelect,
  onClear,
  category,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<number | null>(null);

  // 按分类过滤预设
  const filteredPresets = category
    ? presets.filter((p) => p.category === category)
    : presets;

  const handleSelect = (preset: LoraPreset | Preset | null) => {
    if (preset) {
      setSelectedPresetId(preset.id);
      onSelect(preset);
    }
  };

  const handleClear = () => {
    setSelectedPresetId(null);
    onClear?.();
  };

  if (filteredPresets.length === 0) {
    return (
      <div className="rounded-lg border-2 border-dashed border-gray-300 px-4 py-8 text-center dark:border-gray-600">
        <p className="text-sm text-gray-500 dark:text-gray-400">暂无预设，保存当前配置创建新预设</p>
      </div>
    );
  }

  return (
    <div className="max-h-60 overflow-y-auto">
      <div className="grid grid-cols-2 gap-2">
        {/* 清除选项 */}
        <button
          type="button"
          onClick={handleClear}
          className={`flex items-center gap-2 rounded-lg border-2 p-2 transition-all ${
            selectedPresetId === null
              ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-900/20'
              : 'border-gray-200 bg-white hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:hover:border-gray-600'
          }`}
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
            <svg className="h-4 w-4 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <span className="text-sm font-medium text-blue-600 dark:text-blue-400">无</span>
        </button>

        {/* 预设列表 */}
        {filteredPresets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSelect(preset)}
            className={`group flex items-center gap-2 rounded-lg border-2 p-2 text-left transition-all hover:scale-[1.02] ${
              selectedPresetId === preset.id
                ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-900/20'
                : 'border-gray-200 bg-white hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:hover:border-gray-600'
            }`}
          >
            {/* 封面图片 */}
            <div className="relative h-8 w-8 flex-shrink-0 overflow-hidden rounded-md bg-gradient-to-br from-purple-400 via-pink-500 to-red-500 dark:from-purple-600 dark:via-pink-600 dark:to-red-600">
              {preset.coverImage ? (
                <img
                  src={preset.coverImage}
                  alt={preset.name}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-base opacity-60">
                  🎨
                </div>
              )}
            </div>

            {/* 预设名称 */}
            <span className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">
              {preset.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
