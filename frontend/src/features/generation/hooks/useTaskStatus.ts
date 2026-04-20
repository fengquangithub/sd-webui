/**
 * 任务状态 SSE Hook
 *
 * 使用 Server-Sent Events 实时获取任务状态更新
 * 替代传统的轮询方式，减少请求数量，提高实时性
 */

import { useState, useEffect, useRef, useCallback } from 'react';

export interface TaskStatusData {
  taskId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  phase?: string;
  phaseMessage?: string;
  prompt?: string;
  outputImages?: Array<{ path: string }>;
  outputVideoPath?: string; // 视频输出路径
  generationTime?: number; // 生成耗时
  errorMessage?: string;
  metadata?: any;
  createdAt?: string;
  completedAt?: string;
}

interface UseTaskStatusOptions {
  /** 是否启用 */
  enabled?: boolean;
  /** 任务ID */
  taskId?: string | null;
  /** 状态更新回调 */
  onStatusUpdate?: (data: TaskStatusData) => void;
  /** 任务完成回调 */
  onComplete?: (data: TaskStatusData) => void;
  /** 任务失败回调 */
  onError?: (error: string) => void;
}

interface UseTaskStatusReturn {
  /** 当前任务状态数据 */
  statusData: TaskStatusData | null;
  /** SSE连接状态 */
  isConnected: boolean;
  /** 最后更新时间 */
  lastUpdateTime: number | null;
  /** 手动断开连接 */
  disconnect: () => void;
}

/**
 * 使用SSE监听任务状态
 */
export function useTaskStatus({
  enabled = false,
  taskId,
  onStatusUpdate,
  onComplete,
  onError,
}: UseTaskStatusOptions): UseTaskStatusReturn {
  const [statusData, setStatusData] = useState<TaskStatusData | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState<number | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTaskIdRef = useRef<string | null>(null);

  // 使用 ref 存储回调，避免每次渲染都创建新的 connect 函数
  const callbacksRef = useRef({ onStatusUpdate, onComplete, onError });

  useEffect(() => {
    callbacksRef.current = { onStatusUpdate, onComplete, onError };
  }, [onStatusUpdate, onComplete, onError]);

  /**
   * 建立SSE连接
   */
  const connect = useCallback(() => {
    if (!enabled || !taskId) {
      return;
    }

    // 如果已经连接到同一个taskId，不要重复连接
    if (eventSourceRef.current && currentTaskIdRef.current === taskId) {
      console.log('[useTaskStatus] ⚠️ 已存在相同taskId的连接，跳过');
      return;
    }

    // 如果已有连接，先关闭
    if (eventSourceRef.current) {
      console.log('[useTaskStatus] 🔄 关闭旧连接，准备建立新连接');
      eventSourceRef.current.close();
    }

    console.log('[useTaskStatus] 📡 建立状态SSE连接:', taskId);
    currentTaskIdRef.current = taskId;

    const eventSource = new EventSource(`/api/v1/generate/task-status/${taskId}/sse`);
    eventSourceRef.current = eventSource;

    // 连接打开
    eventSource.onopen = () => {
      console.log('[useTaskStatus] ✅ 状态SSE连接已建立');
      setIsConnected(true);
    };

    // 接收消息
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('[useTaskStatus] 📨 收到状态消息:', data.type);

        const { onStatusUpdate: onUpdate, onComplete: onComp, onError: onErr } = callbacksRef.current;

        switch (data.type) {
          case 'connected':
            console.log('[useTaskStatus] 🎉 状态SSE连接确认');
            break;

          case 'status_update': {
            // 更新任务状态
            const taskData: TaskStatusData = {
              taskId: data.taskId,
              status: data.status,
              progress: data.progress,
              phase: data.phase,
              phaseMessage: data.phaseMessage,
              prompt: data.prompt,
              outputImages: data.outputImages,
              errorMessage: data.errorMessage,
              metadata: data.metadata,
              createdAt: data.createdAt,
              completedAt: data.completedAt,
            };

            setStatusData(taskData);
            setLastUpdateTime(data.timestamp);

            // 调用回调
            onUpdate?.(taskData);

            console.log('[useTaskStatus] 📊 状态已更新:', {
              status: taskData.status,
              progress: taskData.progress,
              phase: taskData.phase,
            });
            break;
          }

          case 'task_completed': {
            console.log('[useTaskStatus] ✅ 任务完成，关闭状态SSE连接');

            const taskData: TaskStatusData = {
              taskId: data.taskId,
              status: data.status,
              progress: data.progress,
              outputImages: data.outputImages,
            };

            setStatusData(taskData);
            onComp?.(taskData);

            eventSource.close();
            setIsConnected(false);
            break;
          }

          case 'task_not_found': {
            console.warn('[useTaskStatus] ⚠️ 任务不存在:', data.taskId);
            onErr?.(data.message || '任务不存在');
            eventSource.close();
            setIsConnected(false);
            break;
          }

          case 'heartbeat': {
            // 心跳包，仅用于保持连接活跃，不需要处理
            console.log('[useTaskStatus] 💓 收到心跳包');
            break;
          }

          default:
            console.warn('[useTaskStatus] ⚠️ 未知消息类型:', data.type);
        }
      } catch (error) {
        console.error('[useTaskStatus] ❌ 解析消息失败:', error);
      }
    };

    // 错误处理
    eventSource.onerror = (error) => {
      console.error('[useTaskStatus] ❌ 状态SSE连接错误:', error);

      // 检查连接状态
      if (eventSource.readyState === EventSource.CLOSED) {
        console.log('[useTaskStatus] 🔌 状态SSE连接已关闭');
        setIsConnected(false);

        // 如果任务还在进行中，尝试重连（最多重试10次，递增延迟）
        if (taskId && enabled) {
          let retryCount = 0;
          const maxRetries = 10; // ✅ 增加重试次数到10次

          const attemptReconnect = () => {
            if (retryCount < maxRetries) {
              retryCount++;
              const delay = Math.min(2000 * retryCount, 30000); // 最大延迟30秒
              console.log(`[useTaskStatus] 🔄 尝试重连 (${retryCount}/${maxRetries})，${delay}ms后...`);

              reconnectTimeoutRef.current = setTimeout(() => {
                connect();
              }, delay);
            } else {
              console.warn('[useTaskStatus] ⚠️ 达到最大重试次数，停止重连');
              callbacksRef.current.onError?.('连接失败，请刷新页面重试');
            }
          };

          attemptReconnect();
        }
      }
    };
  }, [enabled, taskId]);

  /**
   * 断开连接
   */
  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      console.log('[useTaskStatus] 🔌 主动断开状态SSE连接');
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    currentTaskIdRef.current = null;
    setIsConnected(false);
  }, []);

  // 当taskId或enabled变化时，重新建立连接
  useEffect(() => {
    console.log('[useTaskStatus] 🔄 useEffect触发:', { enabled, taskId });

    if (enabled && taskId) {
      console.log('[useTaskStatus] ✅ 条件满足，调用connect');
      connect();
    } else {
      console.log('[useTaskStatus] ❌ 条件不满足，调用disconnect');
      disconnect();
    }

    // 清理函数 - 组件卸载或taskId改变时断开连接
    return () => {
      console.log('[useTaskStatus] 🧹 清理函数执行');
      if (eventSourceRef.current) {
        console.log('[useTaskStatus] 🔄 taskId改变，断开旧连接');
        eventSourceRef.current.close();
        eventSourceRef.current = null;
        currentTaskIdRef.current = null;
      }
    };
  }, [enabled, taskId]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    statusData,
    isConnected,
    lastUpdateTime,
    disconnect,
  };
}
