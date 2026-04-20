/**
 * ControlNet 模型管理服务
 */

export interface ControlNetModel {
  name: string;
  path: string;
  size?: number;
  modifiedAt?: string;
}

export const controlnetService = {
  /**
   * 扫描指定目录下的 ControlNet 模型
   */
  scanModels: async (directory: string): Promise<ControlNetModel[]> => {
    const response = await fetch('/api/v1/models/controlnet/scan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ directory }),
    });

    if (!response.ok) {
      throw new Error('扫描 ControlNet 模型失败');
    }

    const data = await response.json();
    return data.data.models || [];
  },

  /**
   * 获取已注册的 ControlNet 模型列表
   */
  getModels: async (): Promise<ControlNetModel[]> => {
    const response = await fetch('/api/v1/models/controlnet/list');

    if (!response.ok) {
      throw new Error('获取 ControlNet 模型列表失败');
    }

    const data = await response.json();
    return data.data.models || [];
  },

  /**
   * 注册新的 ControlNet 模型
   */
  registerModel: async (name: string, path: string): Promise<ControlNetModel> => {
    const response = await fetch('/api/v1/models/controlnet/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name, path }),
    });

    if (!response.ok) {
      throw new Error('注册 ControlNet 模型失败');
    }

    const data = await response.json();
    return data.data.model;
  },
};
