import { WebSocketConnectionManager } from './connectionManager';
import type { ProgressData, QueueUpdateData, ResourceData } from '../types/websocket';

/**
 * 事件总线 - 简化广播操作
 */
export class EventBus {
  private connectionManager: WebSocketConnectionManager;

  constructor(connectionManager: WebSocketConnectionManager) {
    this.connectionManager = connectionManager;
  }

  /**
   * 发送进度更新
   */
  sendProgress(data: ProgressData) {
    // 发送到全局进度频道
    this.connectionManager.broadcast('progress', {
      type: 'progress',
      data,
    });

    // 发送到任务专属频道
    this.connectionManager.broadcast(`task:${data.taskId}`, {
      type: 'progress',
      data,
    });
  }

  /**
   * 发送队列更新
   */
  sendQueueUpdate(data: QueueUpdateData) {
    this.connectionManager.broadcast('queue', {
      type: 'queue:update',
      data,
    });

    // 发送到任务专属频道
    this.connectionManager.broadcast(`task:${data.taskId}`, {
      type: 'queue:update',
      data,
    });
  }

  /**
   * 发送系统资源更新
   */
  sendResourceUpdate(data: ResourceData) {
    this.connectionManager.broadcast('system:resource', {
      type: 'system:resource',
      data,
    });
  }

  /**
   * 发送生成完成通知
   */
  sendGenerationComplete(data: any) {
    this.connectionManager.broadcast(`task:${data.taskId}`, {
      type: 'generation:complete',
      data,
    });
  }

  /**
   * 发送生成错误通知
   */
  sendGenerationError(taskId: string, error: string) {
    this.connectionManager.broadcast(`task:${taskId}`, {
      type: 'generation:error',
      data: { taskId, error },
    });
  }

  /**
   * 发送预览图更新
   */
  sendPreviewUpdate(data: {
    taskId: string;
    step: number;
    progress: number;
    imageData: string;
    timestamp: number;
  }) {
    // 发送到任务专属频道
    this.connectionManager.broadcast(`task:${data.taskId}`, {
      type: 'preview:update',
      data,
    });

    // 也发送到全局预览频道
    this.connectionManager.broadcast('preview', {
      type: 'preview:update',
      data,
    });
  }

  /**
   * 发布自定义事件
   */
  publish(event: string, data?: any) {
    this.connectionManager.broadcast(event, {
      type: event,
      data,
    });
  }
}

// 导出单例 (懒加载)
let eventBusInstance: EventBus | null = null;

export function getEventBus(): EventBus | null {
  return eventBusInstance;
}

export function initializeEventBus(connectionManager: WebSocketConnectionManager): EventBus {
  eventBusInstance = new EventBus(connectionManager);
  return eventBusInstance;
}

export const eventBus = {
  publish: (event: string, data?: any) => {
    if (eventBusInstance) {
      eventBusInstance.publish(event, data);
    } else {
      console.warn(`EventBus not initialized, cannot publish event: ${event}`);
    }
  },
};
