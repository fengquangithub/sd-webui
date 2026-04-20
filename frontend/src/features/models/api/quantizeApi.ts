import axios from 'axios';

export interface QuantizeRequest {
  inputModelPath: string;
  outputPath?: string;
  weightType?: string;
  tensorTypeRules?: string;
  convertName?: string;
}

export interface QuantizeResponse {
  success: boolean;
  taskId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  outputPath?: string;
  error?: string;
  logs?: string[];
}

export const quantizeApi = {
  /**
   * 启动量化转换任务
   */
  async convert(params: QuantizeRequest): Promise<QuantizeResponse> {
    const response = await axios.post('/api/v1/quantize/convert', params);
    return response.data;
  },

  /**
   * 创建SSE流式连接
   */
  createStream(taskId: string): EventSource {
    return new EventSource(`/api/v1/quantize/stream/${taskId}`);
  },

  /**
   * 取消任务
   */
  async cancel(taskId: string): Promise<{ success: boolean; message: string }> {
    const response = await axios.post(`/api/v1/quantize/cancel/${taskId}`);
    return response.data;
  },
};
