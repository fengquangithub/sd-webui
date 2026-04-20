import { type FC, useState } from 'react';

import { Button } from '../../../shared/components/ui/Button';
import { Spinner } from '../../../shared/components/ui/Spinner';

import type { LlmModel } from '../api/llmApi';
import type { TaeModel } from '../api/taeApi';
import type { VaeModel } from '../api/vaeApi';

export interface ModelConfigModalProps {
  model: {
    id: number;
    name: string;
    architectureType?: 'separated' | 'integrated';
    vaePath?: string;
    taePath?: string; // TAE (TAESD) 路径
    llmPath?: string;
  };
  vaeModels: VaeModel[];
  taeModels: TaeModel[];
  llmModels: LlmModel[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (vaePath: string, taePath: string, llmPath: string, architectureType: 'separated' | 'integrated') => Promise<void>;
}

/**
 * 模型配置弹窗组件 - 用于配置分离模型的 VAE 和 LLM
 */
export const ModelConfigModal: FC<ModelConfigModalProps> = ({
  model,
  vaeModels,
  taeModels,
  llmModels,
  isOpen,
  onClose,
  onSave,
}) => {
  // 解码器类型：'tae' | 'vae'
  const [decoderType, setDecoderType] = useState<'tae' | 'vae'>(model.taePath ? 'tae' : 'vae');
  const [selectedVaePath, setSelectedVaePath] = useState(model.vaePath || '');
  const [selectedTaePath, setSelectedTaePath] = useState(model.taePath || '');
  const [selectedLlmPath, setSelectedLlmPath] = useState(model.llmPath || '');
  const [selectedArchitectureType, setSelectedArchitectureType] = useState<'separated' | 'integrated'>(
    model.architectureType || 'separated'
  );
  const [isSaving, setIsSaving] = useState(false);

  // 如果弹窗关闭，重置状态
  if (!isOpen) {
    return null;
  }

  const handleSave = async () => {
    try {
      setIsSaving(true);
      // 根据 decoderType 决定传递哪个路径
      const finalTaePath = decoderType === 'tae' ? selectedTaePath : '';
      const finalVaePath = decoderType === 'vae' ? selectedVaePath : '';
      await onSave(finalVaePath, finalTaePath, selectedLlmPath, selectedArchitectureType);
      onClose();
    } catch (error) {
      console.error('保存配置失败:', error);
      // 错误已在父组件处理，这里只需重置状态
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    // 恢复原始状态
    const originalDecoderType = model.taePath ? 'tae' : 'vae';
    setDecoderType(originalDecoderType);
    setSelectedVaePath(model.vaePath || '');
    setSelectedTaePath(model.taePath || '');
    setSelectedLlmPath(model.llmPath || '');
    setSelectedArchitectureType(model.architectureType || 'separated');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800">
        {/* 标题 */}
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            配置模型组件 - {model.name}
          </h3>
          <button
            onClick={handleCancel}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            ✕
          </button>
        </div>

        {/* 内容区域 */}
        <div className="space-y-4">
          {/* 架构类型切换 */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              模型架构
            </label>
            <div className="flex gap-3">
              <label className="flex flex-1 cursor-pointer items-center rounded-lg border p-3 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700/50">
                <input
                  type="radio"
                  name="architectureType"
                  value="separated"
                  checked={selectedArchitectureType === 'separated'}
                  onChange={() => setSelectedArchitectureType('separated')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600"
                />
                <div className="ml-2">
                  <div className="text-sm font-medium">分离模型</div>
                  <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    扩散模型 + VAE + LLM 分开配置
                  </div>
                </div>
              </label>
              <label className="flex flex-1 cursor-pointer items-center rounded-lg border p-3 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700/50">
                <input
                  type="radio"
                  name="architectureType"
                  value="integrated"
                  checked={selectedArchitectureType === 'integrated'}
                  onChange={() => setSelectedArchitectureType('integrated')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600"
                />
                <div className="ml-2">
                  <div className="text-sm font-medium">混合模型</div>
                  <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    扩散+VAE+LLM 打包在一起
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* 解码器类型选择 - 只有分离模型才显示 */}
          {selectedArchitectureType === 'separated' && (
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                解码器类型
              </label>
              <div className="flex gap-3">
                <label className="flex flex-1 cursor-pointer items-center rounded-lg border p-3 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700/50">
                  <input
                    type="radio"
                    name="decoderType"
                    value="tae"
                    checked={decoderType === 'tae'}
                    onChange={() => setDecoderType('tae')}
                    disabled={isSaving}
                    className="h-4 w-4 text-blue-600"
                  />
                  <div className="ml-2">
                    <div className="text-sm font-medium">TAE (TAESD)</div>
                    <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      轻量级，解码速度快
                    </div>
                  </div>
                </label>
                <label className="flex flex-1 cursor-pointer items-center rounded-lg border p-3 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700/50">
                  <input
                    type="radio"
                    name="decoderType"
                    value="vae"
                    checked={decoderType === 'vae'}
                    onChange={() => setDecoderType('vae')}
                    disabled={isSaving}
                    className="h-4 w-4 text-blue-600"
                  />
                  <div className="ml-2">
                    <div className="text-sm font-medium">VAE</div>
                    <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      标准解码器，质量更好
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* TAE 选择器 - 分离模型且选择 TAE 时显示 */}
          {selectedArchitectureType === 'separated' && decoderType === 'tae' && (
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                选择 TAE 模型
              </label>
              <select
                value={selectedTaePath}
                onChange={(e) => setSelectedTaePath(e.target.value)}
                disabled={isSaving}
                className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700"
              >
                <option value="">未配置</option>
                {taeModels.map((tae) => (
                  <option key={tae.id} value={tae.path}>
                    {tae.name} ({tae.path.split('/').pop()})
                  </option>
                ))}
              </select>
              {selectedTaePath ? (
                <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                  ✓ 当前选择: {selectedTaePath.split('/').pop()}
                </p>
              ) : (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  请选择一个 TAE 模型
                </p>
              )}
            </div>
          )}

          {/* VAE 选择器 - 分离模型且选择 VAE 时显示 */}
          {selectedArchitectureType === 'separated' && decoderType === 'vae' && (
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                选择 VAE 模型
              </label>
              <select
                value={selectedVaePath}
                onChange={(e) => setSelectedVaePath(e.target.value)}
                disabled={isSaving}
                className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700"
              >
                <option value="">未配置</option>
                {vaeModels.map((vae) => (
                  <option key={vae.id} value={vae.path}>
                    {vae.name} ({vae.path.split('/').pop()})
                  </option>
                ))}
              </select>
              {selectedVaePath ? (
                <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                  ✓ 当前选择: {selectedVaePath.split('/').pop()}
                </p>
              ) : (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  请选择一个 VAE 模型
                </p>
              )}
            </div>
          )}

          {/* LLM 选择器 - 只有分离模型才显示 */}
          {selectedArchitectureType === 'separated' && (
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                LLM 模型
              </label>
              <select
                value={selectedLlmPath}
                onChange={(e) => setSelectedLlmPath(e.target.value)}
                disabled={isSaving}
                className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700"
              >
                <option value="">未配置</option>
                {llmModels.map((llm) => (
                  <option key={llm.id} value={llm.path}>
                    {llm.name} ({llm.path.split('/').pop()})
                  </option>
                ))}
              </select>
              {selectedLlmPath && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  当前选择: {selectedLlmPath.split('/').pop()}
                </p>
              )}
            </div>
          )}

          {/* 提示信息 */}
          <div className="rounded bg-blue-50 p-3 text-sm text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
            <p className="font-medium">💡 提示</p>
            <p className="mt-1 text-xs">
              {selectedArchitectureType === 'separated'
                ? '为分离模型配置对应的 VAE 和 LLM 组件。这些配置将在生成图像时自动使用。'
                : '混合模型已包含所有组件，无需额外配置 VAE 和 LLM。'}
            </p>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={handleCancel} disabled={isSaving}>
            取消
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Spinner size="sm" /> : '保存配置'}
          </Button>
        </div>
      </div>
    </div>
  );
};
