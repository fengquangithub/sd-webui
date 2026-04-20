import axios from 'axios';

const API_BASE = '/api/v1';

/**
 * TAE 模型接口 (TAESD - Tiny AutoEncoder for Stable Diffusion)
 */
export interface TaeModel {
  id: number;
  name: string;
  path: string;
  format?: string;
  fileSize?: number;
  hash?: string;
  description?: string;
  metadata?: Record<string, any>;
  isActive: boolean;
  usageCount?: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * TAE 扫描结果
 */
export interface TaeScanResult {
  scanned: number;
  newModels: TaeModel[];
  existingModels: TaeModel[];
  removedModels: string[];
}

/**
 * TAE API
 */
export const taeApi = {
  /**
   * 获取所有 TAE 模型列表
   */
  async getTaeModels(): Promise<TaeModel[]> {
    const response = await axios.get(`${API_BASE}/tae/models`);
    return response.data.data || [];
  },

  /**
   * 扫描 TAE 模型目录
   */
  async scanTaeModels(directory: string): Promise<TaeScanResult> {
    const response = await axios.post(`${API_BASE}/tae/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 删除 TAE 模型记录
   */
  async deleteTaeModel(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/tae/models/${id}`);
  },
};
