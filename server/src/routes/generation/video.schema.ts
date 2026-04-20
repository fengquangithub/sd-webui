import { z } from 'zod';

/**
 * 视频生成参数验证 Schema
 */
export const videoGenSchema = z.object({
  // 基础参数
  prompt: z.string().min(1, '提示词不能为空'),
  negativePrompt: z.string().optional().default(''),

  // 模型配置
  modelPath: z.string().min(1, '模型路径不能为空'),
  separatedArchitecture: z.boolean().optional().default(false),
  vaePath: z.string().optional(),
  llmPath: z.string().optional(),

  // 视频参数
  videoFrames: z.number().int().min(1).max(100).default(24),
  fps: z.number().int().min(1).max(60).default(24),
  endImagePath: z.string().optional(), // flf2v 模式需要
  controlVideoPath: z.string().optional(), // 控制视频帧目录

  // 通用生成参数
  steps: z.number().int().min(1).max(150).default(20),
  cfgScale: z.number().min(0).max(30).default(7),
  seed: z.number().int().default(-1),
  width: z.number().int().min(64).max(2048).default(512),
  height: z.number().int().min(64).max(2048).default(512),
  sampler: z.string().default('euler_a'),
  batchCount: z.number().int().min(1).max(10).default(1),
  batchSize: z.number().int().min(1).max(4).default(1),

  // 预览配置
  enablePreview: z.boolean().optional().default(false),
  previewInterval: z.number().int().min(1).max(10).default(1),
  previewMethod: z.enum(['none', 'proj', 'tae', 'vae']).optional().default('proj'),
  
  // 输出目录
  outputDir: z.string().optional(),
});

export type VideoGenParams = z.infer<typeof videoGenSchema>;
