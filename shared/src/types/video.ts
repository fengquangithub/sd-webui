/**
 * 视频生成相关类型定义
 */

/**
 * 视频生成参数接口
 */
export interface VideoGenParams {
  // 基础参数
  prompt: string;
  negativePrompt?: string;
  modelPath: string;

  // 分离架构支持
  separatedArchitecture?: boolean;
  vaePath?: string;
  llmPath?: string;

  // 视频专属参数
  videoFrames: number; // 1-100
  fps: number; // 1-60
  endImagePath?: string; // flf2v模式
  controlVideoPath?: string; // 控制视频

  // 通用生成参数
  steps: number;
  cfgScale: number;
  seed: number;
  width: number;
  height: number;
  sampler: string;
  batchCount: number;
  batchSize: number;

  // 预览配置
  enablePreview?: boolean;
  previewInterval?: number;
  previewMethod?: 'none' | 'proj' | 'tae' | 'vae';

  // High Noise 双阶段采样配置（仅 Wan2.2 模型支持）
  highNoiseConfig?: {
    enabled: boolean;
    highNoiseSteps: number;
    lowNoiseSteps: number;
    highNoiseSeed?: number;
  };

  outputDir?: string;
}

/**
 * 视频输出接口
 */
export interface VideoOutput {
  taskId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  framePaths?: string[]; // 生成的帧序列路径
  outputVideoPath?: string; // 最终视频文件路径
  generationTime?: number;
  errorMessage?: string;
}
