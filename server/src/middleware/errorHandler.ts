import { type Context, type Next } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { logger } from 'hono/logger';
import { ErrorCode } from '../types/api';

/**
 * 自定义错误类
 */
export class AppError extends Error {
  constructor(
    message: string,
    public code: ErrorCode = ErrorCode.INTERNAL_ERROR,
    public statusCode: number = 500,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/**
 * 统一错误处理中间件
 */
export async function errorHandler(err: Error, c: Context) {
  if (err instanceof AppError) {
    console.error('AppError:', err.message, err.code);
    return c.json(
      {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
        timestamp: new Date().toISOString(),
      },
      err.statusCode as ContentfulStatusCode,
    );
  }

  // 未知错误
  console.error('Unhandled error:', err);
  return c.json(
    {
      success: false,
      error: {
        code: ErrorCode.INTERNAL_ERROR,
        message: '服务器内部错误',
      },
      timestamp: new Date().toISOString(),
    },
    500 as ContentfulStatusCode,
  );
}

/**
 * 请求日志中间件
 */
export const requestLogger = logger((message) => {
  // 将请求日志通过 WebSocket 推送（已经被 console.log 拦截捕获，不需要重复发送）
});

/**
 * 404 处理中间件
 */
export async function notFoundHandler(c: Context) {
  return c.json(
    {
      success: false,
      error: {
        code: ErrorCode.NOT_FOUND,
        message: '资源未找到',
      },
      timestamp: new Date().toISOString(),
    },
    404,
  );
}
