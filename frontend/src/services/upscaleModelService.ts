import axios from 'axios';

import { UPSCALE_MODELS, type UpscaleModel } from '@/features/upscale/constants/upscaleModels';

export interface AvailableUpscaleModel extends UpscaleModel {
  isAvailable: boolean; // 本地是否已有该模型
  localPath?: string; // 本地模型文件的完整路径
  fileSize?: number | null; // 模型文件大小（字节）
}

export interface UpscaleModelFromDb {
  id: number;
  name: string;
  path: string;
  format: string | null;
  fileSize: number | null;
  hash: string | null;
  description: string | null;
  metadata: string | null;
}

interface UpscaleModelsResponse {
  success: boolean;
  data: UpscaleModelFromDb[];
}

export const upscaleModelService = {
  /**
   * 获取可用的超分模型列表（包含本地可用性状态）
   */
  async getAvailableModels(): Promise<AvailableUpscaleModel[]> {
    try {
      // 先获取本地可用模型列表（从数据库）
      const response = await axios.get<UpscaleModelsResponse>('/api/v1/upscale/models');
      const models = response.data.data;

      // 创建路径到模型信息的映射
      const pathMap = new Map<string, UpscaleModelFromDb>();
      models.forEach((model) => {
        pathMap.set(model.path, model);
      });

      // 将配置与数据库模型匹配
      const availableModels: AvailableUpscaleModel[] = UPSCALE_MODELS.map((model) => {
        const dbModel = models.find((m) => m.name === model.name || m.path.endsWith(model.fileName));
        return {
          ...model,
          isAvailable: !!dbModel,
          localPath: dbModel?.path,
          fileSize: dbModel?.fileSize,
        };
      });

      // 加载所有模型的自定义路径
      const customPathPromises = availableModels.map(async (model) => {
        try {
          const customResponse = await axios.get(`/api/v1/upscale/models/${model.id}/custom-path`);
          const customPath = customResponse.data.data.customPath;
          if (customPath) {
            model.localPath = customPath; // 使用自定义路径覆盖默认路径
            model.isAvailable = true; // ✅ 有自定义路径则标记为可用
          }
        } catch (error) {
          // 忽略自定义路径获取错误，使用默认路径
        }
        return model;
      });

      return Promise.all(customPathPromises);
    } catch (error) {
      console.error('获取超分模型列表失败:', error);
      // 如果 API 调用失败，返回所有模型标记为不可用
      return UPSCALE_MODELS.map((model) => ({
        ...model,
        isAvailable: false,
      }));
    }
  },

  /**
   * 根据缩放比例过滤模型
   */
  filterModelsByScale(models: AvailableUpscaleModel[], scale: '2x' | '4x'): AvailableUpscaleModel[] {
    return models.filter((model) => model.scale === scale);
  },

  /**
   * 根据分类过滤模型
   */
  filterModelsByCategory(
    models: AvailableUpscaleModel[],
    category: 'general' | 'anime' | 'video',
  ): AvailableUpscaleModel[] {
    return models.filter((model) => model.category === category);
  },

  /**
   * 获取自定义模型路径
   */
  async getCustomModelPath(modelId: string): Promise<string | null> {
    try {
      const response = await axios.get(`/api/v1/upscale/models/${modelId}/custom-path`);
      return response.data.data.customPath;
    } catch (error) {
      console.error('获取自定义模型路径失败:', error);
      return null;
    }
  },

  /**
   * 保存自定义模型路径
   */
  async saveCustomModelPath(modelId: string, customPath: string): Promise<boolean> {
    try {
      const response = await axios.post(`/api/v1/upscale/models/${modelId}/custom-path`, {
        customPath,
      });
      return response.data.success;
    } catch (error) {
      console.error('保存自定义模型路径失败:', error);
      return false;
    }
  },
};
