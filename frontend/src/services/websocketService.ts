interface ClientMessage {
  type: string;
  payload?: any;
  channels?: string[];
}
interface ServerMessage {
  type: string;
  payload?: any;
  data?: any;
}
interface ProgressData {
  progress: number;
  currentStep: number;
  totalSteps: number;
  eta?: number;
}

type MessageHandler = (data: any) => void;

interface WebSocketServiceConfig {
  /** WebSocket 地址 */
  url: string;
  /** 自动重连 */
  autoReconnect?: boolean;
  /** 重连间隔 (ms) */
  reconnectInterval?: number;
  /** 最大重连次数 */
  maxReconnectAttempts?: number;
  /** 心跳间隔 (ms) */
  heartbeatInterval?: number;
  /** 心跳超时时间 (ms) */
  heartbeatTimeout?: number;
}

/**
 * WebSocket 服务类
 */
export class WebSocketService {
  private ws: WebSocket | null = null;
  private config: WebSocketServiceConfig;
  private handlers: Map<string, Set<MessageHandler>> = new Map();
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isManualClose = false;
  private heartbeatInterval?: ReturnType<typeof setInterval>;
  private heartbeatTimeout?: ReturnType<typeof setTimeout>;
  private lastPongTime: number = 0;

  constructor(config: WebSocketServiceConfig) {
    this.config = {
      url: config.url || 'ws://localhost:7860/ws',
      autoReconnect: config.autoReconnect !== false,
      reconnectInterval: config.reconnectInterval || 3000,
      maxReconnectAttempts: config.maxReconnectAttempts || 5,
      heartbeatInterval: config.heartbeatInterval || 30000, // 30 秒
      heartbeatTimeout: config.heartbeatTimeout || 60000, // 60 秒
    };
  }

  /**
   * 连接 WebSocket
   */
  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.log('[WS] Already connected');
      return;
    }

    this.isManualClose = false;

    try {
      this.ws = new WebSocket(this.config.url);

      this.ws.onopen = () => {
        console.log('[WS] Connected');
        this.reconnectAttempts = 0;
        this.lastPongTime = Date.now();
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const message: ServerMessage = JSON.parse(event.data);

          // 处理 pong 响应
          if (message.type === 'pong') {
            this.lastPongTime = Date.now();
            console.log('[WS] Heartbeat pong received');
            return;
          }

          this.handleMessage(message);
        } catch (error) {
          console.error('[WS] Failed to parse message:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.error('[WS] Error:', error);
      };

      this.ws.onclose = () => {
        console.log('[WS] Disconnected');
        this.stopHeartbeat();
        if (!this.isManualClose && this.config.autoReconnect) {
          this.scheduleReconnect();
        }
      };
    } catch (error) {
      console.error('[WS] Failed to connect:', error);
      if (this.config.autoReconnect) {
        this.scheduleReconnect();
      }
    }
  }

  /**
   * 安排重连
   */
  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts!) {
      console.log('[WS] Max reconnect attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.config.reconnectInterval! * Math.pow(2, this.reconnectAttempts - 1);

    console.log(`[WS] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      // this.connect();
    }, delay);
  }

  /**
   * 启动心跳检测
   */
  private startHeartbeat() {
    this.stopHeartbeat();

    // 定期发送 ping
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        console.log('[WS] Sending heartbeat ping');
        this.send({ type: 'ping' });

        // 设置超时，如果一段时间内没有收到 pong，认为连接已断开
        this.heartbeatTimeout = setTimeout(() => {
          const timeSinceLastPong = Date.now() - this.lastPongTime;
          if (timeSinceLastPong > (this.config.heartbeatTimeout ?? 5000)) {
            console.warn('[WS] Heartbeat timeout, closing connection');
            this.ws?.close();
          }
        }, this.config.heartbeatTimeout ?? 5000);
      }
    }, this.config.heartbeatInterval ?? 1000);
  }

  /**
   * 停止心跳检测
   */
  private stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = undefined;
    }
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = undefined;
    }
  }

  /**
   * 处理接收到的消息
   */
  private handleMessage(message: ServerMessage) {
    const handlerSet = this.handlers.get(message.type);
    if (handlerSet) {
      handlerSet.forEach((handler) => {
        try {
          handler(message.data);
        } catch (error) {
          console.error('[WS] Handler error:', error);
        }
      });
    }

    // 通用处理器
    const allHandlers = this.handlers.get('*');
    if (allHandlers) {
      allHandlers.forEach((handler) => {
        try {
          handler(message);
        } catch (error) {
          console.error('[WS] Universal handler error:', error);
        }
      });
    }
  }

  /**
   * 发送消息
   */
  send(message: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('[WS] Cannot send message: not connected');
    }
  }

  /**
   * 订阅频道/事件
   */
  subscribe(type: string, handler: MessageHandler) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);

    // 如果是第一次订阅该类型，发送订阅消息
    if (this.handlers.get(type)?.size === 1 && type !== '*') {
      this.send({
        type: 'subscribe',
        channels: [type],
      });
    }

    // 返回取消订阅函数
    return () => {
      this.unsubscribe(type, handler);
    };
  }

  /**
   * 取消订阅
   */
  unsubscribe(type: string, handler: MessageHandler) {
    const handlerSet = this.handlers.get(type);
    if (handlerSet) {
      handlerSet.delete(handler);
      if (handlerSet.size === 0) {
        this.handlers.delete(type);
        // 如果没有订阅者了，发送取消订阅消息
        this.send({
          type: 'unsubscribe',
          channels: [type],
        });
      }
    }
  }

  /**
   * 清除所有订阅
   */
  clearSubscriptions() {
    this.handlers.clear();
  }

  /**
   * 断开连接
   */
  disconnect() {
    this.isManualClose = true;
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.clearSubscriptions();
  }

  /**
   * 获取连接状态
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

// 创建全局实例
let globalWebSocketService: WebSocketService | null = null;

/**
 * 获取全局 WebSocket 服务实例
 */
export function getWebSocketService(): WebSocketService {
  if (!globalWebSocketService) {
    const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:7860/ws';
    globalWebSocketService = new WebSocketService({
      url: wsUrl,
      autoReconnect: true,
      reconnectInterval: 3000,
      maxReconnectAttempts: 10,
    });
  }
  return globalWebSocketService;
}
