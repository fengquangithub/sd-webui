import type { ClientMessage, ServerMessage } from '../../../shared/src/types/websocket';

interface ClientConnection {
  ws: any; // Hono WebSocket context
  channels: Set<string>;
  isAlive: boolean;
  id: string;
}

// 全局 WebSocket 连接管理器实例
let connectionManagerInstance: WebSocketConnectionManager | null = null;

/**
 * WebSocket 连接管理器 (基于 Hono WebSocket)
 */
export class WebSocketConnectionManager {
  private clients: Map<any, ClientConnection> = new Map();
  private heartbeatInterval?: NodeJS.Timeout;

  constructor() {
    // 心跳检测
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client, ws) => {
        if (!client.isAlive) {
          return this.terminateConnection(ws);
        }
        client.isAlive = false;
        // Hono WebSocket 使用 ping 方法
        ws.raw.ping();
      });
    }, 30000);

    console.log('✅ WebSocket connection manager initialized');

    // 保存全局实例
    connectionManagerInstance = this;
  }

  /**
   * 处理新连接
   */
  handleConnection(ws: any, clientId: string) {
    const connection: ClientConnection = {
      ws,
      channels: new Set(),
      isAlive: true,
      id: clientId,
    };

    this.clients.set(ws, connection);

    // 发送欢迎消息
    this.sendToClient(ws, {
      type: 'connected',
      timestamp: new Date().toISOString(),
    });

    console.log(`📡 Client connected (${clientId}). Total clients: ${this.clients.size}`);
  }

  /**
   * 处理客户端消息（由 app.ts 的 onMessage 调用）
   */
  handleMessage(ws: any, message: ClientMessage) {
    switch (message.type) {
      case 'subscribe':
        if (message.channels) {
          const client = this.clients.get(ws);
          if (client) {
            message.channels.forEach((channel: string) => client.channels.add(channel));
            console.log(`📡 Client subscribed to channels: ${message.channels.join(', ')}`);
          }
        }
        break;

      case 'unsubscribe':
        if (message.channels) {
          const client = this.clients.get(ws);
          if (client) {
            message.channels.forEach((channel: string) => client.channels.delete(channel));
          }
        }
        break;

      case 'ping':
        console.log('🏓 Received ping from client, sending pong');
        this.sendToClient(ws, {
          type: 'pong',
          timestamp: new Date().toISOString(),
        });
        break;
    }
  }

  /**
   * 处理连接关闭
   */
  private handleClose(ws: WebSocket) {
    this.clients.delete(ws);
    console.log(`📡 Client disconnected. Total clients: ${this.clients.size}`);
  }

  /**
   * 终止连接
   */
  private terminateConnection(ws: any) {
    ws.raw.terminate();
    this.clients.delete(ws);
  }

  /**
   * 发送消息到客户端
   */
  private sendToClient(ws: any, message: ServerMessage) {
    if (ws.readyState === 1) { // WebSocket.OPEN
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * 广播消息到指定频道的所有客户端
   */
  broadcast(channel: string, message: Omit<ServerMessage, 'timestamp'>) {
    console.log(`📡 Broadcasting to channel "${channel}"`);
    const fullMessage: ServerMessage = {
      ...message,
      timestamp: new Date().toISOString(),
    };

    let count = 0;
    this.clients.forEach((client, ws) => {
      if (ws.readyState === 1 && client.channels.has(channel)) { // WebSocket.OPEN
        this.sendToClient(ws, fullMessage);
        count++;
      }
    });

    if (count > 0) {
      console.log(`📡 Broadcast to channel "${channel}": ${count} clients`);
    }
  }

  /**
   * 广播到所有客户端 (不考虑频道)
   */
  broadcastAll(message: Omit<ServerMessage, 'timestamp'>) {
    const fullMessage: ServerMessage = {
      ...message,
      timestamp: new Date().toISOString(),
    };

    this.clients.forEach((client, ws) => {
      if (ws.readyState === 1) { // WebSocket.OPEN
        this.sendToClient(ws, fullMessage);
      }
    });
  }

  getClientCount(): number {
    return this.clients.size;
  }

  close() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    
    this.clients.forEach((_, ws) => {
      ws.close();
    });
    this.clients.clear();
    console.log('📡 WebSocket connection manager closed');
  }
}

/**
 * 获取全局 WebSocket 连接管理器实例
 */
export function getWebSocketConnectionManager(): WebSocketConnectionManager | null {
  console.log('Getting WebSocket connection manager instance');
  return connectionManagerInstance;
}
