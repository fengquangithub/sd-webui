import { useState, useCallback } from 'react';

import { settingsApi, type ScanResult, type ModelInfo } from '../api/settingsApi';

interface UseSettingsReturn {
  // 模型相关
  availableModels: ModelInfo[];
  loadingModels: boolean;
  errorModels: string | null;
  scanModelDirectory: (directory: string) => Promise<ScanResult>;

  // LoRA 相关
  availableLoraModels: ModelInfo[];
  loadingLoraModels: boolean;
  errorLoraModels: string | null;
  scanLoraDirectory: (directory: string) => Promise<ScanResult>;

  // 通用
  saving: boolean;
  saveSettings: (settings: Record<string, string>) => Promise<void>;
}

/**
 * 设置管理 Hook
 */
export function useSettings(): UseSettingsReturn {
  // 模型状态
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [errorModels, setErrorModels] = useState<string | null>(null);

  // LoRA 状态
  const [availableLoraModels, setAvailableLoraModels] = useState<ModelInfo[]>([]);
  const [loadingLoraModels, setLoadingLoraModels] = useState(false);
  const [errorLoraModels, setErrorLoraModels] = useState<string | null>(null);

  // 保存状态
  const [saving, setSaving] = useState(false);

  /**
   * 扫描模型目录
   */
  const scanModelDirectory = useCallback(async (directory: string): Promise<ScanResult> => {
    try {
      setLoadingModels(true);
      setErrorModels(null);
      const result = await settingsApi.scanModelDirectory(directory);
      // 从结果中提取模型列表
      const allModels = [...result.newModels, ...result.existingModels];
      setAvailableModels(allModels);
      return result;
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || '扫描失败';
      setErrorModels(errorMessage);
      throw error;
    } finally {
      setLoadingModels(false);
    }
  }, []);

  /**
   * 扫描 LoRA 目录
   */
  const scanLoraDirectory = useCallback(async (directory: string): Promise<ScanResult> => {
    try {
      setLoadingLoraModels(true);
      setErrorLoraModels(null);
      const result = await settingsApi.scanLoraDirectory(directory);
      const allModels = [...result.newModels, ...result.existingModels];
      setAvailableLoraModels(allModels);
      return result;
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || '扫描失败';
      setErrorLoraModels(errorMessage);
      throw error;
    } finally {
      setLoadingLoraModels(false);
    }
  }, []);

  /**
   * 保存设置
   */
  const saveSettings = useCallback(async (settings: Record<string, string>) => {
    try {
      setSaving(true);
      await settingsApi.saveSettings(settings);
    } catch (error: any) {
      throw new Error(error.response?.data?.error || '保存失败');
    } finally {
      setSaving(false);
    }
  }, []);

  return {
    availableModels,
    loadingModels,
    errorModels,
    scanModelDirectory,
    availableLoraModels,
    loadingLoraModels,
    errorLoraModels,
    scanLoraDirectory,
    saving,
    saveSettings,
  };
}
