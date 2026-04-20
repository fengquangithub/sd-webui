// 任务队列相关类型定义

export interface QueueTask {
  id: string;
  taskId: string;
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'aborted';
  priority: number;
  parameters?: Record<string, any>;
  progress?: number;
  currentStep?: number;
  totalSteps?: number;
  imageUrl?: string;
  error?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  pausedAt?: string;
  retryCount?: number;
  outputImages?: string[];
  [key: string]: any;
}
