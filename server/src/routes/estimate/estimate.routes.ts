import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { performanceEstimator } from '../../services/performanceEstimator';

/**
 * 性能预估路由
 */
export const estimateRouter = new Hono();

/**
 * 预估请求 Schema
 */
const estimateSchema = z.object({
  mode: z.enum(['txt2img', 'img2img', 'inpaint', 'upscale', 'video']),
  modelPath: z.string().optional(),
  steps: z.number().int().min(1).max(200).optional(), // 扩散模型步数（超分模式不需要）
  width: z.number().int().min(64).max(4096).optional(), // 输出宽度（超分模式使用 inputWidth）
  height: z.number().int().min(64).max(4096).optional(), // 输出高度（超分模式使用 inputHeight）
  batchSize: z.number().int().min(1).max(16).optional().default(1),
  batchCount: z.number().int().min(1).max(100).optional().default(1),
  denoisingStrength: z.number().min(0).max(1).optional(),
  // 视频生成专属参数
  videoFrames: z.number().int().min(1).max(100).optional(),
  fps: z.number().int().min(1).max(60).optional(),
  // LoRA 配置
  loraConfig: z.array(z.object({
    modelPath: z.string(),
    weight: z.number().optional(),
    fileSize: z.number().optional(), // 字节
  })).optional().default([]),
  // ControlNet 配置
  controlNet: z.object({
    modelPath: z.string(),
    strength: z.number(),
    canny: z.boolean().optional(),
    fileSize: z.number().optional(), // 字节
  }).optional(),
  // PhotoMaker 配置
  photoMaker: z.object({
    modelPath: z.string(),
    idImagesDir: z.string(),
    styleStrength: z.number().optional(),
    fileSize: z.number().optional(), // 字节
  }).optional(),
  // 分离架构模型路径
  vaePath: z.string().optional(),
  llmPath: z.string().optional(),
  separatedArchitecture: z.boolean().optional(),
  // 性能优化参数
  performanceOptimization: z.object({
    offloadToCpu: z.boolean().optional(),
    fa: z.boolean().optional(),
    diffusionFa: z.boolean().optional(),
    diffusionConvDirect: z.boolean().optional(),
    vaeConvDirect: z.boolean().optional(),
    clipOnCpu: z.boolean().optional(),
    vaeOnCpu: z.boolean().optional(),
    controlNetCpu: z.boolean().optional(),
    cacheMode: z.string().optional(),
  }).optional(),
  // === 超分辨率专用参数 ===
  inputWidth: z.number().int().min(64).max(8192).optional(), // 输入图像宽度
  inputHeight: z.number().int().min(64).max(8192).optional(), // 输入图像高度
  scaleFactor: z.number().int().min(1).max(8).optional(), // 放大倍数 (2 或 4)
  upscaleRepeats: z.number().int().min(1).max(10).optional(), // ESRGAN 上采样重复次数
  upscaleTileSize: z.number().int().min(64).max(1024).optional(), // Tile 大小
  modelFileSize: z.number().int().min(0).optional(), // 模型文件大小（字节），优先于 modelPath 查询
});

/**
 * POST /api/v1/estimate/performance
 * 预估任务执行时间和内存占用
 */
estimateRouter.post('/performance', zValidator('json', estimateSchema), async (c) => {
  try {
    const params = c.req.valid('json');
    
    console.log('[EstimateAPI] 收到性能预估请求:', params);

    const estimate = await performanceEstimator.estimate(params);

    console.log('[EstimateAPI] 预估结果:', {
      time: estimate.estimatedTime,
      memory: estimate.estimatedMemory,
      suggestions: estimate.suggestions.length,
    });

    return c.json({
      success: true,
      data: estimate,
    });
  } catch (error) {
    console.error('[EstimateAPI] 预估失败:', error);
    
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '预估失败',
      },
      500,
    );
  }
});

export default estimateRouter;
