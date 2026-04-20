import { useState, useEffect, useCallback } from 'react';

import { llmApi, type LlmModel, type LlmScanResult } from '../api/llmApi';

/**
 * LLM 模型管理 Hook
 */
export function useLlmModels() {
  const [llmModels, setLlmModels] = useState<LlmModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 获取 LLM 模型列表
  const fetchLlmModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const models = await llmApi.getLlmModels();
      setLlmModels(models);
    } catch (err: any) {
      console.error('获取 LLM 模型失败:', err);
      setError(err.message || '获取 LLM 模型失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 扫描 LLM 目录
  const scanLlmModels = useCallback(async (directory: string): Promise<LlmScanResult> => {
    try {
      setLoading(true);
      setError(null);
      const result = await llmApi.scanLlmModels(directory);

      // 扫描成功后刷新列表
      await fetchLlmModels();

      return result;
    } catch (err: any) {
      console.error('扫描 LLM 模型失败:', err);
      setError(err.message || '扫描 LLM 模型失败');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchLlmModels]);

  // 删除 LLM 模型
  const deleteLlmModel = useCallback(async (id: number): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await llmApi.deleteLlmModel(id);

      // 删除成功后刷新列表
      await fetchLlmModels();
    } catch (err: any) {
      console.error('删除 LLM 模型失败:', err);
      setError(err.message || '删除 LLM 模型失败');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchLlmModels]);

  // 初始加载
  useEffect(() => {
    fetchLlmModels();
  }, [fetchLlmModels]);

  return {
    llmModels,
    loading,
    error,
    fetchLlmModels,
    scanLlmModels,
    deleteLlmModel,
  };
}
