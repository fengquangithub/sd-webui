import { ProcessManager, ProcessStatus, type ProcessOptions } from './processManager';
import { OutputParser } from './outputParser';
import { CommandBuilder, type Txt2ImgParams } from './commandBuilder';
import { EventEmitter } from 'events';
import * as fs from 'fs';
import { mkdir } from 'fs/promises';
import { dirname, extname, basename, join } from 'path';
import path from 'path';
import { db } from '../db/database';
import { queueTasks } from '../db/schema';
import { eq } from 'drizzle-orm';

/**
 * 生成任务状态
 */
export interface GenerationTask {
  /** 任务 ID */
  id: string;
  /** 任务状态 */
  status: 'pending' | 'running' | 'completed' | 'failed' | 'aborted';
  /** 进度 (0-100) */
  progress: number;
  /** 正向提示词 */
  prompt: string;
  /** 负向提示词 */
  negativePrompt?: string;
  /** 生成的图片路径（支持多个） */
  outputPath?: string;
  /** 所有生成的图片路径（用于 batch） */
  outputPaths?: string[];
  /** 预览图片路径 */
  previewPath?: string;
  /** 错误消息 */
  error?: string;
  /** 任务日志 */
  logs?: string[];
  /** 创建时间 */
  createdAt: Date;
  /** 完成时间 */
  completedAt?: Date;
  /** 使用的参数 */
  params: Txt2ImgParams | any;
  /** 当前阶段 */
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
  /** 阶段描述 */
  phaseMessage?: string;
  /** 元数据（包含时间等信息） */
  metadata?: {
    // 各阶段耗时（秒）
    modelLoadTime?: number; // 模型加载时间
    promptProcessTime?: number; // 提示词处理时间
    samplingTime?: number; // 采样时间
    decodingTime?: number; // 解码时间
    savingTime?: number; // 保存时间
    totalTime?: number; // 总时间
    [key: string]: any; // 其他元数据
  };
}

/**
 * 生成事件
 */
export interface GenerationEvents {
  start: [taskId: string];
  progress: [taskId: string, progress: number];
  phaseChange: [taskId: string, phase: string, phaseMessage?: string, timingInfo?: any];
  complete: [taskId: string, outputPath: string];
  error: [taskId: string, error: string];
  aborted: [taskId: string];
}

/**
 * img2img 参数（简化定义，仅用于类型检查）
 */
interface Img2ImgParams extends Txt2ImgParams {
  inputImagePath: string;
  denoisingStrength?: number;
  maskImagePath?: string; // 图像修复时使用
}

/**
 * upscale 参数（简化定义，仅用于类型检查）
 */
interface UpscaleParams {
  inputImagePath: string;
  upscaleFactor?: number;
  outputDir: string;
}

/**
 * stable-diffusion.cpp 封装器
 *
 * 整合 ProcessManager、OutputParser、CommandBuilder，提供高级 API
 */
export class SdCppWrapper extends EventEmitter {
  private processManager: ProcessManager | null = null;
  private outputParser: OutputParser;
  private commandBuilder: CommandBuilder;
  private currentTask: GenerationTask | null = null;
  private readonly executable: string;
  private readonly outputDir: string;
  // 当前任务的日志文件路径
  private currentLogFilePath: string | null = null;
  // 阶段时间追踪
  private phaseStartTime: Map<string, number> = new Map();
  private stageTimings: Map<string, number> = new Map();
  // 执行超时时间（秒）
  private maxExecutionTime: number = 3600; // 默认 60 分钟

  constructor(options: {
    executable?: string;
    outputDir: string;
    memoryLimit?: number;
    maxExecutionTime?: number;
  }) {
    super();
    this.executable = options.executable ?? 'stable-diffusion';
    this.outputDir = options.outputDir;
    this.maxExecutionTime = options.maxExecutionTime ?? 3600; // 使用配置的超时时间
    this.outputParser = new OutputParser();
    this.commandBuilder = new CommandBuilder(this.executable);
  }

  /**
   * 执行 txt2img 生成任务
   */
  async generateTxt2Img(params: Txt2ImgParams, externalTaskId?: string): Promise<GenerationTask> {
    return this.executeGeneration('txt2img', params, externalTaskId);
  }

  /**
   * 执行 img2img 生成任务
   */
  async generateImg2Img(params: Img2ImgParams, externalTaskId?: string): Promise<GenerationTask> {
    return this.executeGeneration('img2img', params, externalTaskId);
  }

  /**
   * 执行 inpaint 生成任务（图像修复）
   */
  async generateInpaint(params: Img2ImgParams, externalTaskId?: string): Promise<GenerationTask> {
    return this.executeGeneration('inpaint', params, externalTaskId);
  }

