/**
 * API 统一响应格式
 */

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * 错误码枚举
 */
export enum ErrorCode {
  // 通用错误 (0xxx)
  INTERNAL_ERROR = 'INTERNAL_0001',
  NOT_FOUND = 'NOT_FOUND_0002',
  BAD_REQUEST = 'BAD_REQUEST_0003',
  UNAUTHORIZED = 'UNAUTHORIZED_0004',
  FORBIDDEN = 'FORBIDDEN_0005',

  // 生成相关 (1xxx)
  GENERATION_FAILED = 'GENERATION_1001',
  GENERATION_ABORTED = 'GENERATION_1002',
  GENERATION_TIMEOUT = 'GENERATION_1003',
  QUEUE_FULL = 'QUEUE_1004',

  // 模型相关 (2xxx)
  MODEL_NOT_FOUND = 'MODEL_2001',
  MODEL_LOAD_FAILED = 'MODEL_2002',
  MODEL_INCOMPATIBLE = 'MODEL_2003',

  // 参数相关 (3xxx)
  INVALID_PARAMS = 'PARAMS_3001',
  INVALID_IMAGE = 'PARAMS_3002',

  // 系统相关 (4xxx)
  ENGINE_NOT_READY = 'SYSTEM_4001',
  OUT_OF_MEMORY = 'SYSTEM_4002',
  FILE_SYSTEM_ERROR = 'SYSTEM_4003',
}
