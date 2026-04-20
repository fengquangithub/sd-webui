import { useState, useEffect, useCallback } from 'react';

import { modelsApi, type Model } from '../api/modelsApi';

interface UseCurrentModelOptions {
  /** 是否自动加载 */
  autoLoad?: boolean;
}

interface UseCurrentModelReturn {
  /** 当前选中的模型 */
  currentModel: Model | null;
  /** 是否正在加载 */
  loading: boolean;
  /** 错误信息 */
  error: string | null;
  /** 刷新模型列表 */
  refresh: () => Promise<void>;
}

/**
 * 获取当前选中模型的 Hook
 */
export function useCurrentModel(options: UseCurrentModelOptions = {}): UseCurrentModelReturn {
  const { autoLoad = true } = options;

  const [currentModel, setCurrentModel] = useState<Model | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 从 API 加载当前激活的模型
   */
  const loadCurrentModel = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // 获取模型列表（只获取第一页）
      const result = await modelsApi.getModels({ page: 1, pageSize: 100 });

      // 查找默认模型
      const defaultModel = result.data.find((model) => model.isDefault) || null;
      setCurrentModel(defaultModel);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || '加载失败';
      setError(errorMessage);
      console.error('[useCurrentModel] 加载失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // 监听模型切换事件，直接更新模型，避免重复请求
  useEffect(() => {
    const handleModelSwitched = (event: CustomEvent<{ model: Model }>) => {
      if (event.detail?.model) {
        setCurrentModel(event.detail.model);
      }
    };
    window.addEventListener('model:switched', handleModelSwitched as EventListener);
    return () => window.removeEventListener('model:switched', handleModelSwitched as EventListener);
  }, []);

  // 自动加载
  useEffect(() => {
    if (autoLoad) {
      loadCurrentModel();
    }
  }, [autoLoad, loadCurrentModel]);

  return {
    currentModel,
    loading,
    error,
    refresh: loadCurrentModel,
  };
}
