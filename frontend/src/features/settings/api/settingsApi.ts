import axios from 'axios';

const API_BASE = '/api/v1';

export interface ModelInfo {
  id: number;
  name: string;
  path: string;
  type?: 'stable-diffusion' | 'lora' | 'inpaint' | 'upscale';
  fileSize?: number;
  hash?: string;
}

export interface ScanResult {
  scanned: number;
  newModels: ModelInfo[];
  existingModels: ModelInfo[];
  removedModels: string[];
}

/**
 * 设置管理 API
 */
export const settingsApi = {
  /**
   * 扫描模型目录
   * @param directory 模型目录路径
   * @returns 扫描结果
   */
  async scanModelDirectory(directory: string): Promise<ScanResult> {
    const response = await axios.post(`${API_BASE}/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 扫描 LoRA 模型目录
   * @param directory LoRA 模型目录路径
   * @returns 扫描结果
   */
  async scanLoraDirectory(directory: string): Promise<ScanResult> {
    const response = await axios.post(`${API_BASE}/lora/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 获取所有模型列表
   * @returns 模型列表
   */
  async getModelsList(): Promise<ModelInfo[]> {
    const response = await axios.get(`${API_BASE}/models`);
    return response.data.data;
  },

  /**
   * 保存设置
   * @param settings 设置对象
   */
  async saveSettings(settings: Record<string, string>): Promise<void> {
    await axios.put(`${API_BASE}/settings`, settings);
  },

  /**
   * 获取所有设置
   * @returns 设置对象
   */
  async getSettings(): Promise<Record<string, string>> {
    const response = await axios.get(`${API_BASE}/settings`);
    return response.data.data;
  },
};
