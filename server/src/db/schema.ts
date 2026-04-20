import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

/**
 * 生成历史表
 */
export const generationHistory = sqliteTable('generation_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  taskId: text('task_id').notNull().unique(),
  mode: text('mode', { enum: ['txt2img', 'img2img', 'inpaint', 'upscale', 'video'] }).notNull(),
  prompt: text('prompt').notNull(),
  negativePrompt: text('negative_prompt'),
  sampler: text('sampler').notNull(),
  steps: integer('steps').notNull(),
  cfgScale: real('cfg_scale').notNull(),
  seed: integer('seed').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  imageUrl: text('image_url').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  status: text('status', { enum: ['pending', 'running', 'completed', 'failed'] }).notNull(),
  generationTime: real('generation_time'), // 秒
  isFavorite: integer('is_favorite', { mode: 'boolean' }).default(false),
  tags: text('tags'), // JSON 数组字符串
  rating: integer('rating').default(0), // 0-5
  outputPath: text('output_path'),
  outputImages: text('output_images'), // JSON 数组字符串
  errorMessage: text('error_message'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at'),
  metadata: text('metadata'), // JSON 字符串

  // 批处理相关
  batchIndex: integer('batch_index'), // 批次索引（从 0 开始）
  batchTotal: integer('batch_total'), // 总批次数量

  // ControlNet 配置
  controlNetConfig: text('control_net_config'), // JSON: {modelPath, imagePath, strength, canny}

  // VAE、TAE 和 LLM 路径（用于分离模型）
  vaePath: text('vae_path'),
  taePath: text('tae_path'), // TAE (TAESD) 模型路径
  llmPath: text('llm_path'),

  // 视频生成专属字段
  videoFrames: integer('video_frames'), // 视频帧数
  fps: integer('fps'), // 帧率
  endImagePath: text('end_image_path'), // flf2v 模式的结束图像
  controlVideoPath: text('control_video_path'), // 控制视频帧目录
  outputVideoPath: text('output_video_path'), // 最终视频文件路径
});

/**
 * 模型信息表
 */
export const models = sqliteTable('models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  type: text('type', { enum: ['stable-diffusion', 'upscale', 'inpaint'] }).notNull(),
  architectureType: text('architecture_type', {
    enum: ['separated', 'integrated'],
  }).default('separated'), // 默认分离模型
  vaePath: text('vae_path'),
  taePath: text('tae_path'), // TAE (TAESD) 模型路径
  llmPath: text('llm_path'),
  // 文本编码器路径
  clipLPath: text('clip_l_path'),
  clipGPath: text('clip_g_path'),
  clipVisionPath: text('clip_vision_path'),
  t5xxlPath: text('t5xxl_path'),
  llmVisionPath: text('llm_vision_path'),
  isDefault: integer('is_default', { mode: 'boolean' }).default(false),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  coverImage: text('cover_image'),
  description: text('description'),
  metadata: text('metadata'), // JSON 字符串
  fileSize: integer('file_size'), // 字节
  hash: text('hash'), // 文件哈希
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * 预设模板表
 */
export const presets = sqliteTable('presets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  category: text('category'),

  // 模型关联
  modelId: integer('model_id'), // 关联 models 表的 ID
  loraConfig: text('lora_config'), // JSON: [{modelId, weight, trigger}]

  prompt: text('prompt').notNull(),
  negativePrompt: text('negative_prompt'),
  parameters: text('parameters').notNull(), // JSON 字符串
  coverImage: text('cover_image'),
  isPublic: integer('is_public', { mode: 'boolean' }).default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * 系统设置表
 */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  description: text('description'),
  updatedAt: text('updated_at').notNull(),
});

/**
 * 队列任务表
 */