  /**
   * 执行视频生成任务
   */
  async generateVideo(params: any, externalTaskId?: string): Promise<GenerationTask> {
    return this.executeGeneration('video', params, externalTaskId);
  }

  /**
   * 获取当前任务
   */
  getTask(taskId: string): GenerationTask | null {
    if (this.currentTask && this.currentTask.id === taskId) {
      return this.currentTask;
    }
    return null;
  }

  /**
   * 执行生成任务（内部方法）
   */
  private async executeGeneration(
    mode: 'txt2img' | 'img2img' | 'inpaint' | 'video',
    params: Txt2ImgParams | Img2ImgParams | any,
    externalTaskId?: string, // 外部传入的任务 ID
  ): Promise<GenerationTask> {
    // 验证参数
    const validation = CommandBuilder.validateParams(params);
    if (!validation.valid) {
      throw new Error(`参数验证失败：${validation.errors.join(', ')}`);
    }

    // 检查是否有正在运行的任务
    if (this.currentTask && this.currentTask.status === 'running') {
      throw new Error('已有任务正在运行，请先中止当前任务');
    }

    // 创建任务（优先使用外部传入的 ID）
    const taskId = externalTaskId || this.generateTaskId();

    // 创建日志目录和文件路径
    const logDir = path.join(this.outputDir, 'task-logs');
    await mkdir(logDir, { recursive: true });
    this.currentLogFilePath = path.join(logDir, `${taskId}.log`);

    console.log(`[SdCppWrapper] 📝 任务日志文件：${this.currentLogFilePath}`);

    // 计算预览路径
    const previewPath = (params as any).enablePreview
      ? (params as any).previewPath || path.join(params.outputDir, `${taskId}_preview.png`)
      : undefined;

    this.currentTask = {
      id: taskId,
      status: 'running',
      progress: 0,
      prompt: params.prompt,
      negativePrompt: params.negativePrompt,
      createdAt: new Date(),
      params,
      previewPath,
    };

    console.log(`[SdCppWrapper] 开始任务：${taskId} (${mode})`);
    this.emit('start', taskId);

    try {
      // 构建命令
      console.log(`\n[SdCppWrapper] 🔧 正在构建命令行参数...`);

      // 打印原始 prompt 和 LoRA 配置
      console.log('\n========================================');
      console.log('[SdCppWrapper] 🎨 提示词处理:');
      console.log('========================================');
      console.log('原始 prompt:', params.prompt);
      console.log('LoRA 配置 (params.loraConfig):', JSON.stringify(params.loraConfig, null, 2));
      console.log(
        'LoRA 配置中的 trigger:',
        params.loraConfig?.map((l: any) => l.trigger),
      );
      console.log('LoRA 模型目录:', params.loraModelDir);
      console.log('========================================\n');

      // 为参数添加 taskId
      const paramsWithTaskId = {
        ...params,
        taskId,
      };

      // 读取性能优化设置并应用到参数
      try {
        const { db } = await import('../db/database');
        const { settings: settingsTable } = await import('../db/schema');
        const { eq } = await import('drizzle-orm');

        const offloadToCpuSetting = await db.query.settings.findFirst({
          where: eq(settingsTable.key, 'performanceOptimization.offloadToCpu'),
        });
        const mmapSetting = await db.query.settings.findFirst({
          where: eq(settingsTable.key, 'performanceOptimization.mmap'),
        });
        const faSetting = await db.query.settings.findFirst({
          where: eq(settingsTable.key, 'performanceOptimization.fa'),
        });

        if (offloadToCpuSetting?.value === 'true') {
          console.log('[SdCppWrapper] 🧠 启用 CPU Offload（卸载到CPU）');
          (paramsWithTaskId as any).offloadToCpu = true;
        }

        if (mmapSetting?.value !== 'false') {
          // 默认启用
          console.log('[SdCppWrapper] 💾 启用 MMAP（内存映射）');
          (paramsWithTaskId as any).mmap = true;
        }

        if (faSetting?.value === 'true') {
          console.log('[SdCppWrapper] ⚡ 启用 Flash Attention（快速注意力）');
          (paramsWithTaskId as any).fa = true;
        }
      } catch (error) {
        console.warn('[SdCppWrapper] 读取性能设置失败:', error);
      }

      const command =
        mode === 'txt2img'
          ? this.commandBuilder.buildTxt2Img(paramsWithTaskId as Txt2ImgParams & { taskId: string })
          : mode === 'inpaint'
            ? this.commandBuilder.buildInpaint(
                paramsWithTaskId as any, // inpaint 模式需要 maskImagePath
              )
            : mode === 'video'
              ? this.commandBuilder.buildVideoGen(
                  paramsWithTaskId as any, // video 模式需要视频参数
                )
              : this.commandBuilder.buildImg2Img(
                  paramsWithTaskId as Img2ImgParams & { taskId: string },
                );

      console.log(`\n[SdCppWrapper] 📋 完整命令信息:`);
      console.log('========================================');
      console.log('可执行文件:', this.executable);
      console.log('完整命令数组:');
      command.forEach((arg, index) => {
        console.log(`  [${index}]: ${arg}`);
      });
      console.log('\n格式化后的命令:');
      console.log(CommandBuilder.formatCommand(command));
      console.log('========================================\n');

      // 创建进程管理器
      console.log(`[SdCppWrapper] ⚙️ 正在创建进程管理器...`);

      // 创建任务日志文件路径
      const logDir = path.join(this.outputDir, 'task-logs');
      await mkdir(logDir, { recursive: true });
      const logFilePath = path.join(logDir, `${taskId}.log`);
      console.log(`[SdCppWrapper] 📝 任务日志文件：${logFilePath}`);

      // 保存日志文件路径以便后续读取
      this.currentLogFilePath = logFilePath;

      const processOptions: ProcessOptions = {
        id: taskId,
        executable: this.executable,
        cwd: process.cwd(),
        memoryLimit: 14000, // 14GB for M1 16GB
        maxExecutionTime: 3600, // 60 分钟 - 本地生成可能很慢，设置超长超时
        autoRestart: 0,
        logFilePath: logFilePath, // 重定向日志到文件
      };

      this.processManager = new ProcessManager(processOptions);
      console.log(`[SdCppWrapper] ✅ 进程管理器已创建`);

      // 设置事件监听（注意：重定向到文件后，processOutput 事件不再触发）
      console.log(`[SdCppWrapper] 👂 正在设置进程监听器...`);
      this.setupProcessListeners(taskId);
      console.log(`[SdCppWrapper] ✅ 进程监听器已设置`);

      // 启动进程（去掉第一个可执行文件参数）
      console.log(`\n[SdCppWrapper] 🚀 准备启动进程...`);
      console.log('  - 可执行文件:', this.executable);
      console.log('  - 参数数量:', command.slice(1).length);
      console.log('  - 工作目录:', process.cwd());

      await this.processManager.start(command.slice(1));
      console.log(`[SdCppWrapper] ✅ 进程已成功启动，PID:`, this.processManager.getPid());

      // 等待任务完成
      const result = await this.waitForCompletion(taskId);

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`[SdCppWrapper] 任务失败：${taskId}`, errorMessage);

      if (this.currentTask) {
        this.currentTask.status = 'failed';
        this.currentTask.error = errorMessage;
        this.currentTask.completedAt = new Date();
      }

      this.emit('error', taskId, errorMessage);
      throw error;
    } finally {
      // ✅ 清理进程和资源，释放 GPU 状态
      this.cleanup();
    }
  }

  /**
   * 执行 upscale 超分辨率任务
   */
  async generateUpscale(params: any): Promise<GenerationTask> {
    // 检查是否有正在运行的任务
    if (this.currentTask && this.currentTask.status === 'running') {
      throw new Error('已有任务正在运行，请先中止当前任务');
    }

    // 创建任务（优先使用传入的taskId，保持与数据库一致）
    const taskId = params.taskId || this.generateTaskId();

    // ✅ 计算预览路径（与txt2img保持一致）
    const previewPath = params.enablePreview
      ? params.previewPath || path.join(params.outputDir, `${taskId}_preview.png`)
      : undefined;

    this.currentTask = {
      id: taskId,
      status: 'running',
      progress: 0,
      prompt: '',
      createdAt: new Date(),
      params: {
        ...params,
        mode: 'upscale', // ✅ 明确设置任务模式
      },
      previewPath, // ✅ 添加previewPath
    };

    console.log(`[SdCppWrapper] 开始 upscale 任务：${taskId}`);
    this.emit('start', taskId);

    try {
      // 构建命令（现在是异步的）
      const paramsWithTaskId = {
        ...params,
        taskId,
      };
      const command = await this.commandBuilder.buildUpscale(
        paramsWithTaskId as UpscaleParams & { taskId: string },
      );
      console.log(`[SdCppWrapper] 执行命令：${CommandBuilder.formatCommand(command)}`);

      // 创建进程管理器
      const processOptions: ProcessOptions = {
        id: taskId,
        executable: this.executable,
        cwd: process.cwd(),
        memoryLimit: 14000, // 14GB for M1 16GB
        maxExecutionTime: 3600, // 60 分钟 - 本地生成可能很慢，设置超长超时
        autoRestart: 0,
      };

      this.processManager = new ProcessManager(processOptions);

      // 设置事件监听
      this.setupProcessListeners(taskId);

      // 启动进程（去掉第一个可执行文件参数）
      await this.processManager.start(command.slice(1));

      // 等待任务完成
      const result = await this.waitForCompletion(taskId);

      // ✅ 触发 complete 事件（与 generate 方法保持一致）
      if (result.status === 'completed' && result.outputPath) {
        console.log(`[SdCppWrapper] 🎉 触发 complete 事件：${taskId}`);
        this.emit('complete', taskId, result.outputPath);
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`[SdCppWrapper] upscale 任务失败：${taskId}`, errorMessage);

      if (this.currentTask) {
        this.currentTask.status = 'failed';
        this.currentTask.error = errorMessage;
        this.currentTask.completedAt = new Date();
      }

      this.emit('error', taskId, errorMessage);
      throw error;
    } finally {
      // ✅ 清理进程和资源，释放 GPU 状态
      this.cleanup();
    }
  }

  /**
   * 中止当前任务
   */
  abort(): boolean {
    if (!this.processManager || !this.currentTask) {
      return false;
    }

    console.log(`[SdCppWrapper] 中止任务：${this.currentTask.id}`);

    this.processManager.stop();
    this.currentTask.status = 'aborted';
    this.currentTask.completedAt = new Date();

    this.emit('aborted', this.currentTask.id);
    return true;
  }

  /**
   * 执行量化模型转换任务
   */
  async executeConvert(params: {
    modelPath: string;
    outputDir: string;
    outputFileName?: string;
    weightType?: string;
    tensorTypeRules?: string;
    convertName?: string;
    taskId?: string;
  }): Promise<GenerationTask> {
    // 检查是否有正在运行的任务
    if (this.currentTask && this.currentTask.status === 'running') {
      throw new Error('已有任务正在运行，请先中止当前任务');
    }

    // 创建任务ID
    const taskId = params.taskId || this.generateTaskId();

    // 创建任务对象
    this.currentTask = {
      id: taskId,
      status: 'running',
      progress: 0,
      prompt: `Quantize: ${path.basename(params.modelPath)}`,
      createdAt: new Date(),
      params: {
        ...params,
        mode: 'convert',
      },
    };

    console.log(`[SdCppWrapper] 开始量化转换任务：${taskId}`);
    console.log(`[SdCppWrapper] 输入模型: ${params.modelPath}`);
    console.log(`[SdCppWrapper] 输出目录: ${params.outputDir}`);
    if (params.weightType) console.log(`[SdCppWrapper] 权重类型: ${params.weightType}`);
    if (params.tensorTypeRules) console.log(`[SdCppWrapper] Tensor规则: ${params.tensorTypeRules}`);

    this.emit('start', taskId);

    try {
      // 构建命令
      const command = this.commandBuilder.buildConvert(params);

      console.log(`\n[SdCppWrapper] 📋 Convert 完整命令信息:`);
      console.log('========================================');
      console.log('可执行文件:', this.executable);
      console.log('完整命令数组:');
      command.forEach((arg, index) => {
        console.log(`  [${index}]: ${arg}`);
      });
      console.log('\n格式化后的命令:');
      console.log(CommandBuilder.formatCommand(command));
      console.log('========================================\n');

      // 创建进程管理器
      console.log(`[SdCppWrapper] ⚙️ 正在创建进程管理器...`);

      // 创建任务日志文件路径
      const logDir = path.join(this.outputDir, 'task-logs');
      await mkdir(logDir, { recursive: true });
      const logFilePath = path.join(logDir, `${taskId}.log`);
      console.log(`[SdCppWrapper] 📝 任务日志文件：${logFilePath}`);

      // 保存日志文件路径
      this.currentLogFilePath = logFilePath;

      const processOptions: ProcessOptions = {
        id: taskId,
        executable: this.executable,
        cwd: process.cwd(),
        memoryLimit: 14000,
        maxExecutionTime: 3600,
        autoRestart: 0,
        logFilePath: logFilePath,
      };

      this.processManager = new ProcessManager(processOptions);
      console.log(`[SdCppWrapper] ✅ 进程管理器已创建`);

      // 设置事件监听
      console.log(`[SdCppWrapper] 👂 正在设置进程监听器...`);
      this.setupProcessListeners(taskId);
      console.log(`[SdCppWrapper] ✅ 进程监听器已设置`);

      // 启动进程
      console.log(`\n[SdCppWrapper] 🚀 准备启动 convert 进程...`);
      await this.processManager.start(command.slice(1));
      console.log(`[SdCppWrapper] ✅ 进程已成功启动，PID:`, this.processManager.getPid());

      // 等待任务完成
      const result = await this.waitForCompletion(taskId);

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`[SdCppWrapper] Convert 任务失败：${taskId}`, errorMessage);

      if (this.currentTask) {
        this.currentTask.status = 'failed';
        this.currentTask.error = errorMessage;
        this.currentTask.completedAt = new Date();
      }

      this.emit('error', taskId, errorMessage);
      throw error;
    } finally {
      // ⚠️ 不要立即清理 currentTask，保持任务状态可供前端查询
      // cleanup() 会在下次任务启动时被调用（检查是否有正在运行的任务）
      // 只清理进程管理器，保留任务状态
      if (this.processManager) {
        this.processManager.stop();
        this.processManager.removeAllListeners();
        this.processManager = null;
      }
    }
  }

  /**
   * 获取当前任务状态
   */
  getCurrentTask(): GenerationTask | null {
    return this.currentTask;
  }

  /**
   * 获取任务历史
   */
  getTaskHistory(): GenerationTask[] {
    // 实际应用中应该持久化到数据库
    return this.currentTask ? [this.currentTask] : [];
  }

  /**
   * 设置进程监听器
   */
  private setupProcessListeners(taskId: string): void {
    if (!this.processManager) return;

    // 初始化阶段
    this.updatePhase(taskId, 'initializing', '正在初始化任务...');

    this.processManager.on('progress', (progress: number) => {
      console.log(`[SdCppWrapper] 任务 ${taskId} 进度：${progress}%`);

      if (this.currentTask) {
        this.currentTask.progress = progress;
      }

      this.emit('progress', taskId, progress);

      // ✅ 直接更新数据库,支持所有任务类型(包括upscale)
      this.updateTaskProgressInDb(taskId, progress).catch((err: unknown) => {
        console.error('[SdCppWrapper] 更新任务进度到数据库失败:', err);
      });
    });

    this.processManager.on('output', (data: string) => {
      // 清理控制字符和 ANSI 转义序列
      const cleanedData = data
        .replace(/[\x00-\x1F]/g, '') // 移除控制字符
        .replace(/\r/g, '') // 移除回车符
        .trim();

      if (cleanedData.length > 0) {
        // console.log(`[SdCppWrapper] 📝 收到输出：${cleanedData.substring(0, 200)}`);
        const parsed = this.outputParser.parseLine(cleanedData);

        // 发射进程输出事件，供上层记录日志
        this.emit('processOutput', taskId, cleanedData);

        // 检测阶段变化
        this.detectAndEmitPhaseChange(taskId, cleanedData);

        // console.log(`[SdCppWrapper] 🔍 解析结果:`, parsed);

        // 处理解析结果
        if (parsed.progress !== undefined && this.currentTask) {
          console.log(`[SdCppWrapper] 📊 更新进度：${parsed.progress}%`);
          this.currentTask.progress = parsed.progress;
          this.emit('progress', this.currentTask.id, parsed.progress);
        }

        // 记录阶段时间
        if (parsed.stageTime !== undefined && this.currentTask) {
          console.log(`[SdCppWrapper] ⏱️ 阶段耗时：${parsed.stageTime}s`);
          if (!this.currentTask.metadata) {
            this.currentTask.metadata = {};
          }
          this.currentTask.metadata.lastStageTime = parsed.stageTime;
        }

        // 记录总时间
        if (parsed.totalTime !== undefined && this.currentTask) {
          console.log(`[SdCppWrapper] ⏱️ 总耗时：${parsed.totalTime}s`);
          if (!this.currentTask.metadata) {
            this.currentTask.metadata = {};
          }
          this.currentTask.metadata.totalGenerationTime = parsed.totalTime;
        }

        // 解析额外参数
        const params = this.outputParser.parseParameters(cleanedData);
        if (params && this.currentTask) {
          // 可以在这里记录使用的实际参数
        }
      }
    });

    this.processManager.on('error', (error: Error) => {
      console.error(`[SdCppWrapper] 任务 ${taskId} 错误：`, error.message);

      if (this.currentTask) {
        this.currentTask.error = error.message;
      }
    });

    this.processManager.on('complete', (exitCode: number) => {
      console.log(`[SdCppWrapper] 任务 ${taskId} 完成，退出码：${exitCode}`);

      if (this.currentTask) {
        // 从缓冲区提取输出路径
        const buffer = this.processManager?.getBuffer() || [];
        const outputPaths: string[] = [];
        for (const line of buffer) {
          const outputPath = this.outputParser.extractOutputPath(line);
          if (outputPath) {
            outputPaths.push(outputPath);
          }
        }

        // 判断任务是否真正成功
        const hasSuccessMarker = this.hasSuccessfulImageSave(buffer);
        const isSuccess = exitCode === 0 || (hasSuccessMarker && outputPaths.length > 0);

        if (isSuccess) {
          this.currentTask.status = 'completed';
          this.currentTask.progress = 100;
          this.currentTask.outputPaths = outputPaths;

          if (outputPaths.length > 0) {
            this.currentTask.outputPath = outputPaths[0];
          }

          // 如果退出码非0但有成功标志，记录警告
          if (exitCode !== 0) {
            console.warn(
              `[SdCppWrapper] ⚠️ 任务 ${taskId} 虽然退出码为 ${exitCode}，但检测到图片已成功保存，判定为成功（底层库 Metal GPU 清理 bug）`,
            );
          }

          console.log(`[SdCppWrapper] 📦 任务 ${taskId} 共有 ${outputPaths.length} 个输出文件`);
        } else {
          this.currentTask.status = 'failed';
          this.currentTask.error = `进程异常退出，代码：${exitCode}`;
        }

        this.currentTask.completedAt = new Date();

        // ✅ 同步任务完成状态到数据库
        const status = this.currentTask.status;
        const progress = this.currentTask.progress;
        const completedAt = this.currentTask.completedAt.toISOString();
        const errorMessage = this.currentTask.error || null;
        const outputImages = this.currentTask.outputPaths?.length
          ? JSON.stringify(this.currentTask.outputPaths.map((p: string) => ({ path: p })))
          : null;

        db.update(queueTasks)
          .set({
            status: status === 'completed' ? 'completed' : 'failed',
            progress,
            completedAt,
            errorMessage,
            outputImages,
          })
          .where(eq(queueTasks.taskId, taskId))
          .catch((err: unknown) => {
            console.error('[SdCppWrapper] 更新任务完成状态到数据库失败:', err);
          });
      }
    });

    this.processManager.on('stopped', () => {
      console.log(`[SdCppWrapper] 任务 ${taskId} 已停止`);
    });

    this.processManager.on('memoryWarning', (usage: number) => {
      console.warn(`[SdCppWrapper] 内存警告：${usage}%`);
    });

    this.processManager.on('timeout', () => {
      console.warn(`[SdCppWrapper] 任务 ${taskId} 超时`);

      if (this.currentTask) {
        this.currentTask.error = '任务执行超时';
      }
    });
  }

  /**
   * 检查是否有成功保存图像的标志（忽略退出码）
   */
  private hasSuccessfulImageSave(buffer: string[]): boolean {
    const successPatterns = [/save result image.*?success/i, /\d+\/\d+ images saved/i];

    for (const line of buffer) {
      for (const pattern of successPatterns) {
        if (pattern.test(line)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * 等待任务完成
   */
  private waitForCompletion(taskId: string): Promise<GenerationTask> {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        if (!this.currentTask) {
          clearInterval(checkInterval);
          reject(new Error('任务不存在'));
          return;
        }

        if (this.currentTask.status === 'completed') {
          clearInterval(checkInterval);
          resolve(this.currentTask);
        } else if (this.currentTask.status === 'failed') {
          clearInterval(checkInterval);
          reject(new Error(this.currentTask.error || '任务失败'));
        } else if (this.currentTask.status === 'aborted') {
          clearInterval(checkInterval);
          resolve(this.currentTask);
        }
      }, 100);

      // 设置超时（使用配置的 maxExecutionTime，单位秒）
      setTimeout(() => {
        if (this.currentTask && this.currentTask.status === 'running') {
          clearInterval(checkInterval);
          reject(new Error('任务等待超时'));
        }
      }, this.maxExecutionTime * 1000);
    });
  }

  /**
   * 生成任务 ID
   */
  private generateTaskId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * 获取当前任务的日志文件路径
   */
  getLogFilePath(): string | null {
    return this.currentLogFilePath;
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    if (this.processManager) {
      this.processManager.stop();
      this.processManager.removeAllListeners();
      this.processManager = null;
    }

    this.currentTask = null;
    this.currentLogFilePath = null;
    this.phaseStartTime.clear();
    this.stageTimings.clear();
    this.removeAllListeners();
  }

  /**
   * 更新任务阶段并记录时间
   */
  private updatePhase(taskId: string, phase: GenerationTask['phase'], message: string): void {
    if (!this.currentTask) return;

    const now = Date.now();
    const prevPhase = this.currentTask.phase;

    // 如果离开上一个阶段，记录耗时
    if (prevPhase && prevPhase !== phase) {
      const startTime = this.phaseStartTime.get(prevPhase);
      if (startTime) {
        const duration = (now - startTime) / 1000; // 转换为秒
        console.log(`[SdCppWrapper] ⏱️ 阶段 "${prevPhase}" 耗时：${duration.toFixed(2)}s`);

        // 存储阶段时间到元数据
        if (prevPhase === 'loading_model') {
          if (!this.currentTask.metadata) this.currentTask.metadata = {};
          this.currentTask.metadata.modelLoadTime = duration;
          console.log(`[SdCppWrapper] 📦 记录模型加载时间：${duration.toFixed(2)}s`);
        } else if (prevPhase === 'processing_prompt') {
          if (!this.currentTask.metadata) this.currentTask.metadata = {};
          this.currentTask.metadata.promptProcessTime = duration;
          console.log(`[SdCppWrapper] 📝 记录提示词处理时间：${duration.toFixed(2)}s`);
        } else if (
          prevPhase === 'sampling' ||
          prevPhase === 'sampling_complete' ||
          prevPhase === 'latent_complete'
        ) {
          if (!this.currentTask.metadata) this.currentTask.metadata = {};
          this.currentTask.metadata.samplingTime = duration;
          console.log(`[SdCppWrapper] 🎨 记录采样时间：${duration.toFixed(2)}s`);
        } else if (prevPhase === 'decoding' || prevPhase === 'decode_complete') {
          if (!this.currentTask.metadata) this.currentTask.metadata = {};
          this.currentTask.metadata.decodingTime = duration;
          console.log(`[SdCppWrapper] 🔓 记录解码时间：${duration.toFixed(2)}s`);
        } else if (prevPhase === 'saving') {
          if (!this.currentTask.metadata) this.currentTask.metadata = {};
          this.currentTask.metadata.savingTime = duration;
          console.log(`[SdCppWrapper] 💾 记录保存时间：${duration.toFixed(2)}s`);
        }
      }
    }

    // 更新任务阶段
    this.currentTask.phase = phase;
    this.currentTask.phaseMessage = message;

    // 记录新阶段的开始时间
    this.phaseStartTime.set(phase!, now);

    // 计算总时间
    const totalTime = Array.from(this.stageTimings.values()).reduce((sum, val) => sum + val, 0);
    if (this.currentTask.metadata) {
      this.currentTask.metadata.totalTime = totalTime;
    }

    // 发射阶段更新事件（带上时间信息）
    const timingInfo: any = {};
    if (this.currentTask.metadata) {
      if (this.currentTask.metadata.modelLoadTime)
        timingInfo.modelLoadTime = this.currentTask.metadata.modelLoadTime;
      if (this.currentTask.metadata.promptProcessTime)
        timingInfo.promptProcessTime = this.currentTask.metadata.promptProcessTime;
      if (this.currentTask.metadata.samplingTime)
        timingInfo.samplingTime = this.currentTask.metadata.samplingTime;
      if (this.currentTask.metadata.decodingTime)
        timingInfo.decodingTime = this.currentTask.metadata.decodingTime;
      if (this.currentTask.metadata.savingTime)
        timingInfo.savingTime = this.currentTask.metadata.savingTime;
      if (this.currentTask.metadata.totalTime)
        timingInfo.totalTime = this.currentTask.metadata.totalTime;
    }

    // 发射 phase 事件（带时间信息，供后端使用）
    this.emit('phase', taskId, phase, message, timingInfo);

    // 发射 phaseChange 事件（带时间信息，供前端直接使用）
    this.emit('phaseChange', taskId, phase, message, timingInfo);

    console.log(`[SdCppWrapper] 📌 任务 ${taskId} 阶段：${phase} - ${message}`);

    // ✅ 同步阶段到数据库
    this.updateTaskPhaseInDb(taskId, phase || '', message).catch((err: unknown) => {
      console.error('[SdCppWrapper] 更新任务阶段到数据库失败:', err);
    });
  }

  /**
   * 更新任务进度到数据库（支持所有任务类型）
   */
  private async updateTaskProgressInDb(taskId: string, progress: number): Promise<void> {
    try {
      await db.update(queueTasks).set({ progress }).where(eq(queueTasks.taskId, taskId));
    } catch (err) {
      // 静默失败，不影响任务执行
    }
  }

  /**
   * 更新任务阶段到数据库
   */
  private async updateTaskPhaseInDb(
    taskId: string,
    phase: string,
    phaseMessage: string | null,
  ): Promise<void> {
    try {
      await db.update(queueTasks).set({ phase, phaseMessage }).where(eq(queueTasks.taskId, taskId));
    } catch (err) {
      // 静默失败，不影响任务执行
    }
  }

  /**
   * 检测并发射阶段变化
   */
  private detectAndEmitPhaseChange(taskId: string, outputLine: string): void {
    const parsed = this.outputParser.parseLine(outputLine);

    // 1. 加载扩散模型（包括 LLM 和 VAE）- 从 "loading tensors from" 开始
    if (
      /loading tensors from/i.test(outputLine) ||
      /loading model/i.test(outputLine) ||
      /loading.*\.gguf/i.test(outputLine) ||
      /loading.*\.safetensors/i.test(outputLine)
    ) {
      this.updatePhase(taskId, 'loading_model', '正在加载扩散模型...');
    }
    // 2. 模型加载完成
    else if (/loading tensors completed/i.test(outputLine) || /model loaded/i.test(outputLine)) {
      // 保持状态，等待下一步
      console.log('[SDWrapper] 模型加载完成');
    }
    // 3. 条件计算阶段（computing condition graph）
    else if (
      /computing condition graph/i.test(outputLine) ||
      /get_learned_condition completed/i.test(outputLine)
    ) {
      this.updatePhase(taskId, 'processing_prompt', '正在处理提示词...');
    }
    // 3.5. 从 processing_prompt 自动过渡到 sampling（如果在 processing_prompt 阶段检测到采样进度信息）
    else if (this.currentTask?.phase === 'processing_prompt' && parsed.progress !== undefined) {
      // 只有在检测到采样进度条（不是模型加载进度）时才切换
      const isSamplingProgress = /\d+(\.\d+)?\s*s\/it/i.test(outputLine) || /\|=+/.test(outputLine);
      if (isSamplingProgress) {
        console.log('[SDWrapper] 检测到采样进度条，从 processing_prompt 切换到 sampling');
        this.updatePhase(taskId, 'sampling', '正在生成图像...');
      }
    }
    // 4. 采样阶段 - 有进度条格式：|===...| 1/20
    // 排除模型加载进度（特征：以 |> 开头，包含 it/s 而不是 s/it）
    else if (parsed.progress !== undefined && /\|.*\|\s*\d+\/\d+/.test(outputLine)) {
      // 模型加载进度特征：以 |> 开头 或 包含 "it/s"（iterations per second）
      const isModelLoading = /^\|>/g.test(outputLine) || /\d+(\.\d+)?\s*it\/s/i.test(outputLine);

      // 采样进度特征：包含 "s/it"（seconds per iteration）或有 === 填充
      const isSamplingProgress = /\d+(\.\d+)?\s*s\/it/i.test(outputLine) || /\|=+/.test(outputLine);

      if (!isModelLoading && isSamplingProgress) {
        if (this.currentTask && this.currentTask.phase !== 'sampling') {
          this.updatePhase(taskId, 'sampling', '正在生成图像...');
        }
        // 如果已经在采样阶段，保持状态不变
      } else if (isModelLoading) {
        // 这是模型加载进度，保持在 loading_model 阶段并更新进度信息
        const progressInfo = outputLine.match(/\|.*\|\s*(\d+)\/(\d+)/);
        if (progressInfo && this.currentTask) {
          const current = progressInfo[1];
          const total = progressInfo[2];
          const speed = outputLine.match(/\d+(\.\d+)?\s*it\/s/i)?.[0] || '';
          const message = `正在加载扩散模型... ${current}/${total} ${speed ? `(${speed})` : ''}`;
          this.updatePhase(taskId, 'loading_model', message);
        }
      }
    }
    // 5. 采样完成
    else if (/sampling completed/i.test(outputLine)) {
      this.updatePhase(taskId, 'sampling_complete', '采样完成');
    }
    // 6. 潜空间图像生成完成
    else if (/generating \d+ latent images completed/i.test(outputLine)) {
      this.updatePhase(taskId, 'latent_complete', '潜空间图像生成完成');
    }
    // 7. 解码阶段
    else if (/decoding \d+ latents/i.test(outputLine) || /decode_first_stage/i.test(outputLine)) {
      this.updatePhase(taskId, 'decoding', '正在解码图像...');
    }
    // 8. 解码完成
    else if (/latent \d+ decoded/i.test(outputLine)) {
      this.updatePhase(taskId, 'decode_complete', '解码完成');
    }
    // 9. 保存图像
    else if (/save result image.*?success/i.test(outputLine) || /images saved/i.test(outputLine)) {
      this.updatePhase(taskId, 'saving', '正在保存图像...');
    }
    // 10. 全部完成
    else if (/generate_image completed in/i.test(outputLine)) {
      this.updatePhase(taskId, 'completed', '生成完成');
    }
  }
}

export default SdCppWrapper;
