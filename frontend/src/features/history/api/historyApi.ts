import axios from 'axios';

const API_BASE = '/api/v1';

/**
 * 历史记录接口
 */
export interface HistoryRecord {
  id: number;
  taskId: string;
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video';
  prompt: string;
  negativePrompt?: string;
  sampler: string;
  steps: number;
  cfgScale: number;
  seed: number;
  width: number;
  height: number;
  imageUrl: string;
  thumbnailUrl?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  generationTime?: number;
  isFavorite: boolean;
  tags?: string[];
  rating?: number;
  outputPath?: string;
  outputImages?: string[];
  errorMessage?: string;
  createdAt: string;
  updatedAt?: string;
  metadata?: string;

  // 视频专属字段
  videoFrames?: number;
  fps?: number;
  endImagePath?: string;
  controlVideoPath?: string;
  outputVideoPath?: string;
  framePaths?: string[];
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
export interface HistoryQuery {
  page?: number;
  pageSize?: number;
  mode?: 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video';
  favorite?: boolean;
  search?: string;
  startDate?: string;
  endDate?: string;
  status?: 'pending' | 'running' | 'completed' | 'failed';
  sortBy?: 'createdAt' | 'generationTime' | 'rating' | 'id';
  sortOrder?: 'asc' | 'desc';
}

/**
 * 历史记录 API
 */
export const historyApi = {
  /**
   * 获取历史列表
   */
  async getHistory(
    query?: HistoryQuery,
  ): Promise<{ data: HistoryRecord[]; pagination: Pagination }> {
    const params = new URLSearchParams();
    if (query?.page) {params.append('page', String(query.page));}
    if (query?.pageSize) {params.append('pageSize', String(query.pageSize));}
    if (query?.mode) {params.append('mode', query.mode);}
    if (query?.favorite !== undefined) {params.append('favorite', String(query.favorite));}
    if (query?.search) {params.append('search', query.search);}
    if (query?.startDate) {params.append('startDate', query.startDate);}
    if (query?.endDate) {params.append('endDate', query.endDate);}
    if (query?.status) {params.append('status', query.status);}
    if (query?.sortBy) {params.append('sortBy', query.sortBy);}
    if (query?.sortOrder) {params.append('sortOrder', query.sortOrder);}

    const response = await axios.get(`${API_BASE}/history?${params.toString()}`);
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },

  /**
   * 获取历史详情
   */
  async getHistoryDetail(id: number): Promise<HistoryRecord> {
    const response = await axios.get(`${API_BASE}/history/${id}`);
    return response.data.data;
  },

  /**
   * 获取 PNG Info
   */
  async getPngInfo(
    id: number,
  ): Promise<{ parameters?: Record<string, unknown>; prompt: string; negativePrompt?: string }> {
    const response = await axios.get(`${API_BASE}/history/${id}/png-info`);
    return response.data.data;
  },

  /**
   * 删除历史记录
   */
  async deleteHistory(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/history/${id}`);
  },

  /**
   * 批量删除
   */
  async batchDelete(ids: number[]): Promise<{ deletedCount: number }> {
    const response = await axios.delete(`${API_BASE}/history/batch`, {
      data: { ids },
    });
    return response.data.data;
  },

  /**
   * 切换收藏状态
   */
  async toggleFavorite(id: number): Promise<HistoryRecord> {
    const response = await axios.post(`${API_BASE}/history/${id}/favorite`);
    return response.data.data;
  },

  /**
   * 评分
   */
  async rate(id: number, rating: number): Promise<HistoryRecord> {
    const response = await axios.post(`${API_BASE}/history/${id}/rating`, { rating });
    return response.data.data;
  },

  /**
   * 更新标签
   */
  async updateTags(id: number, tags: string[]): Promise<HistoryRecord> {
    const response = await axios.post(`${API_BASE}/history/${id}/tags`, { tags });
    return response.data.data;
  },

  /**
   * 更新历史信息
   */
  async updateHistory(
    id: number,
    data: {
      prompt?: string;
      negativePrompt?: string;
      tags?: string[];
      rating?: number;
      isFavorite?: boolean;
      metadata?: Record<string, unknown>;
    },
  ): Promise<HistoryRecord> {
    const response = await axios.put(`${API_BASE}/history/${id}`, data);
    return response.data.data;
  },
};
