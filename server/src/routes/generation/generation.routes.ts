import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  txt2ImgSchema,
  img2ImgSchema,
  inpaintSchema,
  upscaleSchema,
  abortTaskSchema,
  type Txt2ImgParams,
  type Img2ImgParams,
  type InpaintParams,
  type UpscaleParams,
} from './schema';
import { SdCppWrapper } from '../../engine/sdCppWrapper';
import { getWebSocketConnectionManager } from '../../websocket/connectionManager';
import { historyRepository } from '../../services/historyRepository';
import { db } from '../../db/database';
import { settings, queueTasks, generationHistory } from '../../db/schema';
import { eq } from 'drizzle-orm';
import path from 'path';
import fs from 'fs';
import { getTaskQueue } from '../../services/taskQueue';
import { websocketService } from '../../websocket';
import { setSdCppWrapper as setPreviewWrapper } from './preview.routes';
import videoRouter from './video.routes';

/**
 * 生成任务路由器
 */
export const generationRouter = new Hono();

// 全局 SdCppWrapper 实例（实际应用中应该使用连接池或队列管理）
let sdCppWrapper: SdCppWrapper | null = null;

/**
 * 获取或创建 SdCppWrapper 实例
 */
export async function getSdCppWrapper(): Promise<SdCppWrapper> {
  if (!sdCppWrapper) {
    const outputDir = process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs');

    // 确保输出目录存在
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 从数据库读取 SD-CPP 路径配置
    let executablePath = process.env.SD_EXECUTABLE || 'stable-diffusion';
    try {
      const { db } = await import('../../db/database');
      const { settings: settingsTable } = await import('../../db/schema');
      const { eq } = await import('drizzle-orm');

      const setting = await db.query.settings.findFirst({
        where: eq(settingsTable.key, 'paths.sdCppPath'),
      });

      // 严格验证配置值：不能为空、不能只是空格、不能是根目录、必须是有效路径
      if (setting && setting.value) {
        const trimmedValue = setting.value.trim();

        // 检查是否是无效路径
        if (
          trimmedValue === '' ||
          trimmedValue === '/' ||
          (!trimmedValue.startsWith('/') && !trimmedValue.includes('/'))
        ) {
          console.warn('[SdCppWrapper] ⚠️ 配置值无效:', JSON.stringify(setting.value));
          console.warn('[SdCppWrapper] ✅ 使用默认值:', executablePath);
        } else {
          executablePath = trimmedValue;
          console.log('[SdCppWrapper] 使用配置的可执行文件路径:', executablePath);

          // 检查并添加执行权限（仅当路径不是系统命令时）
          if (executablePath.startsWith('/') || executablePath.startsWith('.')) {
            try {
              // 检查文件是否存在
              if (!fs.existsSync(executablePath)) {
                console.error('[SdCppWrapper] ❌ 可执行文件不存在:', executablePath);
                console.error('[SdCppWrapper] ⚠️ 请检查路径配置是否正确');
                throw new Error(`可执行文件不存在：${executablePath}`);
              } else {
                // 检查是否有执行权限
                try {
                  fs.accessSync(executablePath, fs.constants.X_OK);
                  console.log('[SdCppWrapper] ✅ 文件已有执行权限:', executablePath);
                } catch (accessError) {
                  // 没有执行权限，尝试添加
                  console.log('[SdCppWrapper] ⚙️ 文件缺少执行权限，正在添加...');
                  fs.chmodSync(executablePath, 0o755);
                  console.log('[SdCppWrapper] ✅ 已成功添加执行权限:', executablePath);
                }
              }
            } catch (permissionError) {
              console.warn('[SdCppWrapper] ⚠️ 添加执行权限失败:', permissionError);
              console.warn('[SdCppWrapper] 请手动运行：chmod +x', executablePath);
              throw new Error(`无法添加执行权限：${executablePath}`);
            }
          }
        }
      } else {
        console.log('[SdCppWrapper] 配置为空或无效，使用默认值:', executablePath);
      }
    } catch (error) {
      console.warn('[SdCppWrapper] 读取配置失败，使用默认值:', error);
    }

    sdCppWrapper = new SdCppWrapper({
      executable: executablePath,
      outputDir,
      memoryLimit: parseInt(process.env.MEMORY_LIMIT || '14336', 10), // 14GB
      maxExecutionTime: parseInt(process.env.MAX_EXECUTION_TIME || '3600', 10), // 60 分钟 - 本地生成可能很慢，设置超长超时
    });

    // 设置 WebSocket 事件转发
    setupWebSocketEvents(sdCppWrapper);

    // 设置 Preview SSE router 的 wrapper 引用
    setPreviewWrapper(sdCppWrapper);
  }

  return sdCppWrapper;
}

