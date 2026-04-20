import { z } from 'zod';

/**
 * 采样器类型枚举
 */
export const SAMPLERS = [
  'euler_a',
  'euler',
  'heun',
  'dpm2',
  'dpm2_a',
  'dpm++_2s_a',
  'dpm++_2m',
  'dpm++_2m_sde',
  'dpm++_3m_sde',
  'dpm_fast',
  'dpm_adaptive',
  'lcm',
] as const;

export type SamplerType = (typeof SAMPLERS)[number];

/**
 * txt2img 请求参数 Schema
 */
export const txt2ImgSchema = z.object({
  /** 正向提示词 */
  prompt: z.string().min(1, '提示词不能为空').max(2000, '提示词过长，最大长度 2000 字符'),

  /** 负向提示词 */
  negativePrompt: z.string().max(1000, '负向提示词过长，最大长度 1000 字符').optional().default(''),

  /** 模型路径或 ID */
  modelPath: z.string().min(1, '模型路径不能为空'),

  /** 采样步数 */
  steps: z.number().int().min(1, '步数最小为 1').max(150, '步数最大为 150').default(20),

  /** CFG 引导系数 */
  cfgScale: z.number().min(0, 'CFG Scale 最小为 0').max(30, 'CFG Scale 最大为 30').default(7.0),

  /** 随机种子 (-1 表示随机) */
  seed: z
    .number()
    .int()
    .min(-1, '种子最小为 -1')
    .max(Number.MAX_SAFE_INTEGER, '种子超出范围')
    .default(-1),

  /** 图像宽度 */
  width: z.number().int().min(64, '宽度最小为 64').max(2048, '宽度最大为 2048').default(512),

  /** 图像高度 */
  height: z.number().int().min(64, '高度最小为 64').max(2048, '高度最大为 2048').default(512),

  /** 采样器类型 */
  sampler: z.enum(SAMPLERS as unknown as [string, ...string[]]).default('euler_a'),

  /** 生成批次数量 */
  batchCount: z.number().int().min(1, '批次数量最小为 1').max(10, '批次数量最大为 10').default(1),

  /** 每批次大小 */
  batchSize: z.number().int().min(1, '批次大小最小为 1').max(4, '批次大小最大为 4').default(1),

  /** LoRA 模型目录 */
  loraModelDir: z.string().optional(),

  /** LoRA 配置数组 */
  loraConfig: z
    .array(
      z.object({
        modelId: z.number(),
        modelPath: z.string(),
        weight: z.number().min(-2).max(2).default(1.0),
        trigger: z.string().optional(), // ✅ 触发词
      }),
    )
    .optional(),

  /** 输出目录 */
  outputDir: z.string().optional(),

  /** VAE 模型路径（用于 Z-Image 等分离模型） */
  vaePath: z.string().optional(),

  /** TAE (TAESD) 模型路径（优先于 VAE，用于加速解码） */
  taePath: z.string().optional(),

  /** LLM/Text Encoder 路径（用于 Z-Image 等分离模型） */
  llmPath: z.string().optional(),

  // === 高级采样参数 ===
  /** DDIM eta (0.0-1.0, 默认 0) */
  eta: z.number().min(0).max(1).optional().default(0),

  /** Flow 模型时间步偏移 */
  flowShift: z.number().optional(),

  /** NitroFusion 时间步偏移 */
  timestepShift: z.number().int().optional(),

  /** 自定义 sigma 值（逗号分隔，如 "14.61,7.8,3.5,0.0"） */
  sigmas: z.string().optional(),

  /** CLIP 跳过层数 (-1 表示不跳过, 1-12) */
  clipSkip: z.number().int().min(-1).max(12).optional().default(-1),

  // === SLG (Skip Layer Guidance) 配置 ===
  slg: z
    .object({
      scale: z.number().min(0).max(10).optional().default(0),
      skipLayerStart: z.number().min(0).max(1).optional().default(0.01),
      skipLayerEnd: z.number().min(0).max(1).optional().default(0.2),
      skipLayers: z.string().optional().default('7,8,9'),
    })
    .optional(),

  // === 预览功能相关 ===
  /** 是否启用实时预览 */
  enablePreview: z.boolean().optional().default(false),

  /** 预览方法：none, proj, tae, vae（默认：proj） */
  previewMethod: z.enum(['none', 'proj', 'tae', 'vae']).optional().default('proj'),

  /** 预览间隔步数 (1-100) */
  previewInterval: z.number().int().min(1).max(100).optional().default(1),

  /** 预览文件保存路径（可选，默认使用输出目录） */
  previewPath: z.string().optional(),

  /** ControlNet 配置 */
  controlNet: z
    .object({
      modelPath: z.string().min(1, 'ControlNet 模型路径不能为空'),
      imagePath: z.string().min(1, '控制图路径不能为空'),
      strength: z.number().min(0).max(1).default(0.9),
      canny: z.boolean().optional().default(false),
    })
    .optional(),

  // === PhotoMaker 配置 ===
  photoMaker: z
    .object({
      modelPath: z.string().min(1, 'PhotoMaker 模型路径不能为空'),
      idImagesDir: z.string().min(1, 'ID 图像目录不能为空'),
      idEmbedPath: z.string().optional(), // ID 嵌入路径（可选）
      styleStrength: z.number().min(0).max(2).default(1.0),
    })
    .optional(),

  // === Reference Images (Flux Kontext) 配置 ===
  referenceImages: z
    .array(
      z.object({
        path: z.string().min(1, '参考图路径不能为空'),
        index: z.number().int().optional(), // 自动递增索引
      }),
    )
    .optional(),
  increaseRefIndex: z.boolean().optional().default(true),
  disableAutoResizeRefImage: z.boolean().optional().default(false),

  // === High Noise 双阶段采样配置 (Flux/SD3/Wan) ===
  highNoiseConfig: z
    .object({
      enabled: z.boolean().optional().default(false),
      highNoiseSteps: z.number().int().min(0).max(100).optional().default(10),
      lowNoiseSteps: z.number().int().min(0).max(100).optional().default(10),
      highNoiseSeed: z.number().int().optional(),
    })
    .optional(),

  // === Cache 缓存优化配置 ===
  cacheConfig: z
    .object({
      mode: z.enum(['none', 'prompt', 'all']).optional().default('none'),
      option: z.enum(['reuse', 'update']).optional().default('reuse'),
      scmMask: z.number().min(0).max(1).optional(),
      scmPolicy: z.string().optional(),
    })
    .optional(),

  // === VAE Tiling 精细控制配置 ===
  vaeTileSize: z.string().optional(), // 格式: "32x32" 或 "64x64"
  vaeRelativeTileSize: z.boolean().optional().default(false),
  vaeTileOverlap: z.number().int().min(0).max(64).optional().default(8),

  // === 循环填充配置 ===
  circular: z.boolean().optional().default(false), // 卷积循环填充
  circularX: z.boolean().optional().default(false), // X轴循环RoPE包裹
  circularY: z.boolean().optional().default(false), // Y轴循环RoPE包裹

  // === 输出序列控制 ===
  outputBeginIdx: z.number().int().min(0).optional(), // 输出序列起始索引

  // === Tensor 类型 ===
  tensorTypeRules: z.string().optional(), // 权重类型规则，如 "^vae\\.=f16,model\\.=q8_0"
  weightType: z.string().optional(), // 全局权重类型 (f32, f16, q4_0, q4_1, q5_0, q5_1, q8_0, q2_K, q3_K, q4_K)

  // === RNG 配置 ===
  rng: z.enum(['std_default', 'cuda', 'cpu']).optional(), // 主RNG
  samplerRng: z.enum(['std_default', 'cuda', 'cpu']).optional(), // 采样器RNG

  // === Prediction Type Override ===
  predictionType: z.enum(['eps', 'v', 'edm_v', 'sd3_flow', 'flux_flow', 'flux2_flow']).optional(),

  // === 预览增强选项 ===
  taesdPreviewOnly: z.boolean().optional().default(false), // 仅使用TAESD解码预览
  previewNoisy: z.boolean().optional().default(false), // 预览去噪输入而非输出

  // === Flash Attention 变体 ===
  diffusionFa: z.boolean().optional().default(false), // 仅Diffusion模型使用FA
  diffusionConvDirect: z.boolean().optional().default(false), // Diffusion模型使用ggml_conv2d_direct
  vaeConvDirect: z.boolean().optional().default(false), // VAE模型使用ggml_conv2d_direct

  // === Chroma/Qwen 模型专用参数 ===
  chromaT5MaskPad: z.number().int().optional(), // Chroma T5掩码填充大小
  chromaDisableDitMask: z.boolean().optional().default(false), // 禁用Chroma DiT掩码
  chromaEnableT5Mask: z.boolean().optional().default(false), // 启用Chroma T5掩码
  qwenImageZeroCondT: z.boolean().optional().default(false), // 启用Qwen Image zero_cond_t

  // === LoRA 应用模式 ===
  loraApplyMode: z.enum(['auto', 'immediately', 'at_runtime']).optional().default('auto'),

  // === SDXL VAE 选项 ===
  forceSdxlVaeConvScale: z.boolean().optional().default(false), // 强制SDXL VAE使用conv scale
});

