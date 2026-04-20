import axios from 'axios';
import type {
  LoraModel,
  LoraPreset,
  LoraScanResult,
  LoraPresetCreate,
  LoraPresetUpdate,
} from '@shared/types/lora';

const API_BASE = '/api/v1';

/**
 * LoRA 前端服务
 * 提供 LoRA 模型和预设的 API 调用封装
 */
export const loraService = {
  // ==================== LoRA 模型相关 ====================

  /**
   * 获取所有 LoRA 模型列表
   */
  async getLoraModels(): Promise<LoraModel[]> {
    const response = await axios.get(`${API_BASE}/lora/models`);
    return response.data.data || [];
  },

  /**
   * 扫描 LoRA 模型目录
   */
  async scanLoraModels(directory: string): Promise<LoraScanResult> {
    const response = await axios.post(`${API_BASE}/lora/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 搜索 LoRA 模型
   */
  async searchLoraModels(keyword: string): Promise<LoraModel[]> {
    const response = await axios.get(`${API_BASE}/lora/models/search`, {
      params: { keyword },
    });
    return response.data.data || [];
  },

  /**
   * 删除 LoRA 模型记录
   */
  async deleteLoraModel(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/lora/models/${id}`);
  },

  /**
   * 更新 LoRA 模型的 metadata（修正触发词等）
   */
  async updateLoraMetadata(
    modelId: number,
    metadata: Partial<{ triggerWords: string[]; baseModel: string; tags: string[] }>,
  ): Promise<void> {
    const response = await axios.put(`${API_BASE}/lora/models/${modelId}/metadata`, metadata);
    return response.data;
  },

  // ==================== LoRA 预设相关 ====================

  /**
   * 获取所有 LoRA 预设列表
   */
  async getLoraPresets(category?: string): Promise<LoraPreset[]> {
    const params = category ? { category } : {};
    const response = await axios.get(`${API_BASE}/lora/presets`, { params });
    return response.data.data || [];
  },

  /**
   * 创建 LoRA 预设
   */
  async createLoraPreset(preset: LoraPresetCreate): Promise<{ id: number }> {
    const response = await axios.post(`${API_BASE}/lora/presets`, preset);
    return response.data.data;
  },

  /**
   * 更新 LoRA 预设
   */
  async updateLoraPreset(id: number, preset: LoraPresetUpdate): Promise<void> {
    await axios.put(`${API_BASE}/lora/presets/${id}`, preset);
  },

  /**
   * 删除 LoRA 预设
   */
  async deleteLoraPreset(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/lora/presets/${id}`);
  },

  /**
   * 复制 LoRA 预设
   */
  async duplicateLoraPreset(id: number, newName?: string): Promise<{ id: number }> {
    const response = await axios.post(`${API_BASE}/lora/presets/${id}/duplicate`, {
      name: newName,
    });
    return response.data.data;
  },

  /**
   * 验证 LoRA 预设
   */
  async validateLoraPreset(id: number): Promise<{ valid: boolean; errors: string[] }> {
    const response = await axios.get(`${API_BASE}/lora/presets/${id}/validate`);
    return response.data.data;
  },
};