/**
 * 设置 WebSocket 事件转发
 */
function setupWebSocketEvents(wrapper: SdCppWrapper): void {
  const wsManager = getWebSocketConnectionManager();

  wrapper.on('start', (taskId: string) => {
    wsManager?.broadcast('generation', {
      type: 'generation:start',
      payload: { taskId },
    });
  });

  wrapper.on('progress', (taskId: string, progress: number) => {
    wsManager?.broadcast('generation', {
      type: 'generation:progress',
      payload: { taskId, progress },
    });
  });

  // 监听阶段变化
  wrapper.on('phase', async (taskId: string, phase: string, phaseMessage: string, timingInfo?: any) => {
    // 更新数据库中的阶段信息
    try {
      const updateData: any = {
        phase,
        phaseMessage,
        currentStep: phase === 'sampling' ? 1 : 0,
        totalSteps: 3, // initializing -> loading -> sampling
      };
      
      // 如果有时间信息，也保存到数据库
      if (timingInfo && Object.keys(timingInfo).length > 0) {
        updateData.metadata = JSON.stringify(timingInfo);
      }
      
      await db
        .update(queueTasks)
        .set(updateData)
        .where(eq(queueTasks.taskId, taskId));
    } catch (error) {
      console.error('[更新阶段信息失败]:', error);
    }

    wsManager?.broadcast('generation:phase', {
      type: 'generation:phase',
      payload: { taskId, phase, phaseMessage, timingInfo },
    });
  });

  wrapper.on('complete', async (taskId: string, outputPath: string) => {
    wsManager?.broadcast('generation', {
      type: 'generation:complete',
      payload: { taskId, outputPath },
    });

    // 保存到历史记录（支持批量图片和多种模式）
    try {
      const task = wrapper.getTask(taskId) as any;
      const params = task.params as any;

      // 等待 outputPaths 准备好（最多等待 5 秒）
      let allOutputPaths = task.outputPaths || (outputPath ? [outputPath] : []);
      let waitCount = 0;
      const maxWaitCount = 50; // 最多等待 5 秒（50 * 100ms）

      while (allOutputPaths.length === 0 && waitCount < maxWaitCount) {
        await new Promise((resolve) => setTimeout(resolve, 100)); // 等待 100ms
        allOutputPaths = task.outputPaths || (outputPath ? [outputPath] : []);
        waitCount++;
      }

      if (allOutputPaths.length === 0) {
        console.warn(`[历史记录] ⚠️ 任务 ${taskId} 没有找到输出路径，使用默认路径`);
        allOutputPaths = outputPath ? [outputPath] : [];
      }

      const now = new Date().toISOString();

      console.log(
        `[历史记录] 📝 任务 ${taskId} 共有 ${allOutputPaths.length} 个输出文件，模式：${task.params?.mode || 'txt2img'}`,
      );

      // 根据任务模式确定 mode 和参数
      const taskMode = (task.params?.mode || 'txt2img') as
        | 'txt2img'
        | 'img2img'
        | 'inpaint'
        | 'upscale';

      // 为每个输出图片创建历史记录
      for (let i = 0; i < allOutputPaths.length; i++) {
        const imgPath = allOutputPaths[i];
        // 将文件路径转换为可访问的 URL
        const imageUrlUrl = `/api/v1/files/output/${path.basename(imgPath)}`;

        // ✅ 如果是 upscale 模式，使用不同的参数
        if (taskMode === 'upscale') {
          // ✅ 计算放大后的图片尺寸
          const factor = params.upscaleFactor || 4;
          const outputWidth = params.imageWidth ? params.imageWidth * factor : 0;
          const outputHeight = params.imageHeight ? params.imageHeight * factor : 0;

          await historyRepository.create({
            taskId,
            mode: 'upscale',
            prompt: '', // upscale 没有 prompt
            negativePrompt: '',
            sampler: 'upscale', // upscale 不使用 sampler
            steps: 0,
            cfgScale: 0,
            seed: 0,
            width: outputWidth, // ✅ 使用放大后的宽度
            height: outputHeight, // ✅ 使用放大后的高度
            imageUrl: imageUrlUrl,
            status: 'completed',
            generationTime: (task as any).generationTime,
            outputPath: path.dirname(imgPath),
            outputImages: [imgPath],
            metadata: params,
            batchIndex: i,
            batchTotal: allOutputPaths.length,
          });
        } else {
          // ✅ 其他模式（txt2img, img2img, inpaint）
          await historyRepository.create({
            taskId,
            mode: taskMode,
            prompt: params.prompt || '',
            negativePrompt: params.negativePrompt || '',
            sampler: params.sampler || 'euler_a',
            steps: params.steps || 20,
            cfgScale: params.cfgScale || 7.0,
            seed: (params.seed || -1) + i,
            width: params.width || 512,
            height: params.height || 512,
            imageUrl: imageUrlUrl,
            status: 'completed',
            generationTime: (task as any).generationTime,
            outputPath: path.dirname(imgPath),
            outputImages: [imgPath],
            metadata: params,
            batchIndex: i,
            batchTotal: allOutputPaths.length,
          });
        }
      }

      // 广播历史创建事件
      const historyRecord = await historyRepository.findByTaskId(taskId);
      if (historyRecord) {
        wsManager?.broadcast('history:created', {
          id: historyRecord.id,
          taskId,
        });
      }
    } catch (error) {
      console.error('[保存历史记录失败]:', error);
    }
  });

  wrapper.on('error', async (taskId: string, error: string) => {
    wsManager?.broadcast('generation', {
      type: 'generation:error',
      payload: { taskId, error },
    });

    // 保存错误记录到历史
    try {
      const task = wrapper.getTask(taskId) as any;
      // if (task && task.mode === 'txt2img') {
      const params = task.params as any;
      await historyRepository.create({
        taskId,
        mode: 'txt2img',
        prompt: params.prompt || '',
        negativePrompt: params.negativePrompt || '',
        sampler: params.sampler || 'euler_a',
        steps: params.steps || 20,
        cfgScale: params.cfgScale || 7.0,
        seed: params.seed || -1,
        width: params.width || 512,
        height: params.height || 512,
        imageUrl: '',
        status: 'failed',
        errorMessage: error,
        generationTime: (task as any).generationTime,
        metadata: params,
      });
      // }
    } catch (saveError) {
      console.error('[保存错误记录失败]:', saveError);
    }
  });

  wrapper.on('aborted', (taskId: string) => {
    wsManager?.broadcast('generation', {
      type: 'generation:aborted',
      payload: { taskId },
    });
  });
}

