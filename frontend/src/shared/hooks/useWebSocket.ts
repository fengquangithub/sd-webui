import { useEffect, useCallback, useRef, useState } from 'react';

import { getWebSocketService, type WebSocketService } from '../../services/websocketService';

interface UseWebSocketOptions {
  /** 是否自动连接 */
  autoConnect?: boolean;
  /** 要订阅的事件类型 */
  subscribeTo?: string[];
}

interface UseWebSocketReturn {
  /** 是否已连接 */
  isConnected: boolean;
  /** 发送消息 */
  send: (message: any) => void;
  /** 订阅事件 */
  subscribe: (type: string, handler: (data: any) => void) => () => void;
  /** 取消订阅 */
  unsubscribe: (type: string, handler: (data: any) => void) => void;
  /** 手动连接 */
  connect: () => void;
  /** 断开连接 */
  disconnect: () => void;
}

/**
 * WebSocket Hook
 *
 * @example
 * ```tsx
 * const { isConnected, subscribe, send } = useWebSocket({
 *   autoConnect: true,
 *   subscribeTo: ['progress', 'queue:update']
 * });
 *
 * // 订阅进度事件
 * useEffect(() => {
 *   return subscribe('progress', (data) => {
 *     console.log('Progress:', data);
 *   });
 * }, [subscribe]);
 * ```
 */
export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
  const { autoConnect = true, subscribeTo = [] } = options;
  const wsRef = useRef<WebSocketService | null>(null);
  const handlersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());
  const [isConnected, setIsConnected] = useState(false);

  // 获取或创建 WebSocket 服务实例 (单例模式，渲染时访问是安全的)
  if (!wsRef.current) {
    wsRef.current = getWebSocketService();
    // 初始化连接状态
    setIsConnected(wsRef.current.isConnected());
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps,react-hooks/refs
  const ws = wsRef.current!;

  // 连接
  const connect = useCallback(() => {
    ws.connect();
  }, [ws]);

  // 断开
  const disconnect = useCallback(() => {
    ws.disconnect();
  }, [ws]);

  // 发送消息
  const send = useCallback(
    (message: any) => {
      ws.send(message);
    },
    [ws],
  );

  // 订阅事件
  const subscribe = useCallback(
    (type: string, handler: (data: any) => void) => {
      // 保存处理器引用
      if (!handlersRef.current.has(type)) {
        handlersRef.current.set(type, new Set());
      }
      handlersRef.current.get(type)!.add(handler);

      // 订阅到 WebSocket 服务
      const unsubscribe = ws.subscribe(type, handler);

      // 返回取消订阅函数
      return () => {
        unsubscribe();
      };
    },
    [ws],
  );

  // 取消订阅
  const unsubscribe = useCallback(
    (type: string, handler: (data: any) => void) => {
      ws.unsubscribe(type, handler);
    },
    [ws],
  );

  // 自动连接和订阅
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    // 订阅指定的事件类型
    const unsubscribers: (() => void)[] = [];
    subscribeTo.forEach((type) => {
      const unsub = subscribe(type, () => {}); // 空处理器，保持订阅
      unsubscribers.push(unsub);
    });

    return () => {
      unsubscribers.forEach((unsub) => unsub());
      if (!autoConnect) {
        disconnect();
      }
    };
  }, [autoConnect, connect, disconnect, subscribe, subscribeTo]);

  // 监听连接状态变化
  useEffect(() => {
    const updateStatus = () => {
      setIsConnected(ws.isConnected());
    };

    updateStatus();
    const interval = setInterval(updateStatus, 1000);

    return () => clearInterval(interval);
  }, [ws]);

  return {
    isConnected,
    send,
    subscribe,
    unsubscribe,
    connect,
    disconnect,
  };
}