/**
 * img2img 请求参数 Schema
 */
export const img2ImgSchema = txt2ImgSchema.extend({
  /** 输入图片路径或 URL */
  inputImagePath: z.string().min(1, '输入图片路径不能为空'),

  /** 去噪强度 (0-1) */
  denoisingStrength: z.number().min(0, '去噪强度最小为 0').max(1, '去噪强度最大为 1').default(0.75),
});

/**
 * inpaint 请求参数 Schema
 */
export const inpaintSchema = img2ImgSchema.extend({
  /** 蒙版图片路径或 URL */
  maskImagePath: z.string().min(1, '蒙版图片路径不能为空'),
});

/**
 * upscale 请求参数 Schema
 */
export const upscaleSchema = z.object({
  /** 输入图片路径或 URL */
  inputImagePath: z.string().min(1, '输入图片路径不能为空'),

  /** 放大倍数 */
  upscaleFactor: z.number().int().min(2, '放大倍数最小为 2').max(8, '放大倍数最大为 8').default(4),

  /** 超分模型路径（可选） */
  upscaleModelPath: z.string().optional(),

  // ✅ 新增参数
  /** ESRGAN 上采样器运行次数 */
  upscaleRepeats: z.number().int().min(1).max(10).optional().default(1),
  /** ESRGAN 上采样的 tile 大小 */
  upscaleTileSize: z.number().int().min(64).max(512).optional().default(128),

  /** 是否启用实时预览 */
  enablePreview: z.boolean().optional().default(false),

  /** 预览方法：none, proj, tae, vae（默认：proj） */
  previewMethod: z.enum(['none', 'proj', 'tae', 'vae']).optional().default('proj'),

  /** 预览间隔步数 (1-100) */
  previewInterval: z.number().int().min(1).max(100).optional().default(1),

  /** 预览文件保存路径（可选，默认使用输出目录） */
  previewPath: z.string().optional(),
});

