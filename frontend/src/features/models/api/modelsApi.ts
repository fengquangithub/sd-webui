import axios from 'axios';

const API_BASE = '/api/v1';

/**
 * 模型接口
 */
export interface Model {
  id: number;
  name: string;
  path: string;
  type: 'stable-diffusion' | 'upscale' | 'inpaint';
  architectureType?: 'separated' | 'integrated';
  vaePath?: string;
  llmPath?: string;
  isDefault: boolean;
  isActive: boolean;
  fileSize?: number;
  hash?: string;
  usageCount?: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * 扫描结果
 */
export interface ScanResult {
  scanned: number;
  newModels: Model[];
  existingModels: Model[];
  removedModels: string[];
}

/**
 * 分页参数
 */
export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/**
 * 查询参数
 */
export interface ModelsQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  type?: 'stable-diffusion' | 'upscale' | 'inpaint';
  sortBy?: 'name' | 'fileSize' | 'createdAt' | 'usageCount';
  sortOrder?: 'asc' | 'desc';
}

/**
 * 模型 API
 */
export const modelsApi = {
  /**
   * 扫描模型目录
   */
  async scanModels(directory: string): Promise<ScanResult> {
    const response = await axios.post(`${API_BASE}/models/scan`, { directory });
    return response.data.data;
  },

  /**
   * 获取模型列表
   */
  async getModels(query?: ModelsQuery): Promise<{ data: Model[]; pagination: Pagination }> {
    const params = new URLSearchParams();
    if (query?.page) {
      params.append('page', String(query.page));
    }
    if (query?.pageSize) {
      params.append('pageSize', String(query.pageSize));
    }
    if (query?.search) {
      params.append('search', query.search);
    }
    if (query?.type) {
      params.append('type', query.type);
    }
    if (query?.sortBy) {
      params.append('sortBy', query.sortBy);
    }
    if (query?.sortOrder) {
      params.append('sortOrder', query.sortOrder);
    }

    const response = await axios.get(`${API_BASE}/models?${params.toString()}`);
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },

  /**
   * 获取模型详情
   */
  async getModel(id: number): Promise<Model> {
    const response = await axios.get(`${API_BASE}/models/${id}`);
    return response.data.data;
  },

  /**
   * 加载模型
   */
  async loadModel(modelId: number): Promise<void> {
    await axios.post(`${API_BASE}/models/load`, { modelId });
  },

  /**
   * 卸载模型
   */
  async unloadModel(modelId: number): Promise<void> {
    await axios.post(`${API_BASE}/models/unload`, { modelId });
  },

  /**
   * 设置默认模型
   */
  async setDefaultModel(modelId: number): Promise<void> {
    await axios.post(`${API_BASE}/models/default`, { modelId });
  },

  /**
   * 删除模型
   */
  async deleteModel(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/models/${id}`);
  },

  /**
   * 更新模型元数据
   */
  async updateMetadata(
    id: number,
    metadata: { description?: string; metadata?: Record<string, unknown> },
  ): Promise<Model> {
    const response = await axios.put(`${API_BASE}/models/${id}/metadata`, metadata);
    return response.data.data;
  },

  /**
   * 更新模型架构类型
   */
  async updateArchitectureType(
    id: number,
    architectureType: 'separated' | 'integrated',
  ): Promise<Model> {
    const response = await axios.patch(`${API_BASE}/models/${id}/architecture`, {
      architectureType,
    });
    return response.data.data;
  },

  /**
   * 更新分离模型的 VAE 和 LLM 配置
   */
  async updateModelConfig(
    id: number,
    config: { vaePath?: string; llmPath?: string },
  ): Promise<Model> {
    const response = await axios.patch(`${API_BASE}/models/${id}/config`, config);
    return response.data.data;
  },
};
