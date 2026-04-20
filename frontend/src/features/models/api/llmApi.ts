import axios from 'axios';

const API_BASE = '/api/v1';

/**
 * LLM 模型接口
 */
export interface LlmModel {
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
 * LLM 扫描结果
 */
export interface LlmScanResult {
  scanned: number;
  newModels: LlmModel[];
  existingModels: LlmModel[];
  removedModels: string[];
}

/**
 * LLM API
 */
export const llmApi = {
  /**
   * 获取所有 LLM 模型列表
   */
  async getLlmModels(): Promise<LlmModel[]> {
    const response = await axios.get(`${API_BASE}/llm/models`);
    return response.data.data || [];
  },

  /**
   * 扫描 LLM 模型目录
   */
  async scanLlmModels(directory: string): Promise<LlmScanResult> {
    const response = await axios.post(`${API_BASE}/llm/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 删除 LLM 模型记录
   */
  async deleteLlmModel(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/llm/models/${id}`);
  },
};
