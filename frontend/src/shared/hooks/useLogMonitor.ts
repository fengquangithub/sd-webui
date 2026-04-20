import { useState, useEffect, useCallback } from 'react';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  data?: any;
}

interface UseLogMonitorOptions {
  autoConnect?: boolean;
  maxLogs?: number;
  taskId?: string;
}

interface UseLogMonitorReturn {
  logs: LogEntry[];
  clearLogs: () => void;
  pause: () => void;
  resume: () => void;
  isPaused: boolean;
  connectionStatus: 'connected' | 'disconnected' | 'reconnecting';
}

export function useLogMonitor(options: UseLogMonitorOptions = {}): UseLogMonitorReturn {
  const { autoConnect = true, maxLogs = 1000, taskId } = options;

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'connected' | 'disconnected' | 'reconnecting'
  >('disconnected');

  // 清空日志
  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  // 暂停/恢复
  const pause = useCallback(() => setIsPaused(true), []);
  const resume = useCallback(() => setIsPaused(false), []);

  // SSE连接 - 只在挂载时执行一次
  useEffect(() => {
    if (!autoConnect) {
      return;
    }

    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    // 先获取历史日志
    const fetchRecentLogs = async () => {
      try {
        let logs: LogEntry[] = [];

        // 如果指定了 taskId，从任务日志接口获取
        if (taskId) {
          const response = await fetch(`/api/v1/queue/task/${taskId}/logs?pageSize=500`);
          const result = await response.json();
          if (result.success && result.data.logs) {
            logs = result.data.logs;
          }
        } else {
          // 否则从系统日志接口获取
          const response = await fetch(`/api/v1/logs/recent?count=${maxLogs}`);
          const result = await response.json();
          if (result.success && result.data.logs) {
            logs = result.data.logs;
          }
        }

        setLogs(logs);
      } catch (error) {
        console.error('[LogMonitor] Failed to fetch recent logs:', error);
      }
    };

    fetchRecentLogs();

    const connectSSE = () => {
      setConnectionStatus('reconnecting');

      eventSource = new EventSource('/api/v1/logs/sse');

      eventSource.onopen = () => {
        setConnectionStatus('connected');
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
      };

      // 监听命名事件 'log'
      eventSource.addEventListener('log', (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'log') {
            if (isPaused) {
              return;
            }

            // 如果指定了taskId，只处理匹配的日志
            if (taskId && data.data.taskId && data.data.taskId !== taskId) {
              return;
            }

            setLogs((prevLogs) => {
              const newLogs = [...prevLogs, data.data];
              if (newLogs.length > maxLogs) {
                return newLogs.slice(newLogs.length - maxLogs);
              }
              return newLogs;
            });
          }
        } catch (error) {
          console.error('[LogMonitor] Failed to parse SSE message:', error);
        }
      });

      // 监听心跳事件
      eventSource.addEventListener('heartbeat', (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'heartbeat') {
            // 心跳用于保持连接活跃，不需要处理
            console.debug('[LogMonitor] Heartbeat received');
          }
        } catch (error) {
          // 忽略心跳解析错误
        }
      });

      eventSource.onerror = () => {
        setConnectionStatus('disconnected');

        // 自动重连（3秒后）
        if (!reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            if (eventSource) {
              eventSource.close();
            }
            connectSSE();
          }, 3000);
        }
      };;
    };;

    connectSSE();

    // 清理函数
    return () => {
      if (eventSource) {
        eventSource.close();
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
    };
  }, [autoConnect, maxLogs, taskId, isPaused]);

  return {
    logs,
    clearLogs,
    pause,
    resume,
    isPaused,
    connectionStatus,
  };
}
