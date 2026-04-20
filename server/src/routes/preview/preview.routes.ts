import { Hono } from 'hono';
import { getEventBus } from '../../websocket/eventBus';

/**
 * 实时预览优化路由
 * 支持预览图流式传输和配置
 */

export const previewRouter = new Hono();

/**
 * 预览配置
 */
interface PreviewConfig {
  enabled: boolean; // 是否启用预览
  frequency: number; // 每 N 步发送一次
  quality: 'low' | 'medium' | 'high'; // 预览质量
  maxSize: number; // 最大尺寸 (像素)
}

const defaultPreviewConfig: PreviewConfig = {
  enabled: true,
  frequency: 2, // 每 2 步发送一次
  quality: 'medium',
  maxSize: 512,
};

let currentConfig = { ...defaultPreviewConfig };

/**
 * GET /api/v1/preview/config - 获取预览配置
 */
previewRouter.get('/config', (c) => {
  return c.json({
    success: true,
    data: currentConfig,
  });
});

/**
 * PUT /api/v1/preview/config - 更新预览配置
 */
previewRouter.put('/config', async (c) => {
  try {
    const body = await c.req.json();
    const { enabled, frequency, quality, maxSize } = body;

    if (enabled !== undefined) {
      currentConfig.enabled = enabled;
    }
    if (frequency !== undefined && frequency > 0) {
      currentConfig.frequency = Math.floor(frequency);
    }
    if (quality !== undefined && ['low', 'medium', 'high'].includes(quality)) {
      currentConfig.quality = quality as 'low' | 'medium' | 'high';
    }
    if (maxSize !== undefined && maxSize > 0) {
      currentConfig.maxSize = Math.floor(maxSize);
    }

    return c.json({
      success: true,
      data: currentConfig,
    });
  } catch (error) {
    console.error('Update preview config failed:', error);
    return c.json(
      {
        success: false,
        error: '更新配置失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/preview/send - 手动发送预览图 (用于测试)
 */
previewRouter.post('/send', async (c) => {
  try {
    const body = await c.req.json();
    const { taskId, imageData, step, progress } = body;

    if (!imageData || !taskId) {
      return c.json(
        {
          success: false,
          error: '缺少必要参数',
        },
        400,
      );
    }

    const eventBus = getEventBus();
    if (!eventBus) {
      return c.json(
        {
          success: false,
          error: 'WebSocket 未初始化',
        },
        500,
      );
    }

    // 发送预览更新
    eventBus.publish('preview:update', {
      taskId,
      step,
      progress,
      imageData, // base64 编码的预览图
      timestamp: Date.now(),
    });

    return c.json({
      success: true,
    });
  } catch (error) {
    console.error('Send preview failed:', error);
    return c.json(
      {
        success: false,
        error: '发送预览失败',
      },
      500,
    );
  }
});

/**
 * 预览图缓存 (LRU 缓存，最多 10 张)
 */
class PreviewCache {
  private cache: Map<string, { data: string; timestamp: number }>;
  private maxSize: number;

  constructor(maxSize: number = 10) {
    this.cache = new Map();
    this.maxSize = maxSize;
  }

  set(taskId: string, data: string) {
    // 如果缓存已满，删除最旧的
    if (this.cache.size >= this.maxSize && !this.cache.has(taskId)) {
      const oldestKey = Array.from(this.cache.keys())[0];
      this.cache.delete(oldestKey);
    }

    this.cache.set(taskId, {
      data,
      timestamp: Date.now(),
    });
  }

  get(taskId: string): string | null {
    const item = this.cache.get(taskId);
    return item ? item.data : null;
  }

  delete(taskId: string): boolean {
    return this.cache.delete(taskId);
  }

  clear() {
    this.cache.clear();
  }
}

export const previewCache = new PreviewCache(10);

/**
 * GET /api/v1/preview/:taskId - 获取指定任务的最新预览图
 */
previewRouter.get('/:taskId', (c) => {
  const taskId = c.req.param('taskId');
  const cached = previewCache.get(taskId);

  if (!cached) {
    return c.json(
      {
        success: false,
        error: '预览图不存在',
      },
      404,
    );
  }

  return c.json({
    success: true,
    data: {
      imageData: cached,
      timestamp: Date.now(),
    },
  });
});

export default previewRouter;
