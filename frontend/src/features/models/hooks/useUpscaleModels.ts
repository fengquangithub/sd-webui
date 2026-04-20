import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

export interface UpscaleModel {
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

export interface UpscaleScanResult {
  scanned: number;
  newModels: UpscaleModel[];
  existingModels: UpscaleModel[];
  removedModels: string[];
}

export function useUpscaleModels() {
  const [upscaleModels, setUpscaleModels] = useState<UpscaleModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUpscaleModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get('/api/v1/upscale/models');
      setUpscaleModels(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.error || '获取超分模型失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const scanUpscaleModels = useCallback(
    async (directory: string) => {
      try {
        setLoading(true);
        setError(null);
        const response = await axios.post('/api/v1/upscale/models/scan', {
          directory,
        });
        await fetchUpscaleModels(); // 刷新列表
        return response.data.data as UpscaleScanResult;
      } catch (err: any) {
        setError(err.response?.data?.error || '扫描失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchUpscaleModels],
  );

  const deleteUpscaleModel = useCallback(
    async (id: number) => {
      try {
        setLoading(true);
        setError(null);
        await axios.delete(`/api/v1/upscale/models/${id}`);
        await fetchUpscaleModels(); // 刷新列表
      } catch (err: any) {
        setError(err.response?.data?.error || '删除失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchUpscaleModels],
  );

  // 初始加载
  useEffect(() => {
    fetchUpscaleModels();
  }, [fetchUpscaleModels]);

  return {
    upscaleModels,
    loading,
    error,
    fetchUpscaleModels,
    scanUpscaleModels,
    deleteUpscaleModel,
  };
}
