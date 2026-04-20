import { useState, useCallback, useEffect } from 'react';

import {
  historyApi,
  type HistoryRecord,
  type HistoryQuery,
  type Pagination,
} from '../api/historyApi';

/**
 * 历史记录 Hook
 */
export function useHistory() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });

  // 监听 WebSocket 事件
  // WebSocket 监听 - 暂时禁用
  // useWebSocket('history:deleted', handleHistoryDeleted);

  // 加载历史记录
  const fetchHistory = useCallback(async (query?: HistoryQuery) => {
    try {
      setLoading(true);
      setError(null);
      const result = await historyApi.getHistory(query);
      setRecords(result.data);
      setPagination(result.pagination);
    } catch (err: any) {
      setError(err.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 切换收藏状态
  const toggleFavorite = useCallback(async (id: number) => {
    try {
      setError(null);
      const record = await historyApi.toggleFavorite(id);
      setRecords((prev) => prev.map((r) => (r.id === id ? record : r)));
    } catch (err: any) {
      setError(err.message || '操作失败');
      throw err;
    }
  }, []);

  // 删除记录
  const deleteRecord = useCallback(async (id: number) => {
    try {
      setError(null);
      await historyApi.deleteHistory(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err: any) {
      setError(err.message || '删除失败');
      throw err;
    }
  }, []);

  // 批量删除
  const batchDelete = useCallback(async (ids: number[]) => {
    try {
      setError(null);
      const result = await historyApi.batchDelete(ids);
      setRecords((prev) => prev.filter((r) => !ids.includes(r.id)));
      return result.deletedCount;
    } catch (err: any) {
      setError(err.message || '批量删除失败');
      throw err;
    }
  }, []);

  // 评分
  const rateRecord = useCallback(async (id: number, rating: number) => {
    try {
      setError(null);
      const record = await historyApi.rate(id, rating);
      setRecords((prev) => prev.map((r) => (r.id === id ? record : r)));
    } catch (err: any) {
      setError(err.message || '评分失败');
      throw err;
    }
  }, []);

  // 更新标签
  const updateTags = useCallback(async (id: number, tags: string[]) => {
    try {
      setError(null);
      const record = await historyApi.updateTags(id, tags);
      setRecords((prev) => prev.map((r) => (r.id === id ? record : r)));
    } catch (err: any) {
      setError(err.message || '更新失败');
      throw err;
    }
  }, []);

  // 初始加载
  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return {
    records,
    loading,
    error,
    pagination,
    fetchHistory,
    toggleFavorite,
    deleteRecord,
    batchDelete,
    rateRecord,
    updateTags,
  };
}
