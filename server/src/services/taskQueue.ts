import { db } from '../db/database';
import { queueTasks, generationHistory } from '../db/schema';
import { eq, desc, asc } from 'drizzle-orm';
import { EventEmitter } from 'events';
import { SdCppWrapper } from '../engine/sdCppWrapper';
import { websocketService } from '../websocket';
import { loggerService } from './logger';
import path from 'path';
import * as fs from 'fs';
import { checkMemoryAvailability } from '../utils/memoryChecker';

/**
 * 任务状态枚举
 */
export enum TaskStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

/**
 * 日志级别
 */
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

/**
 * 日志来源
 */
export enum LogSource {
  API = 'api',
  QUEUE = 'queue',
  ENGINE = 'engine',
  SYSTEM = 'system',
}

/**
 * 日志条目接口
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  source: LogSource;
  message: string;
  data?: any;
}

/**
 * 输出图像信息
 */
export interface OutputImage {
  path: string;
  url: string;
  width: number;
  height: number;
  seed: number;
}

/**
 * 生成参数接口
 */
export interface GenerationParameters {
  sampler: string;
  steps: number;
  cfgScale: number;
  seed: number;
  width: number;
  height: number;
  batchCount?: number;
  batchSize?: number;
  denoisingStrength?: number;
  /** 预览相关 */
  enablePreview?: boolean;
  previewMethod?: 'none' | 'proj' | 'tae' | 'vae';
  previewInterval?: number;
  previewPath?: string;

  /** ControlNet 配置 */
  controlNet?: {
    modelPath: string;
    imagePath: string;
    strength: number;
    canny?: boolean;
  };

  /** 视频生成专属参数 */
  videoFrames?: number;
  fps?: number;
  endImagePath?: string;
  controlVideoPath?: string;
}

/**
 * LoRA 配置接口
 */
export interface LoraConfig {
  modelId: string;
  modelPath: string;
  weight: number;
}

/**
 * 队列任务接口
 */
export interface QueueTask {
  id?: number;
  taskId: string;
  priority: number;
  status: TaskStatus;
  progress: number;
  currentStep?: number;
  totalSteps?: number;
  eta?: number;
  errorMessage?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;

  // 任务阶段标识
  phase?:
    | 'initializing'
    | 'loading_model'
    | 'processing_prompt'
    | 'sampling'
    | 'sampling_complete'
    | 'latent_complete'
    | 'decoding'
    | 'decode_complete'
    | 'saving'
    | 'completed';
  // 阶段描述
  phaseMessage?: string;

  // 生成模式
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video' | 'quantize';

  // 提示词相关
  prompt: string;
  negativePrompt?: string;

  // 生成参数
  parameters: GenerationParameters;

  // 模型信息
  modelPath: string;

  // VAE 和 LLM 路径（用于分离模型如 Z-Image-Turbo）
  vaePath?: string;
  llmPath?: string;

  // LoRA 配置
  loraConfig?: LoraConfig[];

  // LoRA 模型目录
  loraModelDir?: string;

  // 是否使用分离模型
  separatedArchitecture?: boolean;

  // 输入图片
  inputImagePath?: string;
  maskImagePath?: string;

  // 输出结果
  outputImages?: OutputImage[];

  // 日志
  logs?: LogEntry[];

  // 批处理
  batchId?: string;
  batchIndex?: number;
  batchTotal?: number;

  // 控制
  isPaused?: boolean;
  retryCount?: number;

  // 性能指标
  generationTime?: number;

  // PhotoMaker 配置
  photoMaker?: {
    modelPath: string;
    idImagesDir: string;
    idEmbedPath?: string;
    styleStrength?: number;
  };

  // Reference Images 配置
  referenceImages?: Array<{ path: string; index: number }>;
  increaseRefIndex?: boolean;
  disableAutoResizeRefImage?: boolean;

  // ControlNet 配置
  controlNet?: {
    modelPath: string;
    imagePath: string;
    strength: number;
    canny?: boolean;
  };

  // 视频相关字段
  videoFrames?: number;
  fps?: number;
  endImagePath?: string;
  controlVideoPath?: string;
  outputVideoPath?: string;

  // 量化任务专属字段
  quantizeConfig?: {
    inputModelPath: string;
    outputPath?: string;
    weightType?: string;
    tensorTypeRules?: string;
    convertName?: string;
    outputDir?: string;
    outputFileName?: string;
  };
}

/**
 * 任务队列配置
 */
interface TaskQueueConfig {
  maxConcurrency: number;
  maxRetries: number;
  retryDelay: number; // 毫秒
  taskTimeout: number; // 毫秒
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: TaskQueueConfig = {
  maxConcurrency: 1, // M1 16GB 限制为 1
  maxRetries: 2,
  retryDelay: 5000,
  taskTimeout: 3600000, // 60 分钟 - 本地生成可能很慢，设置超长超时
};

/**
 * 任务队列类
 * 支持优先级调度、并发控制、失败重试
 */
export class TaskQueue extends EventEmitter {
  private config: TaskQueueConfig;
  private runningTasks: Map<string, QueueTask> = new Map();
  private sdCppWrapper: SdCppWrapper;
  private isPaused: boolean = false;
  private processing: boolean = false;

