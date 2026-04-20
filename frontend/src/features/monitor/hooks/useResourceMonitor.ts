import { useState, useEffect, useCallback } from 'react';

import { getResources, getEngineStatus } from '../../../services/monitorService';

import type { SystemResources, EngineStatus } from '../../../types/monitor';

interface UseResourceMonitorOptions {
  pollingInterval?: number; // 轮询间隔 (ms)
  enablePolling?: boolean; // 是否启用轮询
  enableWebSocket?: boolean; // 是否启用 WebSocket
}

interface UseResourceMonitorReturn {
  resources: SystemResources | null;
  engineStatus: EngineStatus | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * 资源监控 Hook
 */
export function useResourceMonitor(
  options: UseResourceMonitorOptions = {},
): UseResourceMonitorReturn {
  const { pollingInterval = 2000, enablePolling = true, enableWebSocket = true } = options;

  const [resources, setResources] = useState<SystemResources | null>(null);
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 获取资源数据
  const fetchResources = useCallback(async () => {
    try {
      const data = await getResources();
      setResources(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch resources');
    } finally {
      setLoading(false);
    }
  }, []);

  // 获取引擎状态
  const fetchEngineStatus = useCallback(async () => {
    try {
      const data = await getEngineStatus();
      setEngineStatus(data);
    } catch (err) {
      console.error('Failed to fetch engine status:', err);
    }
  }, []);

  // 刷新数据
  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchResources(), fetchEngineStatus()]);
  }, [fetchResources, fetchEngineStatus]);

  // 初始化加载
  useEffect(() => {
    refresh();
  }, [refresh]);

  // 轮询
  useEffect(() => {
    if (!enablePolling) {return;}

    const interval = setInterval(() => {
      fetchResources();
      fetchEngineStatus();
    }, pollingInterval);

    return () => clearInterval(interval);
  }, [enablePolling, pollingInterval, fetchResources, fetchEngineStatus]);

  // WebSocket 监听 - 暂时禁用
  // useWebSocket({
  //   subscribeTo: ['system:resource'],
  //   onMessage: (data: any) => {
  //     if (enableWebSocket && data) {
  //       setResources(data as SystemResources);
  //     }
  //   },
  // });

  return {
    resources,
    engineStatus,
    loading,
    error,
    refresh,
  };
}
