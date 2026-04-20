import React, { useState } from 'react';

import { Input } from '../../../shared/components/ui/Input';

export interface ImageSizeInputProps {
  /** 宽度 */
  width: number;
  /** 高度 */
  height: number;
  /** 变化回调 */
  onChange: (width: number, height: number) => void;
  /** 是否禁用 */
  disabled?: boolean;
}

/**
 * 尺寸预设
 */
interface SizePreset {
  label: string;
  width: number;
  height: number;
}

/**
 * 宽高比配置
 */
interface AspectRatio {
  label: string;
  widthRatio: number;
  heightRatio: number;
  description: string;
  sizes: SizePreset[];
}

/**
 * 所有支持的宽高比
 */
const ASPECT_RATIOS: AspectRatio[] = [
  {
    label: '1:1',
    widthRatio: 1,
    heightRatio: 1,
    description: '正方形',
    sizes: [
      { label: '32×32', width: 32, height: 32 },
      { label: '64×64', width: 64, height: 64 },
      { label: '128×128', width: 128, height: 128 },
      { label: '256×256', width: 256, height: 256 },
      { label: '512×512', width: 512, height: 512 },
      { label: '768×768', width: 768, height: 768 },
      { label: '1024×1024', width: 1024, height: 1024 },
      { label: '2048×2048', width: 2048, height: 2048 },
    ]
  },
  {
    label: '16:9',
    widthRatio: 16,
    heightRatio: 9,
    description: '宽屏',
    sizes: [
      { label: '64×36', width: 64, height: 36 },
      { label: '128×72', width: 128, height: 72 },
      { label: '256×144', width: 256, height: 144 },
      { label: '512×288', width: 512, height: 288 },
      { label: '768×432', width: 768, height: 432 },
      { label: '1024×576', width: 1024, height: 576 },
      { label: '1280×720', width: 1280, height: 720 },
      { label: '1920×1080', width: 1920, height: 1080 },
    ]
  },
  {
    label: '9:16',
    widthRatio: 9,
    heightRatio: 16,
    description: '竖屏',
    sizes: [
      { label: '36×64', width: 36, height: 64 },
      { label: '72×128', width: 72, height: 128 },
      { label: '144×256', width: 144, height: 256 },
      { label: '288×512', width: 288, height: 512 },
      { label: '432×768', width: 432, height: 768 },
      { label: '576×1024', width: 576, height: 1024 },
      { label: '720×1280', width: 720, height: 1280 },
      { label: '1080×1920', width: 1080, height: 1920 },
    ]
  },
  {
    label: '4:3',
    widthRatio: 4,
    heightRatio: 3,
    description: '标准',
    sizes: [
      { label: '64×48', width: 64, height: 48 },
      { label: '128×96', width: 128, height: 96 },
      { label: '256×192', width: 256, height: 192 },
      { label: '512×384', width: 512, height: 384 },
      { label: '768×576', width: 768, height: 576 },
      { label: '1024×768', width: 1024, height: 768 },
      { label: '1280×960', width: 1280, height: 960 },
      { label: '2048×1536', width: 2048, height: 1536 },
    ]
  },
  {
    label: '3:4',
    widthRatio: 3,
    heightRatio: 4,
    description: '竖向标准',
    sizes: [
      { label: '48×64', width: 48, height: 64 },
      { label: '96×128', width: 96, height: 128 },
      { label: '192×256', width: 192, height: 256 },
      { label: '384×512', width: 384, height: 512 },
      { label: '576×768', width: 576, height: 768 },
      { label: '768×1024', width: 768, height: 1024 },
      { label: '960×1280', width: 960, height: 1280 },
      { label: '1536×2048', width: 1536, height: 2048 },
    ]
  },
  {
    label: '3:2',
    widthRatio: 3,
    heightRatio: 2,
    description: '传统照片',
    sizes: [
      { label: '64×43', width: 64, height: 43 },
      { label: '128×85', width: 128, height: 85 },
      { label: '256×171', width: 256, height: 171 },
      { label: '512×341', width: 512, height: 341 },
      { label: '768×512', width: 768, height: 512 },
      { label: '1024×683', width: 1024, height: 683 },
      { label: '1280×854', width: 1280, height: 854 },
      { label: '2048×1365', width: 2048, height: 1365 },
    ]
  },
  {
    label: '2:3',
    widthRatio: 2,
    heightRatio: 3,
    description: '竖版照片',
    sizes: [
      { label: '43×64', width: 43, height: 64 },
      { label: '85×128', width: 85, height: 128 },
      { label: '171×256', width: 171, height: 256 },
      { label: '341×512', width: 341, height: 512 },
      { label: '512×768', width: 512, height: 768 },
      { label: '683×1024', width: 683, height: 1024 },
      { label: '854×1280', width: 854, height: 1280 },
      { label: '1365×2048', width: 1365, height: 2048 },
    ]
  },
  {
    label: '21:9',
    widthRatio: 21,
    heightRatio: 9,
    description: '超宽屏',
    sizes: [
      { label: '256×110', width: 256, height: 110 },
      { label: '512×219', width: 512, height: 219 },
      { label: '768×329', width: 768, height: 329 },
      { label: '1024×439', width: 1024, height: 439 },
      { label: '1280×549', width: 1280, height: 549 },
      { label: '1920×823', width: 1920, height: 823 },
      { label: '2560×1097', width: 2560, height: 1097 },
    ]
  },
  {
    label: '9:21',
    widthRatio: 9,
    heightRatio: 21,
    description: '竖版超宽',
    sizes: [
      { label: '110×256', width: 110, height: 256 },
      { label: '219×512', width: 219, height: 512 },
      { label: '329×768', width: 329, height: 768 },
      { label: '439×1024', width: 439, height: 1024 },
      { label: '549×1280', width: 549, height: 1280 },
      { label: '823×1920', width: 823, height: 1920 },
      { label: '1097×2560', width: 1097, height: 2560 },
    ]
  },
  {
    label: '3:1',
    widthRatio: 3,
    heightRatio: 1,
    description: '长条横幅',
    sizes: [
      { label: '96×32', width: 96, height: 32 },
      { label: '192×64', width: 192, height: 64 },
      { label: '384×128', width: 384, height: 128 },
      { label: '768×256', width: 768, height: 256 },
      { label: '1152×384', width: 1152, height: 384 },
      { label: '1536×512', width: 1536, height: 512 },
      { label: '2048×683', width: 2048, height: 683 },
    ]
  },
  {
    label: '1:3',
    widthRatio: 1,
    heightRatio: 3,
    description: '长条竖幅',
    sizes: [
      { label: '32×96', width: 32, height: 96 },
      { label: '64×192', width: 64, height: 192 },
      { label: '128×384', width: 128, height: 384 },
      { label: '256×768', width: 256, height: 768 },
      { label: '384×1152', width: 384, height: 1152 },
      { label: '512×1536', width: 512, height: 1536 },
      { label: '683×2048', width: 683, height: 2048 },
    ]
  },
];

