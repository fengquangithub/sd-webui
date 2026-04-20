import { WebSocketConnectionManager } from './connectionManager';
import { EventBus } from './eventBus';

let connectionManager: WebSocketConnectionManager | null = null;
let eventBusInstance: EventBus | null = null;

// 导出 websocketService 对象以兼容旧代码
export const websocketService = {
  broadcast: (event: string, data?: any) => {
    if (eventBusInstance) {
      // 使用事件总线发布消息
      eventBusInstance.publish(event, data);
    } else {
      // 调试信息
      // console.log('[WS] No WebSocket server available, cannot broadcast:', event);
    }
  },
};

/**
 * 初始化 WebSocket 服务
 */
export function initializeWebSocket(): { connectionManager: WebSocketConnectionManager; eventBus: EventBus } | null {
  try {
    connectionManager = new WebSocketConnectionManager();
    eventBusInstance = new EventBus(connectionManager);
    return { connectionManager, eventBus: eventBusInstance };
  } catch (error) {
    console.error('Failed to initialize WebSocket:', error);
    return null;
  }
}

/**
 * 获取事件总线实例
 */
export function getEventBus(): EventBus | null {
  return eventBusInstance;
}

/**
 * 关闭 WebSocket 服务
 */
export function closeWebSocket() {
  if (connectionManager) {
    connectionManager.close();
    connectionManager = null;
    eventBusInstance = null;
  }
}
