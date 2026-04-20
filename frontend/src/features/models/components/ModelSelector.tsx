import { type FC } from 'react';

import { Spinner } from '../../../shared/components/ui/Spinner';
import { useModels } from '../hooks/useModels';

/**
 * 全局模型选择器组件
 * 用于在 Header 中快速切换当前使用的模型
 */
export const ModelSelector: FC = () => {
  const { models, loading, currentModelId, loadModel, unloadModel } = useModels();

  // 获取当前选中的模型
  const currentModel = models.find((m) => m.id === currentModelId);

  // 处理模型切换
  const handleSwitchModel = async (modelId: string) => {
    const id = parseInt(modelId);
    const selectedModel = models.find((m) => m.id === id);

    if (id === currentModelId || !selectedModel) {return;}

    try {
      // 直接加载新模型
      await loadModel(id);
      // 广播模型切换事件，传递完整的模型数据，避免其他组件重复请求
      window.dispatchEvent(new CustomEvent('model:switched', { detail: { model: selectedModel } }));
    } catch (error) {
      console.error('切换模型失败:', error);
    }
  };

  // 格式化文件大小
  const formatSize = (bytes?: number) => {
    if (!bytes) {return '';}
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1) {return `${gb.toFixed(2)} GB`;}
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(0)} MB`;
  };

  // 获取架构类型标签
  const getArchitectureLabel = (archType?: string) => {
    const labels: Record<string, string> = {
      unet: 'UNet',
      dit: 'DiT',
      flux: 'Flux',
      sd3: 'SD3',
      separated: '分离',
      integrated: '集成',
    };
    return archType ? labels[archType] || archType : '';
  };

  // 获取架构类型颜色
  const getArchitectureColor = (archType?: string) => {
    const colors: Record<string, string> = {
      unet: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
      dit: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
      flux: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
      sd3: 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400',
      separated: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
      integrated: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400',
    };
    return archType ? colors[archType] || colors.integrated : colors.integrated;
  };

  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-gray-600 dark:text-gray-400">当前模型:</label>

      {loading ? (
        <Spinner size="sm" />
      ) : (
        <select
          value={currentModelId || ''}
          onChange={(e) => handleSwitchModel(e.target.value)}
          className="min-w-[200px] max-w-[300px] rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="" disabled>
            选择模型...
          </option>
          {models.map((model) => (
            <option key={model.id} value={model.id}>
              {model.name} ({formatSize(model.fileSize)}){model.isDefault ? ' ⭐' : ''}
            </option>
          ))}
        </select>
      )}

      {currentModel && currentModel.architectureType && currentModel.architectureType !== 'separated' && (
        <div className="flex items-center gap-2">
          {/* 架构类型标签 */}
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${getArchitectureColor(currentModel.architectureType)}`}
            title={`架构类型: ${getArchitectureLabel(currentModel.architectureType)}`}
          >
            {getArchitectureLabel(currentModel.architectureType)}
          </span>
        </div>
      )}
    </div>
  );
};