/**
 * 图像尺寸输入 - 支持宽高比选择和自定义
 */
export const ImageSizeInput: React.FC<ImageSizeInputProps> = ({
  width,
  height,
  onChange,
  disabled = false,
}) => {
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio | null>(null);
  const [showCustom, setShowCustom] = useState(false);

  const handleWidthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newWidth = parseInt(e.target.value, 10);
    if (!isNaN(newWidth) && newWidth >= 32 && newWidth <= 2048) {
      onChange(newWidth, height);
    }
  };

  const handleHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newHeight = parseInt(e.target.value, 10);
    if (!isNaN(newHeight) && newHeight >= 32 && newHeight <= 2048) {
      onChange(width, newHeight);
    }
  };

  const handleRatioSelect = (ratio: AspectRatio) => {
    setSelectedRatio(ratio);
    setShowCustom(false);
  };

  const handleSizeSelect = (size: SizePreset) => {
    onChange(size.width, size.height);
  };

  return (
    <div className="space-y-4">
      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
        图像尺寸
      </label>

      {/* 第一步：比例选择器 */}
      <div className="grid grid-cols-5 gap-2">
        {ASPECT_RATIOS.map((ratio) => {
          const maxSize = 40;
          const scale = maxSize / Math.max(ratio.widthRatio, ratio.heightRatio);
          const isSelected = selectedRatio?.label === ratio.label;

          return (
            <button
              key={ratio.label}
              type="button"
              onClick={() => handleRatioSelect(ratio)}
              disabled={disabled}
              className={`flex flex-col items-center p-2 rounded border transition-colors ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-900/20'
                  : 'border-gray-200 hover:border-blue-400 dark:border-gray-700 dark:hover:border-blue-400'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {/* 可视化图形：根据ratio绘制矩形示意 */}
              <div
                className="border-2 border-gray-400 bg-gray-100 dark:bg-gray-800 dark:border-gray-500"
                style={{
                  width: `${Math.max(ratio.widthRatio * scale, 16)}px`,
                  height: `${Math.max(ratio.heightRatio * scale, 16)}px`,
                }}
              />
              <span className="text-xs mt-1 text-gray-900 dark:text-gray-100">{ratio.label}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">{ratio.description}</span>
            </button>
          );
        })}
      </div>

      {/* 第二步：尺寸选择（仅在选择比例后显示）*/}
      {selectedRatio && (
        <div className="space-y-2">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {selectedRatio.label} 比例尺寸
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedRatio.sizes.map((size) => (
              <button
                key={size.label}
                type="button"
                onClick={() => handleSizeSelect(size)}
                disabled={disabled}
                className={`rounded px-3 py-1.5 text-xs transition-colors ${
                  width === size.width && height === size.height
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {size.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 切换自定义输入 */}
      <button
        type="button"
        onClick={() => setShowCustom(!showCustom)}
        disabled={disabled}
        className="text-xs text-blue-600 dark:text-blue-400 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
      >
        {showCustom ? '使用预设尺寸' : '自定义尺寸'}
      </button>

      {/* 自定义宽高输入 */}
      {showCustom && (
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-gray-500 dark:text-gray-400">宽度</label>
            <Input
              type="number"
              value={width.toString()}
              onChange={handleWidthChange}
              disabled={disabled}
              min={32}
              max={2048}
              step={1}
            />
          </div>

          <span className="text-gray-400">×</span>

          <div className="flex-1">
            <label className="mb-1 block text-xs text-gray-500 dark:text-gray-400">高度</label>
            <Input
              type="number"
              value={height.toString()}
              onChange={handleHeightChange}
              disabled={disabled}
              min={32}
              max={2048}
              step={1}
            />
          </div>
        </div>
      )}

      {/* 提示信息 */}
      <p className="text-xs text-gray-500 dark:text-gray-400">
        范围：32 - 2048 像素。图标推荐 32×32 或 64×64，SD 1.x 推荐 512×512，SDXL 推荐 1024×1024
      </p>
    </div>
  );
};

export default ImageSizeInput;
