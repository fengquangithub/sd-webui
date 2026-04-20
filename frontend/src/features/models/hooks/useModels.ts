import { useState, useCallback, useEffect } from 'react';

import { modelsApi, type Model, type ModelsQuery, type ScanResult } from '../api/modelsApi';

/**
 * 模型管理 Hook
 */
export function useModels() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentModelId, setCurrentModelId] = useState<number | null>(null);
  const [pagination, setPagination] = useState<{
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  }>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });

  // 监听 WebSocket 事件
  const handleModelLoaded = useCallback((data: { modelId: number }) => {
    setModels((prev) => prev.map((m) => (m.id === data.modelId ? { ...m, isActive: true } : m)));
  }, []);

  const handleModelUnloaded = useCallback((data: { modelId: number }) => {
    setModels((prev) => prev.map((m) => (m.id === data.modelId ? { ...m, isActive: false } : m)));
  }, []);

  // WebSocket 监听 - 暂时禁用
  // useWebSocket('model:loaded', handleModelLoaded);
  // useWebSocket('model:unloaded', handleModelUnloaded);

  // 加载模型列表
  const fetchModels = useCallback(async (query?: ModelsQuery) => {
    try {
      setLoading(true);
      setError(null);
      const result = await modelsApi.getModels(query);
      setModels(result.data);
      setPagination(result.pagination);

      // 查找默认模型
      const defaultModel = result.data.find((m) => m.isDefault);
      if (defaultModel) {
        setCurrentModelId(defaultModel.id);
      }
    } catch (err: any) {
      setError(err.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 扫描模型目录
  const scanModels = useCallback(
    async (directory: string): Promise<ScanResult> => {
      try {
        setLoading(true);
        setError(null);
        const result = await modelsApi.scanModels(directory);

        // 刷新列表
        await fetchModels();

        return result;
      } catch (err: any) {
        setError(err.message || '扫描失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchModels],
  );

  // 加载模型
  const loadModel = useCallback(async (modelId: number) => {
    try {
      setError(null);
      await modelsApi.loadModel(modelId);
      setCurrentModelId(modelId);
    } catch (err: any) {
      setError(err.message || '加载失败');
      throw err;
    }
  }, []);

  // 卸载模型
  const unloadModel = useCallback(
    async (modelId: number) => {
      try {
        setError(null);
        await modelsApi.unloadModel(modelId);
        if (currentModelId === modelId) {
          setCurrentModelId(null);
        }
      } catch (err: any) {
        setError(err.message || '卸载失败');
        throw err;
      }
    },
    [currentModelId],
  );

  // 设置默认模型
  const setDefaultModel = useCallback(
    async (modelId: number) => {
      try {
        setError(null);
        await modelsApi.setDefaultModel(modelId);
        await fetchModels();
      } catch (err: any) {
        setError(err.message || '设置失败');
        throw err;
      }
    },
    [fetchModels],
  );

  // 删除模型
  const deleteModel = useCallback(
    async (modelId: number) => {
      try {
        setError(null);
        await modelsApi.deleteModel(modelId);
        if (currentModelId === modelId) {
          setCurrentModelId(null);
        }
        await fetchModels();
      } catch (err: any) {
        setError(err.message || '删除失败');
        throw err;
      }
    },
    [currentModelId, fetchModels],
  );

  // 初始加载
  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  return {
    models,
    loading,
    error,
    currentModelId,
    pagination,
    fetchModels,
    scanModels,
    loadModel,
    unloadModel,
    setDefaultModel,
    deleteModel,
  };
}
