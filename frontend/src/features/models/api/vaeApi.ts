import axios from 'axios';

const API_BASE = '/api/v1';

/**
 * VAE 模型接口
 */
export interface VaeModel {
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
 * VAE 扫描结果
 */
export interface VaeScanResult {
  scanned: number;
  newModels: VaeModel[];
  existingModels: VaeModel[];
  removedModels: string[];
}

/**
 * VAE API
 */
export const vaeApi = {
  /**
   * 获取所有 VAE 模型列表
   */
  async getVaeModels(): Promise<VaeModel[]> {
    const response = await axios.get(`${API_BASE}/vae/models`);
    return response.data.data || [];
  },

  /**
   * 扫描 VAE 模型目录
   */
  async scanVaeModels(directory: string): Promise<VaeScanResult> {
    const response = await axios.post(`${API_BASE}/vae/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 删除 VAE 模型记录
   */
  async deleteVaeModel(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/vae/models/${id}`);
  },
};
