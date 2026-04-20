import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

export interface PhotoMakerModel {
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

export interface PhotoMakerScanResult {
  models: PhotoMakerModel[];
  totalScanned: number;
  errors: string[];
}

export function usePhotoMakerModels() {
  const [photoMakerModels, setPhotoMakerModels] = useState<PhotoMakerModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPhotoMakerModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get('/api/v1/photomaker/models');
      setPhotoMakerModels(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.error || '获取 PhotoMaker 模型失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const scanPhotoMakerModels = useCallback(
    async (directory: string) => {
      try {
        setLoading(true);
        setError(null);
        const response = await axios.post('/api/v1/photomaker/models/scan', {
          directory,
        });
        await fetchPhotoMakerModels(); // 刷新列表
        return response.data.data as PhotoMakerScanResult;
      } catch (err: any) {
        setError(err.response?.data?.error || '扫描失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchPhotoMakerModels],
  );

  const deletePhotoMakerModel = useCallback(
    async (id: number) => {
      try {
        setLoading(true);
        setError(null);
        await axios.delete(`/api/v1/photomaker/models/${id}`);
        await fetchPhotoMakerModels(); // 刷新列表
      } catch (err: any) {
        setError(err.response?.data?.error || '删除失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchPhotoMakerModels],
  );

  // 初始加载
  useEffect(() => {
    fetchPhotoMakerModels();
  }, [fetchPhotoMakerModels]);

  return {
    photoMakerModels,
    loading,
    error,
    fetchPhotoMakerModels,
    scanPhotoMakerModels,
    deletePhotoMakerModel,
  };
}
