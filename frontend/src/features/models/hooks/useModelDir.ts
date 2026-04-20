import { useState, useEffect, useCallback } from 'react';

import { settingsApi } from '../../settings/api/settingsApi';

interface UseModelDirOptions {
  /** 是否自动加载 */
  autoLoad?: boolean;
}

interface UseModelDirReturn {
  /** 模型目录路径 */
  modelDir: string;
  /** 是否正在加载 */
  loading: boolean;
  /** 错误信息 */
  error: string | null;
  /** 更新模型目录 */
  setModelDir: (path: string) => Promise<void>;
  /** 重新加载配置 */
  reload: () => Promise<void>;
}

/**
 * 获取和管理模型目录配置的 Hook
 */
export function useModelDir(options: UseModelDirOptions = {}): UseModelDirReturn {
  const { autoLoad = true } = options;

  const [modelDir, setModelDirState] = useState<string>('~/sd-webui/models');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 从配置中加载模型目录
   */
  const loadModelDir = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const settings = await settingsApi.getSettings();
      const path = settings['paths.modelDir'] || '~/sd-webui/models';
      setModelDirState(path);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || '加载配置失败';
      setError(errorMessage);
      console.error('[useModelDir] 加载失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * 更新模型目录配置
   */
  const updateModelDir = useCallback(
    async (path: string) => {
      try {
        setLoading(true);
        setError(null);
        await settingsApi.saveSettings({
          'paths.modelDir': path,
        });
        setModelDirState(path);
      } catch (err: any) {
        const errorMessage = err.response?.data?.error || '保存配置失败';
        setError(errorMessage);
        console.error('[useModelDir] 保存失败:', err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // 自动加载
  useEffect(() => {
    if (autoLoad) {
      loadModelDir();
    }
  }, [autoLoad, loadModelDir]);

  return {
    modelDir,
    loading,
    error,
    setModelDir: updateModelDir,
    reload: loadModelDir,
  };
}