  // 日志缓存：taskId -> 日志数组
  private logBuffers: Map<string, LogEntry[]> = new Map();
  // 定时刷新定时器
  private logFlushTimer: NodeJS.Timeout | null = null;

  constructor(sdCppWrapper: SdCppWrapper, config?: Partial<TaskQueueConfig>) {
    super();
    this.sdCppWrapper = sdCppWrapper;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 记录任务日志
   */
  private log(
    taskId: string,
    level: LogLevel,
    message: string,
    source: LogSource = LogSource.QUEUE,
    data?: any,
  ): void {
    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
      data,
    };

    // 更新数据库中的 logs 字段
    this.appendLogToDatabase(taskId, logEntry);

    // 通过LoggerService推送到SSE（添加 taskId 以便前端过滤）
    loggerService.log({
      ...logEntry,
      taskId,
    });
  }

  /**
   * 追加日志到数据库（带缓存，避免竞态条件）
   */
  private logBufferFlushTimer: NodeJS.Timeout | null = null;

  private async appendLogToDatabase(taskId: string, logEntry: LogEntry): Promise<void> {
    try {
      // 先检查缓存中是否已有该任务的日志
      if (!this.logBuffers.has(taskId)) {
        // 首次写入，从数据库加载现有日志
        const task = await db.query.queueTasks.findFirst({
          where: eq(queueTasks.taskId, taskId),
        });
        const existingLogs: LogEntry[] = task?.logs ? JSON.parse(task.logs) : [];
        this.logBuffers.set(taskId, existingLogs);
      }

      const buffer = this.logBuffers.get(taskId)!;

      // 限制最多保留 1000 条日志
      if (buffer.length >= 1000) {
        buffer.shift();
      }
      buffer.push(logEntry);

      // 防抖写入数据库（500ms 内的多次写入合并为一次）
      if (this.logBufferFlushTimer) {
        clearTimeout(this.logBufferFlushTimer);
      }

      this.logBufferFlushTimer = setTimeout(async () => {
        await this.flushLogBuffers();
      }, 500);

      // 同时通过 SSE 推送
      loggerService.log({
        ...logEntry,
        taskId,
      });
    } catch (error) {
      console.error('[TaskQueue] 写入日志失败:', error);
    }
  }

  /**
   * 批量刷新所有日志缓存到数据库
   */
  private async flushLogBuffers(): Promise<void> {
    for (const [taskId, logs] of this.logBuffers.entries()) {
      try {
        await db
          .update(queueTasks)
          .set({ logs: JSON.stringify(logs) })
          .where(eq(queueTasks.taskId, taskId));
      } catch (error) {
        console.error(`[TaskQueue] 刷新日志缓存失败 (${taskId}):`, error);
      }
    }
    // 清空缓存
    this.logBuffers.clear();
  }

