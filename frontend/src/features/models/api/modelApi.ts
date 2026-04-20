import axios from 'axios';

const API_BASE = '/api/v1';

/**
 * 更新模型配置参数
 */
export interface UpdateModelConfigParams {
  vaePath?: string;
  taePath?: string; // TAE (TAESD) 路径
  llmPath?: string;
}

/**
 * 模型 API
 */
export const modelApi = {
  /**
   * 更新分离模型的 VAE 和 LLM 配置
   */
  async updateModelConfig(modelId: number, config: UpdateModelConfigParams): Promise<any> {
    // 过滤掉空字符串，转换为 undefined
    const filteredConfig: UpdateModelConfigParams = {};
    if (config.vaePath !== undefined && config.vaePath !== '') {
      filteredConfig.vaePath = config.vaePath;
    }
    if (config.taePath !== undefined && config.taePath !== '') {
      filteredConfig.taePath = config.taePath;
    }
    if (config.llmPath !== undefined && config.llmPath !== '') {
      filteredConfig.llmPath = config.llmPath;
    }

    const response = await axios.patch(`${API_BASE}/models/${modelId}/config`, filteredConfig);
    return response.data.data;
  },

  /**
   * 更新模型架构类型
   */
  async updateArchitectureType(
    modelId: number,
    architectureType: 'separated' | 'integrated',
  ): Promise<any> {
    const response = await axios.patch(`${API_BASE}/models/${modelId}/architecture`, {
      architectureType,
    });
    return response.data.data;
  },
};
