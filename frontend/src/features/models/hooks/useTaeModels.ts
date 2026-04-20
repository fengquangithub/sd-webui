import { useState, useEffect, useCallback } from 'react';

import { taeApi, type TaeModel, type TaeScanResult } from '../api/taeApi';

/**
 * TAE 模型管理 Hook (TAESD - Tiny AutoEncoder for Stable Diffusion)
 */
export function useTaeModels() {
  const [taeModels, setTaeModels] = useState<TaeModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 获取 TAE 模型列表
  const fetchTaeModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const models = await taeApi.getTaeModels();
      setTaeModels(models);
    } catch (err: any) {
      console.error('获取 TAE 模型失败:', err);
      setError(err.message || '获取 TAE 模型失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 扫描 TAE 目录
  const scanTaeModels = useCallback(async (directory: string): Promise<TaeScanResult> => {
    try {
      setLoading(true);
      setError(null);
      const result = await taeApi.scanTaeModels(directory);

      // 扫描成功后刷新列表
      await fetchTaeModels();

      return result;
    } catch (err: any) {
      console.error('扫描 TAE 模型失败:', err);
      setError(err.message || '扫描 TAE 模型失败');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchTaeModels]);

  // 删除 TAE 模型
  const deleteTaeModel = useCallback(async (id: number): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await taeApi.deleteTaeModel(id);

      // 删除成功后刷新列表
      await fetchTaeModels();
    } catch (err: any) {
      console.error('删除 TAE 模型失败:', err);
      setError(err.message || '删除 TAE 模型失败');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchTaeModels]);

  // 初始加载
  useEffect(() => {
    fetchTaeModels();
  }, [fetchTaeModels]);

  return {
    taeModels,
    loading,
    error,
    fetchTaeModels,
    scanTaeModels,
    deleteTaeModel,
  };
}
