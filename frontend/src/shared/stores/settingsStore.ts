import { create } from 'zustand';

import type { GenerationParams } from '@/features/generation/components/ParameterPanel';

export interface SettingsState {
  settings: Record<string, string>;
  loaded: boolean;
  loading: boolean;
  error: string | null;

  // ✅ 新增: 待应用的生成参数(从 Metadata 提取)
  pendingGenerationParams: Partial<GenerationParams> | null;
}

export interface SettingsActions {
  loadSettings: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  updateSettings: (newSettings: Record<string, string>) => Promise<void>;
  getSetting: (key: string) => string | undefined;
  clearError: () => void;

  // ✅ 新增: 更新待应用的生成参数
  updatePendingGenerationParams: (params: Partial<GenerationParams> | null) => void;
}

export type SettingsStore = SettingsState & SettingsActions;

const API_BASE = '/api/v1';

/**
 * 使用 Zustand 创建全局设置 Store
 */
export const useSettingsStore = create<SettingsStore>((set, get) => ({
  // 初始状态
  settings: {},
  loaded: false,
  loading: false,
  error: null,
  pendingGenerationParams: null,

  // 加载设置
  loadSettings: async () => {
    set({ loading: true, error: null });

    try {
      const response = await fetch(`${API_BASE}/settings`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '加载设置失败');
      }

      set({
        settings: data.data || {},
        loaded: true,
        loading: false,
      });

      console.log('[SettingsStore] 设置已加载:', data.data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '加载失败';
      console.error('[SettingsStore] 加载设置失败:', error);
      set({
        loaded: true,
        loading: false,
        error: errorMessage,
      });
    }
  },

  // 更新设置
  updateSettings: async (newSettings: Record<string, string>) => {
    set({ loading: true, error: null });

    try {
      const response = await fetch(`${API_BASE}/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newSettings),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '更新设置失败');
      }

      // 更新成功后，重新加载设置
      const settings = {
        ...get().settings,
        ...newSettings,
      };

      set({
        settings,
        loaded: true,
        loading: false,
      });

      console.log('[SettingsStore] 设置已更新:', settings);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '更新失败';
      console.error('[SettingsStore] 更新设置失败:', error);
      set({
        loaded: true,
        loading: false,
        error: errorMessage,
      });
      throw error; // 重新抛出错误，让调用方处理
    }
  },

  // 刷新设置
  refreshSettings: async () => {
    await get().loadSettings();
  },

  // 获取单个设置项
  getSetting: (key: string) => {
    return get().settings[key];
  },

  // 清除错误
  clearError: () => {
    set({ error: null });
  },

  // ✅ 更新待应用的生成参数
  updatePendingGenerationParams: (params) => {
    set({ pendingGenerationParams: params });
    console.log('📋 [SettingsStore] 待应用参数已更新:', params);
  },
}));

/**
 * 初始化设置（在应用启动时调用）
 */
export const initializeSettings = async () => {
  const store = useSettingsStore.getState();
  if (!store.loaded && !store.loading) {
    await store.loadSettings();
  }
};

export default useSettingsStore;
