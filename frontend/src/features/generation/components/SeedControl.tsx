import React, { useState } from 'react';

import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export interface SeedControlProps {
  /** 当前种子值 */
  value: number;
  /** 变化回调 */
  onChange: (value: number) => void;
  /** 是否禁用 */
  disabled?: boolean;
}

/**
 * 种子控制器 - 支持随机和固定种子
 */
export const SeedControl: React.FC<SeedControlProps> = ({ value, onChange, disabled = false }) => {
  const [isRandom, setIsRandom] = useState(value === -1);

  const handleRandomToggle = () => {
    if (isRandom) {
      // 从随机切换到固定，使用当前时间作为种子
      const newSeed = Date.now() % 1000000000;
      onChange(newSeed);
      setIsRandom(false);
    } else {
      // 切换到随机模式
      onChange(-1);
      setIsRandom(true);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = parseInt(e.target.value, 10);
    if (!isNaN(newValue) && newValue >= 0) {
      onChange(newValue);
      setIsRandom(false);
    }
  };

  const handleRandomize = () => {
    const newSeed = Math.floor(Math.random() * 1000000000);
    onChange(newSeed);
    setIsRandom(false);
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">种子 (Seed)</label>

      <div className="flex gap-2">
        <Input
          type="number"
          value={isRandom ? '随机' : value.toString()}
          onChange={handleInputChange}
          disabled={disabled || isRandom}
          min={0}
          max={Number.MAX_SAFE_INTEGER.toString()}
          className="flex-1"
        />

        <Button
          type="button"
          variant={isRandom ? 'primary' : 'secondary'}
          size="sm"
          onClick={handleRandomToggle}
          disabled={disabled}
        >
          {isRandom ? '✓ 随机' : '固定'}
        </Button>

        {!isRandom && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRandomize}
            disabled={disabled}
            title="随机生成一个种子"
          >
            🎲
          </Button>
        )}
      </div>

      <p className="text-xs text-gray-500 dark:text-gray-400">
        {isRandom ? '每次生成使用随机种子' : `固定种子：${value}，相同参数将生成相同图像`}
      </p>
    </div>
  );
};

export default SeedControl;
