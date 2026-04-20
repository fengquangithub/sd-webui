import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

export interface ControlNetModel {
  id: number;
  name: string;
  path: string;
  format?: string;
  fileSize?: number;
  hash?: string;
  description?: string;
  metadata?: string;
  isActive: boolean;
  usageCount?: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ControlNetScanResult {
  models: ControlNetModel[];
  totalScanned: number;
  errors: string[];
}

export function useControlNetModels() {
  const [controlNetModels, setControlNetModels] = useState<ControlNetModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchControlNetModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get('/api/v1/models/controlnet/list');
      setControlNetModels(response.data.data?.models || []);
    } catch (err: any) {
      setError(err.response?.data?.error || '获取 ControlNet 模型失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const scanControlNetModels = useCallback(
    async (directory: string) => {
      try {
        setLoading(true);
        setError(null);
        const response = await axios.post('/api/v1/models/controlnet/scan', {
          directory,
        });
        await fetchControlNetModels(); // 刷新列表
        return response.data.data as ControlNetScanResult;
      } catch (err: any) {
        setError(err.response?.data?.error || '扫描失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchControlNetModels],
  );

  const deleteControlNetModel = useCallback(
    async (id: number) => {
      try {
        setLoading(true);
        setError(null);
        await axios.delete(`/api/v1/models/controlnet/${id}`);
        await fetchControlNetModels(); // 刷新列表
      } catch (err: any) {
        setError(err.response?.data?.error || '删除失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchControlNetModels],
  );

  // 初始加载
  useEffect(() => {
    fetchControlNetModels();
  }, [fetchControlNetModels]);

  return {
    controlNetModels,
    loading,
    error,
    fetchControlNetModels,
    scanControlNetModels,
    deleteControlNetModel,
  };
}