/**
 * POST /api/v1/generate/txt2img
 * 文生图接口 - 使用任务队列
 */
generationRouter.post('/txt2img', zValidator('json', txt2ImgSchema), async (c) => {
  try {
    const params = c.req.valid('json');
    console.log('\n========================================');
    console.log('[GenerationAPI] 🔍 收到 txt2img 请求:');
    console.log('========================================');
    console.log('完整参数:', JSON.stringify(params, null, 2));
    console.log('LoRA 配置:', JSON.stringify(params.loraConfig, null, 2));
    console.log('========================================\n');

    // 获取 TaskQueue 实例
    console.log('\n[GenerationAPI] 📦 正在获取 TaskQueue...');
    const wrapper = await getSdCppWrapper();
    const taskQueue = getTaskQueue(wrapper);
    console.log('[GenerationAPI] ✅ TaskQueue 已就绪');

    // 从数据库加载 VAE、TAE 和 LLM 配置（用于分离模型）
    console.log('\n[GenerationAPI] 🔍 正在从数据库加载 VAE、TAE、LLM 和分离模型配置...');
    const vaeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.vaeModelDir'),
    });
    const taeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.taeModelDir'),
    });
    const llmSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.llmPath'),
    });
    const separatedArchSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'model.separatedArchitecture'),
    });
    const previewMethodSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'preview.method'),
    });
    console.log(
      '[GenerationAPI] 📦 VAE 配置:',
      vaeSetting ? '✅ 已找到' : '❌ 未找到',
      vaeSetting?.value,
    );
    console.log(
      '[GenerationAPI] 📦 LLM 配置:',
      llmSetting ? '✅ 已找到' : '❌ 未找到',
      llmSetting?.value,
    );
    console.log(
      '[GenerationAPI] 📦 分离模型配置:',
      separatedArchSetting ? `✅ ${separatedArchSetting.value}` : '❌ 未找到（默认 true）',
    );
    console.log('[GenerationAPI] 🔍 separatedArchSetting?.value:', separatedArchSetting?.value);
    console.log(
      '[GenerationAPI] 🔍 separatedArchSetting?.value === "true":',
      separatedArchSetting?.value === 'true',
    );

    const separatedArchitecture = separatedArchSetting?.value === 'true'; // 默认为 true
    console.log(
      '[GenerationAPI] ✅ 最终 separatedArchitecture 值:',
      separatedArchitecture,
      '类型:',
      typeof separatedArchitecture,
    );

    // 生成任务 ID
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    // 准备队列任务数据
    const taskData: any = {
      taskId,
      priority: 0,
      mode: 'txt2img',
      prompt: params.prompt,
      negativePrompt: params.negativePrompt || '',
      parameters: {
        sampler: params.sampler,
        steps: params.steps,
        cfgScale: params.cfgScale,
        seed: params.seed,
        width: params.width,
        height: params.height,
        batchCount: params.batchCount,
        batchSize: params.batchSize,
        denoisingStrength: undefined, // txt2img 不需要
        // ✅ 预览相关参数
        enablePreview: params.enablePreview,
        previewMethod: params.previewMethod || previewMethodSetting?.value || 'proj',
        previewInterval: params.previewInterval,
        previewPath: params.previewPath,
      },
      modelPath: params.modelPath,
      loraConfig: params.loraConfig?.map((l) => ({
        modelId: String(l.modelId),
        modelPath: l.modelPath,
        weight: l.weight,
        trigger: l.trigger, // ✅ 传递触发词
      })),
      outputDir: params.outputDir || process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs'),
      vaePath: params.vaePath || vaeSetting?.value || undefined,
      taePath: params.taePath || taeSetting?.value || undefined,
      llmPath: params.llmPath || llmSetting?.value || undefined,
      separatedArchitecture: separatedArchitecture, // 使用上面计算好的值
      loraModelDir: params.loraModelDir, // ✅ 使用前端传递的 LoRA 模型目录
    };

    // ✅ 自动从 LoRA 模型路径中提取目录（如果前端没有传递 loraModelDir）
    console.log('[GenerationAPI] 检查 LoRA 配置:');
    console.log('  - params.loraConfig:', params.loraConfig);
    console.log('  - params.loraConfig?.length:', params.loraConfig?.length);
    console.log('  - params.loraConfig?.[0]:', params.loraConfig?.[0]);
    console.log('  - params.loraConfig?.[0]?.modelPath:', params.loraConfig?.[0]?.modelPath);
    console.log('  - params.loraModelDir:', params.loraModelDir);

    if (
      !taskData.loraModelDir &&
      params.loraConfig &&
      params.loraConfig.length > 0 &&
      params.loraConfig[0]?.modelPath
    ) {
      // 获取第一个 LoRA 模型的目录作为 loraModelDir
      const firstLoraPath = params.loraConfig[0].modelPath;
      const loraDir = path.dirname(firstLoraPath);
      taskData.loraModelDir = loraDir;
      console.log('[GenerationAPI] 📂 自动设置 LoRA 模型目录:', loraDir);
      console.log('[GenerationAPI] taskData.loraModelDir:', taskData.loraModelDir);
    } else if (taskData.loraModelDir) {
      console.log('[GenerationAPI] ✅ 已使用前端传递的 LoRA 模型目录:', taskData.loraModelDir);
    } else {
      console.warn('[GenerationAPI] ⚠️ 未设置 loraModelDir');
    }

    console.log('\n[GenerationAPI] 📋 正在添加任务到队列...');
    console.log('  - Task ID:', taskId);
    console.log('  - Mode:', taskData.mode);
    console.log('  - Priority:', taskData.priority);

    // 添加任务到队列
    const queueTask = await taskQueue.addTask(taskData);

    console.log('[GenerationAPI] ✅ 任务已添加到队列');
    console.log('  - Status:', queueTask.status);
    console.log('  - Progress:', queueTask.progress);

    // WebSocket 推送更新
    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      data: {
        taskId: queueTask.taskId,
        status: queueTask.status,
        progress: queueTask.progress,
        createdAt: queueTask.createdAt,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] txt2img 错误:', error);

    const message = error instanceof Error ? error.message : '生成失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

