import React, { useState, useEffect } from 'react';

import { Button } from '../../../shared/components/ui/Button';

interface PromptHelperProps {
  prompt: string;
  onPromptChange: (prompt: string) => void;
  photoMakerEnabled: boolean;
}

export const PromptHelper: React.FC<PromptHelperProps> = ({
  prompt,
  onPromptChange,
  photoMakerEnabled,
}) => {
  const [category, setCategory] = useState<'man' | 'woman' | 'girl' | 'boy'>('woman');
  const [isAsian, setIsAsian] = useState(false);

  // 检测提示词是否包含 PhotoMaker 触发词
  const hasTriggerWord = /\b(man|woman|girl|boy)\s+img\b/i.test(prompt);

  // 自动生成触发词前缀
  const generateTriggerPrefix = () => {
    const prefix = isAsian ? 'Asian' : '';
    return `${prefix} ${category} img`.trim();
  };

  // 一键插入触发词
  const insertTriggerWord = () => {
    const triggerPrefix = generateTriggerPrefix();
    // 如果已有触发词,先移除旧的
    let cleanPrompt = prompt.replace(/\b(Asian\s+)?(man|woman|girl|boy)\s+img\b/gi, '').trim();
    // 清理多余逗号
    cleanPrompt = cleanPrompt.replace(/^,\s*|,\s*$|,,+/g, ',').trim();

    const newPrompt = cleanPrompt ? `${triggerPrefix}, ${cleanPrompt}` : triggerPrefix;
    onPromptChange(newPrompt);
  };

  // 当 category 或 isAsian 改变时,如果已有触发词则自动更新
  useEffect(() => {
    if (hasTriggerWord) {
      const triggerPrefix = generateTriggerPrefix();
      const newPrompt = prompt.replace(/\b(Asian\s+)?(man|woman|girl|boy)\s+img\b/gi, triggerPrefix);
      if (newPrompt !== prompt) {
        onPromptChange(newPrompt);
      }
    }
  }, [category, isAsian]);

  if (!photoMakerEnabled) {
    return null;
  }

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
      <h4 className="mb-2 text-sm font-medium text-blue-800 dark:text-blue-300">
        📸 PhotoMaker 提示词助手
      </h4>

      {!hasTriggerWord && (
        <div className="mb-2 text-xs text-red-600 dark:text-red-400">
          ⚠️ 提示词缺少必需的触发词格式 (例如: "woman img")
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as any)}
          className="rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-700"
        >
          <option value="man">男性</option>
          <option value="woman">女性</option>
          <option value="girl">女孩</option>
          <option value="boy">男孩</option>
        </select>

        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            checked={isAsian}
            onChange={(e) => setIsAsian(e.target.checked)}
            className="rounded"
          />
          亚洲面孔
        </label>

        <Button size="sm" onClick={insertTriggerWord}>
          插入触发词
        </Button>
      </div>

      <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
        当前格式:{' '}
        <code className="bg-gray-100 px-1 rounded dark:bg-gray-700">{generateTriggerPrefix()}</code>
      </p>
    </div>
  );
};