/**
 * 中止任务请求 Schema
 */
export const abortTaskSchema = z.object({
  taskId: z.string().min(1, '任务 ID 不能为空'),
});

/**
 * 模型信息 Schema
 */
export const modelInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  type: z.enum(['sd1.x', 'sd2.x', 'sdxl', 'lcm']),
  sizeGB: z.number().optional(),
  isDefault: z.boolean().default(false),
});

/**
 * 预设配置 Schema
 */
export const presetSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  params: txt2ImgSchema.partial(),
  isSystem: z.boolean().default(false),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

/**
 * 生成历史查询参数 Schema
 */
export const historyQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'aborted']).optional(),
  sortBy: z.enum(['createdAt', 'progress', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

/**
 * 系统配置 Schema
 */
export const systemConfigSchema = z.object({
  executablePath: z.string().optional(),
  outputDirectory: z.string().optional(),
  memoryLimit: z.number().int().min(1024).default(14336), // 14GB
  maxExecutionTime: z.number().int().min(60).default(600), // 10 分钟
  concurrentTasks: z.number().int().min(1).max(4).default(1),
  autoCleanOutputs: z.boolean().default(false),
  outputRetentionDays: z.number().int().min(1).default(7),
});

// 导出类型
export type Txt2ImgParams = z.infer<typeof txt2ImgSchema>;
export type Img2ImgParams = z.infer<typeof img2ImgSchema>;
export type InpaintParams = z.infer<typeof inpaintSchema>;
export type UpscaleParams = z.infer<typeof upscaleSchema>;
export type AbortTaskParams = z.infer<typeof abortTaskSchema>;
export type ModelInfo = z.infer<typeof modelInfoSchema>;
export type Preset = z.infer<typeof presetSchema>;
export type HistoryQuery = z.infer<typeof historyQuerySchema>;
export type SystemConfig = z.infer<typeof systemConfigSchema>;