/**
 * POST /api/v1/generate/img2img
 * 图生图接口
 */
generationRouter.post('/img2img', zValidator('json', img2ImgSchema), async (c) => {
  try {
    const params = c.req.valid('json');
    console.log('[GenerationAPI] 收到 img2img 请求:', params);

    // 转换 URL 为实际文件路径的辅助函数
    const convertUrlToPath = (urlOrPath: string): string => {
      // 如果已经是文件路径（以 / 开头且不包含 /api/），直接返回
      if (urlOrPath.startsWith('/') && !urlOrPath.includes('/api/')) {
        return urlOrPath;
      }

      // 如果是 URL 格式（如 /api/v1/files/image/xxx.png），转换为 uploads 目录的实际路径
      if (urlOrPath.startsWith('/api/v1/files/image/')) {
        const filename = urlOrPath.replace('/api/v1/files/image/', '');
        const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
        return path.join(uploadDir, filename);
      }

      // 其他情况，假设是相对路径或文件名
      const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
      return path.join(uploadDir, urlOrPath);
    };

    const wrapper = await getSdCppWrapper();

    // 从数据库加载 VAE、TAE 和 LLM 配置（用于分离模型）
    const vaeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.vaeModelDir'),
    });
    const taeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.taeModelDir'),
    });
    const llmSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.llmPath'),
    });
    const separatedArchSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'model.separatedArchitecture'),
    });
    const previewMethodSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'preview.method'),
    });

    // 转换参数格式
    const taskParams: any = {
      prompt: params.prompt,
      negativePrompt: params.negativePrompt || '',
      modelPath: params.modelPath,
      inputImagePath: convertUrlToPath(params.inputImagePath),
      denoisingStrength: params.denoisingStrength,
      steps: params.steps,
      cfgScale: params.cfgScale,
      seed: params.seed,
      width: params.width,
      height: params.height,
      sampler: params.sampler,
      outputDir:
        params.outputDir ||
        process.env.OUTPUT_DIR ||
        (path.join(process.cwd(), 'outputs') as string),
      vaePath: vaeSetting?.value,
      taePath: taeSetting?.value,
      llmPath: llmSetting?.value,
      separatedArchitecture: separatedArchSetting?.value === 'true', // 默认为 true
      // ✅ 预览相关参数
      enablePreview: params.enablePreview,
      previewMethod: params.previewMethod || previewMethodSetting?.value || 'proj',
      previewInterval: params.previewInterval,
      previewPath: params.previewPath,
    };

    console.log('[GenerationAPI] 转换后的路径:', {
      inputImagePath: taskParams.inputImagePath,
    });

    // 验证文件是否存在
    if (!fs.existsSync(taskParams.inputImagePath)) {
      throw new Error(`输入图片不存在：${taskParams.inputImagePath}`);
    }

    // 异步执行生成任务
    const taskPromise = wrapper.generateImg2Img(taskParams);

    // 立即返回任务 ID
    const currentTask = wrapper.getCurrentTask();
    if (!currentTask) {
      throw new Error('任务创建失败');
    }

    return c.json({
      success: true,
      data: {
        taskId: currentTask.id,
        status: currentTask.status,
        progress: currentTask.progress,
        createdAt: currentTask.createdAt,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] img2img 错误:', error);

    const message = error instanceof Error ? error.message : '生成失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

/**
 * POST /api/v1/generate/inpaint
 * 图像修复接口
 */
generationRouter.post('/inpaint', zValidator('json', inpaintSchema), async (c) => {
  try {
    const params = c.req.valid('json');
    console.log('[GenerationAPI] 收到 inpaint 请求:', params);

    // 转换 URL 为实际文件路径的辅助函数
    const convertUrlToPath = (urlOrPath: string): string => {
      // 如果已经是文件路径（以 / 开头且不包含 /api/），直接返回
      if (urlOrPath.startsWith('/') && !urlOrPath.includes('/api/')) {
        return urlOrPath;
      }

      // 如果是 URL 格式（如 /api/v1/files/image/xxx.png），转换为 uploads 目录的实际路径
      if (urlOrPath.startsWith('/api/v1/files/image/')) {
        const filename = urlOrPath.replace('/api/v1/files/image/', '');
        const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
        return path.join(uploadDir, filename);
      }

      // 其他情况，假设是相对路径或文件名
      const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
      return path.join(uploadDir, urlOrPath);
    };

    const wrapper = await getSdCppWrapper();

    // 获取 TaskQueue 实例
    const taskQueue = getTaskQueue(wrapper);

    // 从数据库加载 VAE、TAE 和 LLM 配置（用于分离模型）
    const vaeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.vaeModelDir'),
    });
    const taeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.taeModelDir'),
    });
    const llmSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.llmPath'),
    });
    const separatedArchSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'model.separatedArchitecture'),
    });
    const previewMethodSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'preview.method'),
    });

    // 转换参数格式
    const taskParams: any = {
      prompt: params.prompt,
      negativePrompt: params.negativePrompt || '',
      modelPath: params.modelPath,
      inputImagePath: convertUrlToPath(params.inputImagePath),
      maskImagePath: convertUrlToPath(params.maskImagePath),
      denoisingStrength: params.denoisingStrength,
      steps: params.steps,
      cfgScale: params.cfgScale,
      seed: params.seed,
      width: params.width,
      height: params.height,
      sampler: params.sampler,
      outputDir:
        params.outputDir ||
        process.env.OUTPUT_DIR ||
        (path.join(process.cwd(), 'outputs') as string),
      vaePath: vaeSetting?.value,
      taePath: taeSetting?.value,
      llmPath: llmSetting?.value,
      separatedArchitecture: separatedArchSetting?.value === 'true', // 默认为 true
      // ✅ 预览相关参数
      enablePreview: params.enablePreview,
      previewMethod: params.previewMethod || previewMethodSetting?.value || 'proj',
      previewInterval: params.previewInterval,
      previewPath: params.previewPath,
    };

    console.log('[GenerationAPI] 转换后的路径:', {
      inputImagePath: taskParams.inputImagePath,
      maskImagePath: taskParams.maskImagePath,
    });

    // 验证文件是否存在
    if (!fs.existsSync(taskParams.inputImagePath)) {
      throw new Error(`输入图片不存在：${taskParams.inputImagePath}`);
    }
    if (!fs.existsSync(taskParams.maskImagePath)) {
      throw new Error(`蒙版图片不存在：${taskParams.maskImagePath}`);
    }

    // 获取任务队列实例（已在上面声明）

    // 生成任务 ID
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    // 准备队列任务数据
    const taskData: any = {
      taskId,
      priority: 0,
      mode: 'inpaint',
      prompt: params.prompt,
      negativePrompt: params.negativePrompt || '',
      parameters: {
        sampler: params.sampler,
        steps: params.steps,
        cfgScale: params.cfgScale,
        seed: params.seed,
        width: params.width,
        height: params.height,
        denoisingStrength: params.denoisingStrength,
        // ✅ 预览相关参数
        enablePreview: params.enablePreview,
        previewInterval: params.previewInterval,
        previewPath: params.previewPath,
      },
      modelPath: params.modelPath,
      inputImagePath: taskParams.inputImagePath,
      maskImagePath: taskParams.maskImagePath,
      outputDir: taskParams.outputDir,
      vaePath: vaeSetting?.value,
      llmPath: llmSetting?.value,
      separatedArchitecture: separatedArchSetting?.value === 'true',
    };

    console.log('\n[GenerationAPI] 📋 正在添加任务到队列...');
    console.log('  - Task ID:', taskId);
    console.log('  - Mode:', taskData.mode);
    console.log('  - Priority:', taskData.priority);

    // 添加任务到队列
    const queueTask = await taskQueue.addTask(taskData);

    console.log('[GenerationAPI] ✅ 任务已添加到队列');
    console.log('  - Status:', queueTask.status);
    console.log('  - Progress:', queueTask.progress);

    // WebSocket 推送更新
    websocketService.broadcast('queue:update', {});

    // ✅ 删除多余的直接调用，任务将由队列调度器自动执行
    // 之前这里调用了 wrapper.generateInpaint(taskParams)，导致重复调用
    // 现在任务已添加到队列，executeTask 方法会负责调用 generateInpaint

    return c.json({
      success: true,
      data: {
        taskId: queueTask.taskId, // ✅ 使用队列任务的 ID
        status: queueTask.status,
        progress: queueTask.progress,
        createdAt: queueTask.createdAt,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] inpaint 错误:', error);

    const message = error instanceof Error ? error.message : '修复失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

/**
 * POST /api/v1/generate/upscale
 * 超分辨率放大接口
 */
generationRouter.post('/upscale', zValidator('json', upscaleSchema), async (c) => {
  try {
    const params = c.req.valid('json');
    console.log('[GenerationAPI] 收到 upscale 请求:', params);

    // 转换 URL 为实际文件路径的辅助函数
    const convertUrlToPath = (urlOrPath: string): string => {
      // 如果已经是文件路径（以 / 开头且不包含 /api/），直接返回
      if (urlOrPath.startsWith('/') && !urlOrPath.includes('/api/')) {
        return urlOrPath;
      }

      // 如果是 uploads 目录 URL 格式（如 /api/v1/files/image/xxx.png）
      if (urlOrPath.startsWith('/api/v1/files/image/')) {
        const filename = urlOrPath.replace('/api/v1/files/image/', '');
        const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
        return path.join(uploadDir, filename);
      }

      // 如果是 outputs 目录 URL 格式（如 /api/v1/files/output/xxx.png）
      if (urlOrPath.startsWith('/api/v1/files/output/')) {
        const filename = urlOrPath.replace('/api/v1/files/output/', '');
        const outputDir = process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs');
        return path.join(outputDir, filename);
      }

      // 其他情况，假设是相对路径或文件名
      const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
      return path.join(uploadDir, urlOrPath);
    };

    const wrapper = await getSdCppWrapper();

    // 从数据库加载预览方法配置
    const previewMethodSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'preview.method'),
    });

    // 转换参数格式
    const taskParams: any = {
      inputImagePath: convertUrlToPath(params.inputImagePath),
      upscaleFactor: params.upscaleFactor,
      upscaleModelPath: params.upscaleModelPath, // 新增：超分模型路径
      outputDir: process.env.OUTPUT_DIR || (path.join(process.cwd(), 'outputs') as string),
      // ✅ 预览相关参数
      enablePreview: params.enablePreview,
      previewMethod: params.previewMethod || previewMethodSetting?.value || 'proj',
      previewInterval: params.previewInterval,
      previewPath: params.previewPath,
    };

    console.log('[GenerationAPI] 转换后的路径:', {
      inputImagePath: taskParams.inputImagePath,
    });

    // 验证文件是否存在
    if (!fs.existsSync(taskParams.inputImagePath)) {
      throw new Error(`输入图片不存在：${taskParams.inputImagePath}`);
    }

    // 生成任务ID
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // ✅ 先将任务写入数据库，这样SSE可以查询到
    const now = new Date().toISOString();
    await db.insert(queueTasks).values({
      taskId,
      priority: 0,
      status: 'processing',
      progress: 0,
      createdAt: now,
      mode: 'upscale',
      prompt: '',
      parameters: JSON.stringify(taskParams),
      inputImagePath: taskParams.inputImagePath,
    });

    console.log('[GenerationAPI] ✅ 任务已写入数据库，taskId:', taskId);

    // 异步执行生成任务（不 await，让任务在后台运行）
    wrapper.generateUpscale({ ...taskParams, taskId }).catch((err) => {
      console.error('[GenerationAPI] upscale 后台任务执行失败:', err);
    });

    return c.json({
      success: true,
      data: {
        taskId,
        status: 'processing',
        progress: 0,
        createdAt: now,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] upscale 错误:', error);

    const message = error instanceof Error ? error.message : '放大失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

/**
 * POST /api/v1/generate/abort/:taskId
 * 中止生成任务
 */
generationRouter.post(
  '/abort/:taskId',
  zValidator('param', abortTaskSchema.pick({ taskId: true })),
  async (c) => {
    try {
      const { taskId } = c.req.valid('param');
      console.log('[GenerationAPI] 收到中止请求:', taskId);

      const wrapper = await getSdCppWrapper();
      const currentTask = wrapper.getCurrentTask();

      if (!currentTask || currentTask.id !== taskId) {
        return c.json(
          {
            success: false,
            error: '未找到正在运行的任务',
          },
          404,
        );
      }

      const aborted = wrapper.abort();

      if (!aborted) {
        return c.json(
          {
            success: false,
            error: '中止失败',
          },
          500,
        );
      }

      return c.json({
        success: true,
        data: {
          taskId,
          status: 'aborted',
        },
      });
    } catch (error) {
      console.error('[GenerationAPI] 中止任务错误:', error);

      const message = error instanceof Error ? error.message : '中止失败';
      return c.json(
        {
          success: false,
          error: message,
        },
        500,
      );
    }
  },
);

/**
 * GET /api/v1/generate/status/:taskId
 * 查询任务状态
 */
generationRouter.get('/status/:taskId', async (c) => {
  try {
    const taskId = c.req.param('taskId');
    console.log('[GenerationAPI] 查询任务状态:', taskId);

    // 先从 queue_tasks 查询（正在运行的任务）
    let task = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    // 如果 queue_tasks 没有，再从 generation_history 查询（已完成的任务）
    if (!task) {
      console.log('[GenerationAPI] queue_tasks 未找到，尝试查询 generation_history...');
      const historyTask = await db.query.generationHistory.findFirst({
        where: eq(generationHistory.taskId, taskId),
      });

      if (historyTask) {
        console.log('[GenerationAPI] ✅ 在 generation_history 中找到任务:', taskId);
        // 将 history 格式转换为 task 格式
        task = {
          taskId: historyTask.taskId,
          status: 'completed',
          progress: 100,
          prompt: historyTask.prompt,
          // outputImages 是 JSON 数组字符串，需要直接使用
          outputImages: historyTask.outputImages || null,
          metadata: null,
          phase: 'complete',
          phaseMessage: null,
          createdAt: historyTask.createdAt,
          completedAt: historyTask.createdAt,
        } as any;
      } else {
        console.log('[GenerationAPI] ❌ 在 generation_history 中也未找到任务:', taskId);
      }
    }

    if (!task) {
      return c.json(
        {
          success: false,
          error: '未找到任务',
        },
        404,
      );
    }

    console.log('[GenerationAPI] 任务 metadata:', task.metadata);

    return c.json({
      success: true,
      data: {
        id: task.taskId,
        status: task.status,
        progress: task.progress,
        prompt: task.prompt,
        // outputPath 可能包含 %d 占位符，需要替换为实际批次号
        outputPath: task.outputImages
          ? JSON.parse(task.outputImages)[0]?.path.replace('%d', '0')
          : null,
        error: task.errorMessage,
        phase: task.phase,
        phaseMessage: task.phaseMessage,
        metadata: task.metadata ? JSON.parse(task.metadata) : null,
        createdAt: task.createdAt,
        completedAt: task.completedAt,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] 查询状态错误:', error);

    const message = error instanceof Error ? error.message : '查询失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

/**
 * GET /api/v1/generate/history
 * 获取生成历史
 */
generationRouter.get('/history', async (c) => {
  try {
    // TODO: 从数据库查询历史记录
    const wrapper = await getSdCppWrapper();
    const history = wrapper.getTaskHistory();

    return c.json({
      success: true,
      data: {
        tasks: history,
        total: history.length,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] 查询历史错误:', error);

    const message = error instanceof Error ? error.message : '查询失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

/**
 * GET /api/v1/generate/models
 * 获取可用模型列表
 */
generationRouter.get('/models', async (c) => {
  try {
    // TODO: 扫描模型目录
    const modelsDir = process.env.MODELS_DIR || path.join(process.cwd(), 'models');

    if (!fs.existsSync(modelsDir)) {
      return c.json({
        success: true,
        data: {
          models: [],
        },
      });
    }

    const files = fs.readdirSync(modelsDir);
    const models = files
      .filter((file) => file.endsWith('.safetensors') || file.endsWith('.ckpt'))
      .map((file) => ({
        id: file,
        name: file.replace(/\.(safetensors|ckpt)$/, ''),
        path: path.join(modelsDir, file),
        type: 'sd1.x' as const,
        sizeGB: 0,
        isDefault: false,
      }));

    return c.json({
      success: true,
      data: {
        models,
      },
    });
  } catch (error) {
    console.error('[GenerationAPI] 查询模型错误:', error);

    const message = error instanceof Error ? error.message : '查询失败';
    return c.json(
      {
        success: false,
        error: message,
      },
      500,
    );
  }
});

// 注册视频生成路由
generationRouter.route('/video', videoRouter);

export default generationRouter;
