import { useState, useEffect, useCallback } from 'react';

import { vaeApi, type VaeModel, type VaeScanResult } from '../api/vaeApi';

/**
 * VAE 模型管理 Hook
 */
export function useVaeModels() {
  const [vaeModels, setVaeModels] = useState<VaeModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 获取 VAE 模型列表
  const fetchVaeModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const models = await vaeApi.getVaeModels();
      setVaeModels(models);
    } catch (err: any) {
      console.error('获取 VAE 模型失败:', err);
      setError(err.message || '获取 VAE 模型失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 扫描 VAE 目录
  const scanVaeModels = useCallback(async (directory: string): Promise<VaeScanResult> => {
    try {
      setLoading(true);
      setError(null);
      const result = await vaeApi.scanVaeModels(directory);

      // 扫描成功后刷新列表
      await fetchVaeModels();

      return result;
    } catch (err: any) {
      console.error('扫描 VAE 模型失败:', err);
      setError(err.message || '扫描 VAE 模型失败');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchVaeModels]);

  // 删除 VAE 模型
  const deleteVaeModel = useCallback(async (id: number): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await vaeApi.deleteVaeModel(id);

      // 删除成功后刷新列表
      await fetchVaeModels();
    } catch (err: any) {
      console.error('删除 VAE 模型失败:', err);
      setError(err.message || '删除 VAE 模型失败');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchVaeModels]);

  // 初始加载
  useEffect(() => {
    fetchVaeModels();
  }, [fetchVaeModels]);

  return {
    vaeModels,
    loading,
    error,
    fetchVaeModels,
    scanVaeModels,
    deleteVaeModel,
  };
}
