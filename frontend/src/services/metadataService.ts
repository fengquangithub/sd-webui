import axios from 'axios';

const API_BASE = '/api/v1';

export interface ImageMetadata {
  prompt?: string;
  negativePrompt?: string;
  steps?: number;
  cfgScale?: number;
  guidance?: number;
  eta?: number | string; // 可能是 inf
  seed?: number;
  width?: number;
  height?: number;
  sampler?: string;
  modelHash?: string;
  modelName?: string;
  rng?: string;
  textEncoder?: string;
  unetModel?: string;
  vaeModel?: string;
  vaeHash?: string;
  clipSkip?: number;
  version?: string;
  loraHashes?: Record<string, string>;
  loraWeights?: Record<string, number>;
  createdAt?: string;
}

export const metadataService = {
  /**
   * 从上传的图像提取元数据
   */
  async extractFromImage(file: File): Promise<ImageMetadata> {
    const formData = new FormData();
    formData.append('image', file);

    const response = await axios.post(`${API_BASE}/metadata/extract`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data.data;
  },

  /**
   * 获取历史任务的图像元数据
   */
  async getHistoryMetadata(taskId: string): Promise<ImageMetadata> {
    const response = await axios.get(`${API_BASE}/metadata/history/${taskId}`);
    return response.data.data;
  },

  /**
   * 批量扫描目录
   */
  async batchScan(directory: string): Promise<Array<{ imagePath: string; metadata: ImageMetadata }>> {
    const response = await axios.post(`${API_BASE}/metadata/batch-scan`, {
      directory,
    });
    return response.data.data;
  },
};