export const queueTasks = sqliteTable('queue_tasks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  taskId: text('task_id').notNull().unique(),
  priority: integer('priority').default(0),
  status: text('status', {
    enum: ['pending', 'processing', 'completed', 'failed', 'aborted'],
  }).notNull(),
  progress: integer('progress').default(0),
  currentStep: integer('current_step'),
  totalSteps: integer('total_steps'),
  eta: integer('eta'), // 预计剩余时间 (秒)
  errorMessage: text('error_message'),
  createdAt: text('created_at').notNull(),
  startedAt: text('started_at'),
  completedAt: text('completed_at'),

  // === 新增字段：生成参数持久化 ===

  // 生成模式
  mode: text('mode', { enum: ['txt2img', 'img2img', 'inpaint', 'upscale', 'video', 'quantize'] })
    .notNull()
    .default('txt2img'),

  // 提示词相关
  prompt: text('prompt').notNull().default(''),
  negativePrompt: text('negative_prompt'),

  // 生成参数（JSON 字符串）
  parameters: text('parameters'), // JSON: {sampler, steps, cfgScale, seed, width, height, batchCount, batchSize}

  // 模型信息
  modelPath: text('model_path'),

  // VAE 和 LLM 路径（用于分离模型如 Z-Image-Turbo）
  vaePath: text('vae_path'),
  taePath: text('tae_path'), // TAE (TAESD) 模型路径
  llmPath: text('llm_path'),

  // 是否分离模型（默认 true）
  separatedArchitecture: integer('separated_architecture', { mode: 'boolean' }).default(true),

  // LoRA 配置（JSON 数组）
  loraConfig: text('lora_config'), // JSON: [{modelId, modelPath, weight}]

  // LoRA 模型目录
  loraModelDir: text('lora_model_dir'),

  // 输入图片（img2img/inpaint）
  inputImagePath: text('input_image_path'),
  maskImagePath: text('mask_image_path'),

  // 输出结果
  outputImages: text('output_images'), // JSON 数组：[{path, url, width, height, seed}]
  thumbnailUrl: text('thumbnail_url'),

  // 日志相关（JSON 数组）
  logs: text('logs'), // JSON: [{timestamp, level, message, source, data}]

  // 批处理相关
  batchId: text('batch_id'),
  batchIndex: integer('batch_index'),
  batchTotal: integer('batch_total'),

  // 控制相关
  isPaused: integer('is_paused', { mode: 'boolean' }).default(false),
  retryCount: integer('retry_count').default(0),

  // 性能指标
  generationTime: real('generation_time'), // 秒

  // 任务阶段标识
  phase: text('phase'), // 'initializing' | 'loading_model' | 'processing_prompt' | 'sampling' | 'sampling_complete' | 'latent_complete' | 'decoding' | 'decode_complete' | 'saving' | 'completed'
  // 阶段描述
  phaseMessage: text('phase_message'),

  // 时间统计信息（JSON 字符串）
  metadata: text('metadata'), // JSON: {modelLoadTime, promptProcessTime, samplingTime, decodingTime, savingTime, totalTime}

  // ControlNet 配置
  controlNetConfig: text('control_net_config'), // JSON: {modelPath, imagePath, strength, canny}

  // PhotoMaker 配置
  photoMakerConfig: text('photo_maker_config'), // JSON: {modelPath, idImagesDir, idEmbedPath, styleStrength}

  // Reference Images 配置
  referenceImagesConfig: text('reference_images_config'), // JSON: [{path, index}]
  increaseRefIndex: integer('increase_ref_index', { mode: 'boolean' }).default(true),
  disableAutoResizeRefImage: integer('disable_auto_resize_ref_image', { mode: 'boolean' }).default(
    false,
  ),

  // 视频生成专属字段
  videoFrames: integer('video_frames'),
  fps: integer('fps'),
  endImagePath: text('end_image_path'),
  controlVideoPath: text('control_video_path'),
  outputVideoPath: text('output_video_path'),

  // 量化任务专属字段
  quantizeConfig: text('quantize_config'), // JSON: {inputModelPath, outputPath, weightType, tensorTypeRules, convertName, outputDir, outputFileName}
});

/**
 * LoRA 模型信息表
 */
export const loraModels = sqliteTable('lora_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  description: text('description'),
  coverImage: text('cover_image'),
  metadata: text('metadata'), // JSON: {baseModel, triggerWords, tags}
  fileSize: integer('file_size'),
  hash: text('hash'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * LoRA 预设表
 */
export const loraPresets = sqliteTable('lora_presets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  category: text('category'),
  loraConfig: text('lora_config').notNull(), // JSON: [{modelId, weight}]
  coverImage: text('cover_image'),
  isPublic: integer('is_public', { mode: 'boolean' }).default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * VAE 模型表
 */
export const vaeModels = sqliteTable('vae_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  format: text('format'), // 'sft' | 'safetensors' | 'pth'
  fileSize: integer('file_size'),
  hash: text('hash'),
  description: text('description'),
  metadata: text('metadata'), // JSON
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * LLM 模型表
 */
export const llmModels = sqliteTable('llm_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  format: text('format'), // 'gguf' | 'safetensors'
  fileSize: integer('file_size'),
  hash: text('hash'),
  description: text('description'),
  metadata: text('metadata'), // JSON
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * TAE 模型表 (TAESD - Tiny AutoEncoder for Stable Diffusion)
 */
export const taeModels = sqliteTable('tae_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  format: text('format'), // 'safetensors' | 'pth'
  fileSize: integer('file_size'),
  hash: text('hash'),
  description: text('description'),
  metadata: text('metadata'), // JSON
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * 超分模型表
 */
export const upscaleModels = sqliteTable('upscale_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  format: text('format'), // 'pth'
  fileSize: integer('file_size'),
  hash: text('hash'),
  description: text('description'),
  metadata: text('metadata'), // JSON: {scale, category}
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * PhotoMaker 模型表
 */
export const photoMakerModels = sqliteTable('photo_maker_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  format: text('format'), // 'safetensors' or 'gguf'
  fileSize: integer('file_size'),
  hash: text('hash'),
  description: text('description'),
  metadata: text('metadata'), // JSON
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * ControlNet 模型表
 */
export const controlNetModels = sqliteTable('controlnet_models', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  path: text('path').notNull().unique(),
  format: text('format'), // 'safetensors' | 'pth'
  fileSize: integer('file_size'),
  hash: text('hash'),
  description: text('description'),
  metadata: text('metadata'), // JSON
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 导出所有表供 Drizzle 使用
export const schema = {
  generationHistory,
  models,
  presets,
  settings,
  queueTasks,
  loraModels,
  loraPresets,
  vaeModels,
  llmModels,
  upscaleModels,
  photoMakerModels,
  controlNetModels,
};
