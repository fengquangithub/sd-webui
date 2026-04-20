/**
 * WebSocket 消息类型定义
 */

// ─── 客户端 → 服务端 ───────────────────────────────────────

export type ClientMessageType = 'subscribe' | 'unsubscribe' | 'ping' | 'pong';

export interface ClientMessage {
  type: ClientMessageType;
  channels?: string[];
  taskId?: string;
}

// ─── 服务端 → 客户端 ───────────────────────────────────────

export type ServerMessageType =
  | 'connected'
  | 'subscribed'
  | 'unsubscribed'
  | 'progress'
  | 'queue:update'
  | 'task:progress'      // 新增：任务进度
  | 'task:complete'      // 新增：任务完成
  | 'task:error'         // 新增：任务错误
  | 'task:log'           // 新增：任务日志
  | 'task:paused'        // 新增：任务暂停
  | 'task:resumed'       // 新增：任务恢复
  | 'batch:update'       // 新增：批次更新
  | 'server:log'         // 新增：服务器日志
  | 'system:resource'
  | 'generation:complete'
  | 'generation:error'
  | 'pong';

export interface ServerMessage<T = unknown> {
  type: ServerMessageType;
  data?: T;
  timestamp: string;
}

// ─── 进度消息 ─────────────────────────────────────────────

export interface ProgressData {
  taskId: string;
  step: number;
  totalSteps: number;
  percentage: number;
  etaSeconds: number;
  currentImage?: string; // base64
}

// ─── 队列更新消息 ─────────────────────────────────────────

export interface QueueUpdateData {
  taskId: string;
  position: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  estimatedWaitTime?: number; // 秒
}

// ─── 系统资源消息 ─────────────────────────────────────────

export interface ResourceData {
  cpuUsage: number; // 百分比
  memoryUsage: number; // MB
  memoryTotal: number; // MB
  gpuMemoryUsage?: number; // MB (如有 GPU)
  gpuMemoryTotal?: number; // MB (如有 GPU)
}

// ─── 生成完成消息 ─────────────────────────────────────────

export interface GenerationCompleteData {
  taskId: string;
  imageUrl: string;
  thumbnailUrl?: string;
  metadata: {
    prompt: string;
    negativePrompt?: string;
    sampler: string;
    steps: number;
    cfgScale: number;
    seed: number;
    width: number;
    height: number;
    generationTime: number; // 秒
  };
}

// ─── 日志条目 ─────────────────────────────────────────────

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export enum LogSource {
  API = 'api',
  QUEUE = 'queue',
  ENGINE = 'engine',
  SYSTEM = 'system',
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  source: LogSource;
  message: string;
  data?: any;
  taskId?: string;
}

// ─── 任务日志消息 ─────────────────────────────────────────

export interface TaskLogData {
  taskId: string;
  log: LogEntry;
}

// ─── 任务进度消息 ─────────────────────────────────────────

export interface TaskProgressData {
  taskId: string;
  progress: number; // 0-100
  currentStep?: number;
  totalSteps?: number;
  eta?: number; // 秒
}

// ─── 任务完成消息 ─────────────────────────────────────────

export interface TaskCompleteData {
  taskId: string;
  result: {
    imageUrl: string;
    outputImages?: Array<{
      path: string;
      url: string;
      width: number;
      height: number;
      seed: number;
    }>;
    generationTime: number;
  };
}

// ─── 任务错误消息 ─────────────────────────────────────────

export interface TaskErrorData {
  taskId: string;
  error: string;
  errorMessage?: string;
}

// ─── 批次更新消息 ─────────────────────────────────────────

export interface BatchUpdateData {
  batchId: string;
  total: number;
  completed: number;
  failed: number;
  pending: number;
  processing: number;
  progress: number; // 整体百分比
}

// ─── 服务器日志消息 ───────────────────────────────────────

export interface ServerLogData {
  log: LogEntry;
}

// ─── 频道定义 ─────────────────────────────────────────────

export enum WebSocketChannels {
  /** 全局进度频道 */
  PROGRESS = 'progress',
  /** 队列更新频道 */
  QUEUE = 'queue',
  /** 系统资源监控 */
  SYSTEM_RESOURCE = 'system:resource',
  /** 特定任务频道 (前缀) */
  TASK_PREFIX = 'task:',
}

/**
 * 获取任务专属频道名称
 */
export function getTaskChannel(taskId: string): string {
  return `${WebSocketChannels.TASK_PREFIX}${taskId}`;
}
