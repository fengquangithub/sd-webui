import { Hono } from 'hono';
import type { ApiResponse } from '../types/api';

const healthRouter = new Hono();

/**
 * GET /api/v1/health
 * 健康检查端点
 */
healthRouter.get('/health', async (c) => {
  const response: ApiResponse<{ status: string; timestamp: string }> = {
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  };

  return c.json(response);
});

/**
 * GET /api/v1/version
 * 版本信息
 */
healthRouter.get('/version', async (c) => {
  const response: ApiResponse<{ version: string; buildDate: string }> = {
    success: true,
    data: {
      version: '1.0.0',
      buildDate: new Date().toISOString(),
    },
  };

  return c.json(response);
});

export { healthRouter };
