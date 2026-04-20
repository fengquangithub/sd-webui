/**
 * 预览功能 Hook
 *
 * 提供实时预览功能的SSE连接管理
 */

import { useState, useEffect, useRef, useCallback } from 'react';

interface UsePreviewOptions {
  /** 是否启用预览 */
  enabled?: boolean;
  /** 任务ID */
  taskId?: string | null;
}

interface UsePreviewReturn {
  /** 预览图片URL */
  previewUrl: string | null;
  /** SSE连接状态 */
  isConnected: boolean;
  /** 最后更新时间 */
  lastUpdateTime: number | null;
  /** 手动断开连接 */
  disconnect: () => void;
}

/**
 * 使用预览功能
 */
export function usePreview({ enabled = false, taskId }: UsePreviewOptions): UsePreviewReturn {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState<number | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTaskIdRef = useRef<string | null>(null); // ✅ 记录当前连接的taskId

  /**
   * 建立SSE连接
   */
  const connect = useCallback(() => {
    if (!enabled || !taskId) {
      return;
    }

    // ✅ 如果已经连接到同一个taskId，不要重复连接
    if (eventSourceRef.current && currentTaskIdRef.current === taskId) {
      console.log('[usePreview] ⚠️ 已存在相同taskId的连接，跳过');
      return;
    }

    // 如果已有连接，先关闭
    if (eventSourceRef.current) {
      console.log('[usePreview] 🔄 关闭旧连接，准备建立新连接');
      eventSourceRef.current.close();
    }

    console.log('[usePreview] 📡 建立SSE连接:', taskId);
    currentTaskIdRef.current = taskId; // ✅ 记录当前taskId

    const eventSource = new EventSource(`/api/v1/generate/preview/${taskId}`);
    eventSourceRef.current = eventSource;

    // 连接打开
    eventSource.onopen = () => {
      console.log('[usePreview] ✅ SSE连接已建立');
      setIsConnected(true);
    };

    // 接收消息
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('[usePreview] 📨 收到消息:', data.type);

        switch (data.type) {
          case 'connected':
            console.log('[usePreview] 🎉 SSE连接确认');
            break;

          case 'preview_update': {
            // 更新预览图片URL，添加时间戳避免缓存
            const urlWithTimestamp = `${data.previewUrl}?t=${Date.now()}`;
            setPreviewUrl(urlWithTimestamp);
            setLastUpdateTime(data.timestamp);
            console.log('[usePreview] 🖼️ 预览图片已更新:', urlWithTimestamp);
            break;
          }

          case 'task_completed':
            console.log('[usePreview] ✅ 任务完成，关闭SSE连接并清空预览');
            eventSource.close();
            setIsConnected(false);
            setPreviewUrl(null); // ✅ 清空预览图，让页面切换到完整结果
            break;

          case 'connection_closed':
            console.log('[usePreview] 🔌 连接已关闭');
            eventSource.close();
            setIsConnected(false);
            break;

          default:
            console.warn('[usePreview] ⚠️ 未知消息类型:', data.type);
        }
      } catch (error) {
        console.error('[usePreview] ❌ 解析消息失败:', error);
      }
    };

    // 错误处理
    eventSource.onerror = (error) => {
      console.error('[usePreview] ❌ SSE连接错误:', error);

      // 检查连接状态
      if (eventSource.readyState === EventSource.CLOSED) {
        console.log('[usePreview] 🔌 SSE连接已关闭');
        setIsConnected(false);

        // 如果任务还在进行中，尝试重连（最多重试3次）
        if (taskId && enabled) {
          let retryCount = 0;
          const maxRetries = 3;

          const attemptReconnect = () => {
            if (retryCount < maxRetries) {
              retryCount++;
              console.log(`[usePreview] 🔄 尝试重连 (${retryCount}/${maxRetries})...`);

              reconnectTimeoutRef.current = setTimeout(() => {
                connect();
              }, 2000 * retryCount); // 递增延迟
            } else {
              console.warn('[usePreview] ⚠️ 达到最大重试次数，停止重连');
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
      console.log('[usePreview] 🔌 主动断开SSE连接');
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    currentTaskIdRef.current = null; // ✅ 清除记录的taskId
    setIsConnected(false);
    setPreviewUrl(null);
    setLastUpdateTime(null);
  }, []);

  // 当taskId或enabled变化时，重新建立连接
  useEffect(() => {
    if (enabled && taskId) {
      connect();
    } else {
      disconnect();
    }

    // 清理函数 - 组件卸载或taskId改变时断开连接
    return () => {
      // 如果taskId改变了，断开当前连接，新的effect会建立新连接
      if (eventSourceRef.current) {
        console.log('[usePreview] 🔄 taskId改变，断开旧连接');
        eventSourceRef.current.close();
        eventSourceRef.current = null;
        currentTaskIdRef.current = null;
      }
    };
  }, [enabled, taskId, connect, disconnect]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []); // ✅ 空依赖数组，只在卸载时执行

  return {
    previewUrl,
    isConnected,
    lastUpdateTime,
    disconnect,
  };
}