  /**
   * 添加任务到队列
   */
  async addTask(
    taskData: Omit<QueueTask, 'id' | 'status' | 'progress' | 'createdAt'>,
  ): Promise<QueueTask> {
    const taskId =
      taskData.taskId || `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    // ✅ 检查内存是否充足（量化任务跳过检查）
    if (taskData.mode !== 'quantize') {
      const memoryCheck = checkMemoryAvailability(taskData.mode);

      if (!memoryCheck.hasEnoughMemory) {
        console.warn(`[TaskQueue] ⚠️ 内存不足警告:`, memoryCheck.recommendation);

        // 仍然添加到队列，但记录警告日志
        this.log(
          taskId,
          LogLevel.WARN,
          `内存不足，任务将排队等待: ${memoryCheck.recommendation}`,
          LogSource.QUEUE,
          {
            memoryCheck,
          },
        );
      }
    }

    // 插入数据库（包含所有生成参数）
    const [inserted] = await db
      .insert(queueTasks)
      .values({
        taskId,
        priority: taskData.priority || 0,
        status: 'pending',
        progress: 0,
        createdAt: now,
        mode: taskData.mode,
        prompt: taskData.prompt,
        negativePrompt: taskData.negativePrompt,
        parameters: JSON.stringify(taskData.parameters),
        modelPath: taskData.modelPath,
        vaePath: taskData.vaePath,
        llmPath: taskData.llmPath,
        separatedArchitecture: taskData.separatedArchitecture,
        loraModelDir: taskData.loraModelDir,
        loraConfig: taskData.loraConfig ? JSON.stringify(taskData.loraConfig) : null,
        inputImagePath: taskData.inputImagePath,
        maskImagePath: taskData.maskImagePath,
        batchId: taskData.batchId,
        batchIndex: taskData.batchIndex,
        batchTotal: taskData.batchTotal,
        // PhotoMaker 和 Reference Images 配置（未配置时不传参）
        photoMakerConfig: taskData.photoMaker ? JSON.stringify(taskData.photoMaker) : null,
        referenceImagesConfig: taskData.referenceImages
          ? JSON.stringify(taskData.referenceImages)
          : null,
        increaseRefIndex: taskData.increaseRefIndex,
        disableAutoResizeRefImage: taskData.disableAutoResizeRefImage,
        // ControlNet 配置
        controlNetConfig: taskData.controlNet ? JSON.stringify(taskData.controlNet) : null,
        // 视频相关字段
        videoFrames: taskData.videoFrames,
        fps: taskData.fps,
        endImagePath: taskData.endImagePath,
        controlVideoPath: taskData.controlVideoPath,
        outputVideoPath: taskData.outputVideoPath,
        // 量化任务专属字段
        quantizeConfig: taskData.quantizeConfig ? JSON.stringify(taskData.quantizeConfig) : null,
      })
      .returning();

    const task: QueueTask = {
      ...taskData,
      id: inserted.id,
      taskId,
      priority: taskData.priority || 0,
      status: TaskStatus.PENDING,
      progress: 0,
      createdAt: now,
      logs: [],
    };

    // 记录日志
    this.log(taskId, LogLevel.INFO, `任务已添加到队列`, LogSource.QUEUE, {
      mode: taskData.mode,
      prompt: taskData.prompt.substring(0, 50) + '...',
      priority: taskData.priority,
    });

    // 广播队列更新事件
    this.broadcastQueueUpdate();

    // 触发调度器检查
    this.scheduleNext();

    return task;
  }

  /**
   * 从队列获取下一个任务（按优先级排序）
   */
  private async getNextPendingTask(): Promise<QueueTask | null> {
    const tasks = await db.query.queueTasks.findMany({
      where: eq(queueTasks.status, 'pending'),
      orderBy: [desc(queueTasks.priority), asc(queueTasks.createdAt)],
      limit: 1,
    });

    if (tasks.length === 0) {
      return null;
    }

    const dbTask = tasks[0];

    // 从数据库加载完整的任务数据
    const parameters: GenerationParameters = dbTask.parameters
      ? JSON.parse(dbTask.parameters)
      : { sampler: 'euler_a', steps: 20, cfgScale: 7.5, seed: -1, width: 512, height: 512 };

    const loraConfig: LoraConfig[] | undefined = dbTask.loraConfig
      ? JSON.parse(dbTask.loraConfig)
      : undefined;

    const logs: LogEntry[] = dbTask.logs ? JSON.parse(dbTask.logs) : [];

    // 解析量化任务配置
    const quantizeConfig = dbTask.quantizeConfig ? JSON.parse(dbTask.quantizeConfig) : undefined;

    return {
      id: dbTask.id,
      taskId: dbTask.taskId,
      priority: dbTask.priority,
      status: dbTask.status as TaskStatus,
      progress: dbTask.progress,
      currentStep: dbTask.currentStep ?? undefined,
      totalSteps: dbTask.totalSteps ?? undefined,
      eta: dbTask.eta ?? undefined,
      errorMessage: dbTask.errorMessage ?? undefined,
      createdAt: dbTask.createdAt,
      startedAt: dbTask.startedAt ?? undefined,
      completedAt: dbTask.completedAt ?? undefined,

      // 生成参数
      mode: dbTask.mode as 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video' | 'quantize',
      prompt: dbTask.prompt || '',
      negativePrompt: dbTask.negativePrompt,
      parameters,
      modelPath: dbTask.modelPath || '',
      vaePath: dbTask.vaePath || undefined,
      llmPath: dbTask.llmPath || undefined,
      loraConfig,
      loraModelDir: dbTask.loraModelDir, // ✅ 从数据库读取 LoRA 模型目录
      inputImagePath: dbTask.inputImagePath,
      maskImagePath: dbTask.maskImagePath,
      logs,
      batchId: dbTask.batchId,
      batchIndex: dbTask.batchIndex,
      batchTotal: dbTask.batchTotal,
      isPaused: dbTask.isPaused,
      retryCount: dbTask.retryCount,
      // 量化任务配置
      quantizeConfig,
    };
  }

  /**
   * 执行任务
   */
  private async executeTask(task: QueueTask): Promise<void> {
    // 监听进程输出，记录到任务日志（仅生成类任务）
    let outputHandler: ((taskId: string, output: string) => void) | null = null;

    try {
      // 更新任务状态为 processing
      await db
        .update(queueTasks)
        .set({
          status: 'processing',
          startedAt: new Date().toISOString(),
        })
        .where(eq(queueTasks.taskId, task.taskId));

      this.runningTasks.set(task.taskId, task);

      // 记录开始执行日志
      this.log(task.taskId, LogLevel.INFO, '开始执行任务', LogSource.QUEUE, {
        mode: task.mode,
        prompt: task.prompt.substring(0, 50) + '...',
        parameters: task.parameters,
      });

      // 监听 SD 生成进度
      const progressHandler = async (taskId: string, progress: number) => {
        console.log(`[TaskQueue] 📊 更新任务 ${taskId} 进度：${progress}%`);
        // 更新数据库中的进度
        await db
          .update(queueTasks)
          .set({
            progress,
          })
          .where(eq(queueTasks.taskId, taskId));
      };

      // 注册进度监听
      this.sdCppWrapper.on('progress', progressHandler);

      if (['txt2img', 'img2img', 'inpaint', 'upscale'].includes(task.mode)) {
        outputHandler = (taskId: string, output: string) => {
          // 过滤掉进度条格式的输出，只记录有意义的日志
          if (output.includes('|') && /\d+\/\d+/.test(output)) {
            // 这是进度条输出，跳过（已有进度事件）
            return;
          }
          // 记录为 INFO 级别日志
          this.log(taskId, LogLevel.INFO, output, LogSource.ENGINE);
        };

        this.sdCppWrapper.on('processOutput', outputHandler);
      }

      // 调用 SD 生成 - 根据 mode 调用不同方法
      let result: any;
      let generationTask: any; // ✅ 提升变量作用域，避免块级作用域问题

      if (task.mode === 'txt2img') {
        // 文生图
        console.log('\n========================================');
        console.log('[TaskQueue] 🎨 准备生成 txt2img 任务:');
        console.log('========================================');
        console.log('原始 prompt:', task.prompt);
        console.log('LoRA 配置 (从数据库):', JSON.stringify(task.loraConfig, null, 2));
        console.log('LoRA 模型目录:', task.loraModelDir);
        console.log('========================================\n');

        generationTask = await this.sdCppWrapper.generateTxt2Img(
          {
            prompt: task.prompt,
            negativePrompt: task.negativePrompt || '',
            modelPath: task.modelPath,
            outputDir:
              task.outputDir || process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs'),
            sampler: task.parameters.sampler,
            steps: task.parameters.steps,
            cfgScale: task.parameters.cfgScale,
            seed: task.parameters.seed,
            width: task.parameters.width,
            height: task.parameters.height,
            batchCount: task.parameters.batchCount || 1,
            batchSize: task.parameters.batchSize || 1,
            loraModelDir: task.loraModelDir, // ✅ 直接从数据库字段读取
            loraConfig: task.loraConfig?.map((l) => ({
              modelPath: l.modelPath,
              weight: l.weight,
              trigger: l.trigger, // ✅ 传递触发词
            })),
            vaePath: task.vaePath,
            llmPath: task.llmPath,
            // 预览相关参数
            enablePreview: task.parameters.enablePreview,
            previewMethod: task.parameters.previewMethod || 'proj',
            previewInterval: task.parameters.previewInterval,
            previewPath: task.parameters.previewPath,
            // ControlNet 参数
            controlNet: task.parameters.controlNet,
          },
          task.taskId,
        ); // 传入外部任务 ID

        result = {
          imageUrl: generationTask.outputPath,
          generationTime: generationTask.completedAt
            ? generationTask.completedAt.getTime() - generationTask.createdAt.getTime()
            : 0,
        };
      } else if (task.mode === 'img2img') {
        // 图生图
        generationTask = await this.sdCppWrapper.generateImg2Img(
          {
            prompt: task.prompt,
            negativePrompt: task.negativePrompt || '',
            modelPath: task.modelPath,
            outputDir:
              task.outputDir || process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs'),
            sampler: task.parameters.sampler,
            steps: task.parameters.steps,
            cfgScale: task.parameters.cfgScale,
            seed: task.parameters.seed,
            width: task.parameters.width,
            height: task.parameters.height,
            inputImagePath: task.inputImagePath || '',
            denoisingStrength: task.parameters.denoisingStrength || 0.75,
            batchCount: task.parameters.batchCount || 1,
            batchSize: task.parameters.batchSize || 1,
            loraModelDir: task.parameters.loraModelDir,
            loraConfig: task.loraConfig?.map((l) => ({
              modelPath: l.modelPath,
              weight: l.weight,
            })),
            vaePath: task.vaePath,
            llmPath: task.llmPath,
            // 预览相关参数
            enablePreview: task.parameters.enablePreview,
            previewMethod: task.parameters.previewMethod || 'proj',
            previewInterval: task.parameters.previewInterval,
            previewPath: task.parameters.previewPath,
            // ControlNet 参数
            controlNet: task.parameters.controlNet,
          },
          task.taskId,
        ); // 传入外部任务 ID

        result = {
          imageUrl: generationTask.outputPath,
          generationTime: generationTask.completedAt
            ? generationTask.completedAt.getTime() - generationTask.createdAt.getTime()
            : 0,
        };
      } else if (task.mode === 'inpaint') {
        // 图像修复
        generationTask = await this.sdCppWrapper.generateInpaint(
          {
            prompt: task.prompt,
            negativePrompt: task.negativePrompt || '',
            modelPath: task.modelPath,
            outputDir:
              task.outputDir || process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs'),
            sampler: task.parameters.sampler,
            steps: task.parameters.steps,
            cfgScale: task.parameters.cfgScale,
            seed: task.parameters.seed,
            width: task.parameters.width,
            height: task.parameters.height,
            inputImagePath: task.inputImagePath || '',
            maskImagePath: task.maskImagePath || '',
            denoisingStrength: task.parameters.denoisingStrength || 0.75,
            batchCount: task.parameters.batchCount || 1,
            batchSize: task.parameters.batchSize || 1,
            loraModelDir: task.parameters.loraModelDir,
            loraConfig: task.loraConfig?.map((l) => ({
              modelPath: l.modelPath,
              weight: l.weight,
            })),
            vaePath: task.vaePath,
            llmPath: task.llmPath,
            // 预览相关参数
            enablePreview: task.parameters.enablePreview,
            previewMethod: task.parameters.previewMethod || 'proj',
            previewInterval: task.parameters.previewInterval,
            previewPath: task.parameters.previewPath,
            // ControlNet 参数
            controlNet: task.parameters.controlNet,
          },
          task.taskId,
        ); // 传入外部任务 ID

        result = {
          imageUrl: generationTask.outputPath,
          generationTime: generationTask.completedAt
            ? generationTask.completedAt.getTime() - generationTask.createdAt.getTime()
            : 0,
        };
      } else if (task.mode === 'video') {
        // 视频生成
        console.log('\n========================================');
        console.log('[TaskQueue] 🎬 准备生成 video 任务:');
        console.log('========================================');
        console.log('Prompt:', task.prompt);
        console.log('Video Frames:', task.parameters.videoFrames);
        console.log('FPS:', task.parameters.fps);
        console.log('========================================\n');

        generationTask = await this.sdCppWrapper.generateVideo(
          {
            prompt: task.prompt,
            negativePrompt: task.negativePrompt || '',
            modelPath: task.modelPath,
            outputDir:
              task.outputDir || process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs'),
            videoFrames: task.parameters.videoFrames || 24,
            fps: task.parameters.fps || 24,
            endImagePath: task.parameters.endImagePath,
            controlVideoPath: task.parameters.controlVideoPath,
            sampler: task.parameters.sampler,
            steps: task.parameters.steps,
            cfgScale: task.parameters.cfgScale,
            seed: task.parameters.seed,
            width: task.parameters.width,
            height: task.parameters.height,
            separatedArchitecture: task.separatedArchitecture,
            vaePath: task.vaePath,
            llmPath: task.llmPath,
          },
          task.taskId,
        );

        result = {
          outputPaths: generationTask.outputPaths || [],
          generationTime: generationTask.completedAt
            ? generationTask.completedAt.getTime() - generationTask.createdAt.getTime()
            : 0,
        };
      } else if (task.mode === 'quantize') {
        // 量化转换任务
        console.log('\n========================================');
        console.log('[TaskQueue]  准备执行 quantize 任务:');
        console.log('========================================');
        console.log('Input Model:', task.quantizeConfig?.inputModelPath);
        console.log('Weight Type:', task.quantizeConfig?.weightType);
        console.log('========================================\n');

        if (!task.quantizeConfig?.inputModelPath) {
          throw new Error('量化任务缺少输入模型路径');
        }

        generationTask = await this.sdCppWrapper.executeConvert({
          modelPath: task.quantizeConfig.inputModelPath,
          outputDir:
            task.quantizeConfig.outputDir ||
            process.env.OUTPUT_DIR ||
            path.join(process.cwd(), 'outputs'),
          outputFileName: task.quantizeConfig.outputFileName,
          weightType: task.quantizeConfig.weightType,
          tensorTypeRules: task.quantizeConfig.tensorTypeRules,
          convertName: task.quantizeConfig.convertName,
          taskId: task.taskId,
        });

        result = {
          outputPath: generationTask.outputPath,
          generationTime: generationTask.completedAt
            ? generationTask.completedAt.getTime() - generationTask.createdAt.getTime()
            : 0,
        };
      } else {
        throw new Error(`不支持的模式：${task.mode}`);
      }

      // 移除进度监听
      this.sdCppWrapper.off('progress', progressHandler);

      // 移除进程输出监听（如果已注册）
      if (outputHandler) {
        this.sdCppWrapper.off('processOutput', outputHandler);
      }

      // 等待任务完成
      if (result.imageUrl) {
        // 记录完成日志
        this.log(task.taskId, LogLevel.INFO, '任务执行完成', LogSource.QUEUE, {
          generationTime: result.generationTime,
          outputPath: result.imageUrl,
          outputPaths: generationTask.outputPaths, // 新增：所有输出路径
        });

        // 任务完成（传入所有输出路径）
        await this.completeTask(task, result, generationTask.outputPaths);
      }
    } catch (error) {
      // 移除进程输出监听（如果已注册）
      if (outputHandler) {
        this.sdCppWrapper.off('processOutput', outputHandler);
      }

      // 记录错误日志
      this.log(task.taskId, LogLevel.ERROR, '任务执行失败', LogSource.QUEUE, {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      await this.failTask(task, error instanceof Error ? error.message : 'Unknown error');
    } finally {
      this.runningTasks.delete(task.taskId);
      this.scheduleNext();
    }
  }

  /**
   * 完成任务（支持多个输出图片和视频）
   */
  private async completeTask(task: QueueTask, result: any, outputPaths?: string[]): Promise<void> {
    const now = new Date().toISOString();

    // ✅ 任务日志已直接写入文件，不再入库

    await db
      .update(queueTasks)
      .set({
        status: 'completed',
        progress: 100,
        phase: 'completed',
        phaseMessage: '生成完成',
        completedAt: now,
        // logs 字段不再保存，前端直接从文件读取
      })
      .where(eq(queueTasks.taskId, task.taskId));

    // 判断是否为视频任务
    const isVideoTask = task.mode === 'video';

    if (isVideoTask) {
      // 视频任务特殊处理
      const videoPaths = outputPaths || [];

      // 检查是否需要FFmpeg合成
      const needsSynthesis = videoPaths.length > 1 && !result.outputVideoPath;

      let finalVideoPath = result.outputVideoPath;

      if (needsSynthesis) {
        console.log('[TaskQueue] 🎬 检测到多帧输出，开始FFmpeg合成...');
        finalVideoPath = await this.synthesizeVideo(
          videoPaths,
          task.taskId,
          task.parameters.fps || 24,
        );
      }

      // 准备输出图像数据（帧序列）
      const outputImages: OutputImage[] = videoPaths.map((path, index) => ({
        path,
        url: `/api/v1/files/output/${path.split('/').pop()}`,
        width: task.parameters.width,
        height: task.parameters.height,
        seed: task.parameters.seed + index,
      }));

      // 更新输出图像到数据库
      await db
        .update(queueTasks)
        .set({
          outputImages: JSON.stringify(outputImages),
          generationTime: result.generationTime,
        })
        .where(eq(queueTasks.taskId, task.taskId));

      // 保存视频专属字段到历史记录
      await db.insert(generationHistory).values({
        taskId: task.taskId,
        mode: 'video',
        prompt: task.prompt,
        negativePrompt: task.negativePrompt || '',
        sampler: task.parameters.sampler,
        steps: task.parameters.steps,
        cfgScale: task.parameters.cfgScale,
        seed: task.parameters.seed,
        width: task.parameters.width,
        height: task.parameters.height,
        imageUrl: outputImages[0]?.url || '', // 使用第一帧作为封面
        status: 'completed',
        generationTime: result.generationTime,
        createdAt: now,
        videoFrames: task.parameters.videoFrames,
        fps: task.parameters.fps,
        endImagePath: task.parameters.endImagePath,
        controlVideoPath: task.parameters.controlVideoPath,
        outputVideoPath: finalVideoPath,
        outputImages: JSON.stringify(outputImages),
      });

      // WebSocket 推送完成事件
      websocketService.broadcast('task:complete', {
        taskId: task.taskId,
        status: 'completed',
        outputVideoPath: finalVideoPath,
        outputImages: outputImages,
        generationTime: result.generationTime,
      });
    } else {
      // 非视频任务的原有逻辑
      // 准备输出图像数据（支持多个）
      const allOutputPaths = outputPaths || (result.imageUrl ? [result.imageUrl] : []);
      const outputImages: OutputImage[] = allOutputPaths.map((path, index) => ({
        path,
        url: `/api/v1/files/output/${path.split('/').pop()}`,
        width: task.parameters.width,
        height: task.parameters.height,
        seed: task.parameters.seed + index,
      }));

      // 更新输出图像到数据库
      await db
        .update(queueTasks)
        .set({
          outputImages: JSON.stringify(outputImages),
          generationTime: result.generationTime,
        })
        .where(eq(queueTasks.taskId, task.taskId));

      // 保存到生成历史（如果有多个图片，创建多条历史记录）
      for (let i = 0; i < outputImages.length; i++) {
        const imageUrlUrl = outputImages[i].url;

        await db.insert(generationHistory).values({
          taskId: task.taskId,
          mode: task.mode,
          prompt: task.prompt,
          negativePrompt: task.negativePrompt,
          sampler: task.parameters.sampler,
          steps: task.parameters.steps,
          cfgScale: task.parameters.cfgScale,
          seed: outputImages[i].seed,
          width: task.parameters.width,
          height: task.parameters.height,
          imageUrl: imageUrlUrl,
          status: 'completed',
          generationTime: result.generationTime,
          createdAt: now,
          batchIndex: i,
          batchTotal: outputImages.length,
        });
      }

      // WebSocket 推送完成事件
      websocketService.broadcast('task:complete', {
        taskId: task.taskId,
        result: {
          ...result,
          outputImages,
        },
      });
    }

    this.broadcastQueueUpdate();
  }

  /**
   * 失败任务
   */
  private async failTask(task: QueueTask, errorMessage: string): Promise<void> {
    const now = new Date().toISOString();

    // ✅ 任务日志已直接写入文件，不再入库

    await db
      .update(queueTasks)
      .set({
        status: 'failed',
        phase: 'completed',
        phaseMessage: `任务失败: ${errorMessage}`,
        errorMessage,
        completedAt: now,
        // logs 字段不再保存，前端直接从文件读取
      })
      .where(eq(queueTasks.taskId, task.taskId));

    // WebSocket 推送失败事件
    websocketService.broadcast('task:error', {
      taskId: task.taskId,
      error: errorMessage,
    });

    this.broadcastQueueUpdate();
  }

  /**
   * 调度下一个任务
   */
  private async scheduleNext(): Promise<void> {
    if (this.isPaused || this.processing) {
      return;
    }

    if (this.runningTasks.size >= this.config.maxConcurrency) {
      return;
    }

    this.processing = true;

    try {
      const nextTask = await this.getNextPendingTask();
      if (nextTask) {
        // ✅ 执行前再次检查内存（量化任务跳过检查）
        if (nextTask.mode !== 'quantize') {
          const memoryCheck = checkMemoryAvailability(nextTask.mode);

          if (!memoryCheck.hasEnoughMemory) {
            console.warn(`[TaskQueue] ⚠️ 内存不足，推迟任务执行:`, memoryCheck.recommendation);

            // 记录日志并延迟重试
            this.log(
              nextTask.taskId,
              LogLevel.WARN,
              `内存不足，推迟执行: ${memoryCheck.recommendation}`,
              LogSource.QUEUE,
            );

            // 5秒后重新调度
            setTimeout(() => {
              this.processing = false;
              this.scheduleNext();
            }, 5000);

            return;
          }
        }

        // 内存充足或量化任务，执行任务
        this.executeTask(nextTask).catch(console.error);
      }
    } finally {
      this.processing = false;
    }
  }

  /**
   * 移除任务
   */
  async removeTask(taskId: string): Promise<boolean> {
    const result = await db.delete(queueTasks).where(eq(queueTasks.taskId, taskId)).returning();

    if (result.length > 0) {
      this.broadcastQueueUpdate();
      return true;
    }
    return false;
  }

  /**
   * 终止正在运行的任务
   */
  async abortTask(taskId: string): Promise<boolean> {
    // 检查是否在运行中
    const task = this.runningTasks.get(taskId);
    if (!task) {
      // 如果不在内存中，尝试从数据库获取并标记为 failed
      const dbTask = await db.query.queueTasks.findFirst({
        where: eq(queueTasks.taskId, taskId),
      });

      if (dbTask && dbTask.status === 'processing') {
        // 更新数据库状态
        await db
          .update(queueTasks)
          .set({
            status: 'aborted',
            phase: 'completed', // ✅ 添加：终止时也将阶段标记为completed
            phaseMessage: '任务被用户终止', // ✅ 添加：记录终止信息
            errorMessage: '任务被用户终止',
            completedAt: new Date().toISOString(),
          })
          .where(eq(queueTasks.taskId, taskId));

        this.broadcastQueueUpdate();
        return true;
      }
      return false;
    }

    // 记录终止日志
    this.log(taskId, LogLevel.INFO, '任务被用户终止', LogSource.QUEUE);

    // 从运行中移除
    this.runningTasks.delete(taskId);

    // 更新数据库状态
    await db
      .update(queueTasks)
      .set({
        status: 'aborted',
        phase: 'completed', // ✅ 添加：终止时也将阶段标记为completed
        phaseMessage: '任务被用户终止', // ✅ 添加：记录终止信息
        errorMessage: '任务被用户终止',
        completedAt: new Date().toISOString(),
      })
      .where(eq(queueTasks.taskId, taskId));

    this.broadcastQueueUpdate();
    return true;
  }

  /**
   * 清空队列
   */
  async clearQueue(): Promise<number> {
    const result = await db.delete(queueTasks).where(eq(queueTasks.status, 'pending')).returning();
    this.broadcastQueueUpdate();
    return result.length;
  }

  /**
   * 暂停队列
   */
  pause(): void {
    this.isPaused = true;
    this.broadcastQueueUpdate();
  }

  /**
   * 恢复队列
   */
  resume(): void {
    this.isPaused = false;
    this.scheduleNext();
  }

  /**
   * 重新排序任务
   */
  async reorderTask(taskId: string, newPriority: number): Promise<void> {
    await db.update(queueTasks).set({ priority: newPriority }).where(eq(queueTasks.taskId, taskId));

    this.broadcastQueueUpdate();
  }

  /**
   * 获取队列状态
   */
  async getQueueStatus(): Promise<{
    total: number;
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    tasks: QueueTask[];
  }> {
    const allTasks = await db.query.queueTasks.findMany({
      orderBy: [desc(queueTasks.priority), desc(queueTasks.createdAt)],
    });

    const pending = allTasks.filter((t) => t.status === 'pending').length;
    const processing = allTasks.filter((t) => t.status === 'processing').length;
    const completed = allTasks.filter((t) => t.status === 'completed').length;
    const failed = allTasks.filter((t) => t.status === 'failed').length;

    return {
      total: allTasks.length,
      pending,
      processing,
      completed,
      failed,
      tasks: allTasks.map((t) => {
        const parameters: GenerationParameters = t.parameters
          ? JSON.parse(t.parameters)
          : { sampler: 'euler_a', steps: 20, cfgScale: 7.5, seed: -1, width: 512, height: 512 };

        const loraConfig: LoraConfig[] | undefined = t.loraConfig
          ? JSON.parse(t.loraConfig)
          : undefined;

        const logs: LogEntry[] = t.logs ? JSON.parse(t.logs) : [];

        const outputImages: OutputImage[] | undefined = t.outputImages
          ? JSON.parse(t.outputImages)
          : undefined;

        return {
          id: t.id,
          taskId: t.taskId,
          priority: t.priority,
          status: t.status as TaskStatus,
          progress: t.progress,
          currentStep: t.currentStep ?? undefined,
          totalSteps: t.totalSteps ?? undefined,
          eta: t.eta ?? undefined,
          errorMessage: t.errorMessage ?? undefined,
          createdAt: t.createdAt,
          startedAt: t.startedAt ?? undefined,
          completedAt: t.completedAt ?? undefined,

          // 生成参数
          mode: t.mode as 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video',
          prompt: t.prompt || '',
          negativePrompt: t.negativePrompt,
          parameters,
          modelPath: t.modelPath || '',
          loraConfig,
          inputImagePath: t.inputImagePath,
          maskImagePath: t.maskImagePath,
          outputImages,
          logs,
          batchId: t.batchId,
          batchIndex: t.batchIndex,
          batchTotal: t.batchTotal,
          isPaused: t.isPaused,
          retryCount: t.retryCount,
          generationTime: t.generationTime,
        };
      }),
    };
  }

  /**
   * 检查FFmpeg可用性
   */
  private async isFFmpegAvailable(): Promise<boolean> {
    try {
      const { $ } = await import('bun');
      await $`ffmpeg -version`.quiet();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * FFmpeg视频合成：将帧序列合成为MP4视频
   */
  private async synthesizeVideo(
    framePaths: string[],
    taskId: string,
    fps: number,
  ): Promise<string | undefined> {
    // 检查FFmpeg可用性
    if (!(await this.isFFmpegAvailable())) {
      console.warn('[TaskQueue] ⚠️  FFmpeg不可用，跳过视频合成，仅保留帧序列');
      return undefined;
    }

    const outputDir = process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs');
    const outputPath = path.join(outputDir, `video_${taskId}.mp4`);

    try {
      // 构建FFmpeg命令
      // 使用glob模式匹配所有帧文件
      const firstFramePath = framePaths[0];
      const pattern = firstFramePath.replace(/_\d+\.png$/, '_*.png');

      const ffmpegCmd = [
        'ffmpeg',
        '-y', // 覆盖输出文件
        '-framerate',
        String(fps),
        '-pattern_type',
        'glob',
        '-i',
        pattern,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'medium',
        '-crf',
        '23',
        outputPath,
      ];

      console.log('[TaskQueue] 🎬 FFmpeg命令:', ffmpegCmd.join(' '));

      // 执行FFmpeg
      const { $ } = await import('bun');
      await $`${ffmpegCmd}`;

      console.log('[TaskQueue] ✅ 视频合成完成:', outputPath);
      return outputPath;
    } catch (error) {
      console.error('[TaskQueue] ❌ FFmpeg合成失败:', error);
      return undefined; // 返回undefined表示合成失败，但帧序列仍可用
    }
  }

  /**
   * 广播队列更新
   */
  private broadcastQueueUpdate(): void {
    websocketService.broadcast('queue:update', {});
  }
}

/**
 * 清理所有运行中的任务（主进程退出时调用）
 */
export async function cleanupRunningTasks(): Promise<void> {
  try {
    console.log('[TaskQueue] 开始清理运行中的任务...');
    
    // 查询所有 status='processing' 的任务
    const runningTasks = await db.query.queueTasks.findMany({
      where: eq(queueTasks.status, 'processing'),
    });
    
    if (runningTasks.length === 0) {
      console.log('[TaskQueue] 没有需要清理的运行中任务');
      return;
    }
    
    console.log(`[TaskQueue] 发现 ${runningTasks.length} 个运行中的任务，标记为已终止`);
    
    // 批量更新这些任务的状态为 aborted
    for (const task of runningTasks) {
      await db
        .update(queueTasks)
        .set({
          status: 'aborted',
          phase: 'completed',
          phaseMessage: '主进程退出，任务被自动终止',
          errorMessage: '主进程退出，任务被自动终止',
          completedAt: new Date().toISOString(),
        })
        .where(eq(queueTasks.taskId, task.taskId));
      
      console.log(`[TaskQueue] 任务 ${task.taskId} 已标记为已终止`);
    }
    
    console.log('[TaskQueue] 任务清理完成');
  } catch (error) {
    console.error('[TaskQueue] 清理运行中任务失败:', error);
  }
}

// 导出单例
let taskQueueInstance: TaskQueue | null = null;

export function getTaskQueue(sdCppWrapper: SdCppWrapper): TaskQueue {
  if (!taskQueueInstance) {
    taskQueueInstance = new TaskQueue(sdCppWrapper);
  }
  return taskQueueInstance;
}
