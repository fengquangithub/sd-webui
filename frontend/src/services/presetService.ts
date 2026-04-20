import axios from 'axios';

import type { Preset, PresetCreate } from '@shared/types/lora';

const API_BASE = '/api/v1';

/**
 * 预设前端服务
 * 提供预设的 API 调用封装
 */
export const presetApi = {
  /**
   * 获取预设列表
   */
  async getPresets(category?: string, search?: string): Promise<Preset[]> {
    const params: any = {};
    if (category) {
      params.category = category;
    }
    if (search) {
      params.search = search;
    }

    const response = await axios.get(`${API_BASE}/presets`, { params });
    return response.data.data || [];
  },

  /**
   * 获取单个预设详情
   */
  async getPreset(id: number): Promise<Preset> {
    const response = await axios.get(`${API_BASE}/presets/${id}`);
    return response.data.data;
  },

  /**
   * 创建预设
   */
  async createPreset(preset: PresetCreate): Promise<Preset> {
    const response = await axios.post(`${API_BASE}/presets`, preset);
    return response.data.data;
  },

  /**
   * 更新预设
   */
  async updatePreset(id: number, preset: Partial<PresetCreate>): Promise<Preset> {
    const response = await axios.put(`${API_BASE}/presets/${id}`, preset);
    return response.data.data;
  },

  /**
   * 删除预设
   */
  async deletePreset(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/presets/${id}`);
  },

  /**
   * 应用预设
   */
  async applyPreset(id: number): Promise<any> {
    const response = await axios.post(`${API_BASE}/presets/${id}/apply`);
    return response.data.data;
  },

  /**
   * 导出预设
   */
  async exportPresets(): Promise<Preset[]> {
    const response = await axios.get(`${API_BASE}/presets/export`);
    return response.data.data;
  },

  /**
   * 导入预设
   */
  async importPresets(presets: PresetCreate[]): Promise<{ importedCount: number }> {
    const response = await axios.post(`${API_BASE}/presets/import`, { presets });
    return response.data.data;
  },
};
