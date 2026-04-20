/**
 * 视频生成路由
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { eq } from 'drizzle-orm';
import { videoGenSchema } from './video.schema';
import { SdCppWrapper } from '../../engine/sdCppWrapper';
import { getTaskQueue } from '../../services/taskQueue';
import { db } from '../../db/database';
import { settings } from '../../db/schema';
import { websocketService } from '../../websocket';
import path from 'path';

const videoRouter = new Hono();
let sdCppWrapper: SdCppWrapper | null = null;

/**
 * 获取或创建 SdCppWrapper 实例
 */
async function getSdCppWrapper(): Promise<SdCppWrapper> {
  if (!sdCppWrapper) {
    const outputDir = process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs');
    const executable = process.env.SD_CPP_EXECUTABLE || './stable-diffusion';
    sdCppWrapper = new SdCppWrapper({ executable, outputDir });
  }
  return sdCppWrapper;
}

/**
 * POST /api/v1/generate/video
 * 提交视频生成任务
 */
videoRouter.post('/', zValidator('json', videoGenSchema), async (c) => {
  try {
    const params = c.req.valid('json');

    console.log('\n[VideoRoute] 🎬 收到视频生成请求:');
    console.log('  Prompt:', params.prompt.substring(0, 50) + '...');
    console.log('  Video Frames:', params.videoFrames);
    console.log('  FPS:', params.fps);

    // 获取 TaskQueue 实例
    console.log('\n[VideoRoute] 📦 正在获取 TaskQueue...');
    const wrapper = await getSdCppWrapper();
    const taskQueue = getTaskQueue(wrapper);
    console.log('[VideoRoute] ✅ TaskQueue 已就绪');

    // 从数据库加载 VAE 和 LLM 配置（用于分离模型）
    console.log('\n[VideoRoute] 🔍 正在从数据库加载 VAE、LLM 和分离模型配置...');
    const vaeSetting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.vaeModelDir'),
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
      '[VideoRoute] 📦 VAE 配置:',
      vaeSetting ? '✅ 已找到' : '❌ 未找到',
      vaeSetting?.value,
    );
    console.log(
      '[VideoRoute] 📦 LLM 配置:',
      llmSetting ? '✅ 已找到' : '❌ 未找到',
      llmSetting?.value,
    );
    console.log(
      '[VideoRoute] 📦 分离模型配置:',
      separatedArchSetting ? `✅ ${separatedArchSetting.value}` : '❌ 未找到（默认 true）',
    );

    const separatedArchitecture = separatedArchSetting?.value === 'true'; // 默认为 true
    console.log(
      '[VideoRoute] ✅ 最终 separatedArchitecture 值:',
      separatedArchitecture,
      '类型:',
      typeof separatedArchitecture,
    );

    // 生成任务 ID
    const taskId = `video_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    // 准备队列任务数据
    const taskData = {
      taskId,
      priority: 0,
      mode: 'video' as const,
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
        // 视频专属参数
        videoFrames: params.videoFrames,
        fps: params.fps,
        endImagePath: params.endImagePath,
        controlVideoPath: params.controlVideoPath,
        // 预览参数
        enablePreview: params.enablePreview,
        previewMethod: params.previewMethod as 'proj' | 'none' | 'tae' | 'vae' | undefined,
        previewInterval: params.previewInterval,
      },
      modelPath: params.modelPath,
      outputDir:
        params.outputDir || process.env.OUTPUT_DIR || path.join(process.cwd(), 'outputs'),
      vaePath: params.vaePath || vaeSetting?.value || undefined,
      llmPath: params.llmPath || llmSetting?.value || undefined,
      separatedArchitecture: separatedArchitecture,
    };

    console.log('\n[VideoRoute] 📋 正在添加任务到队列...');
    console.log('  - Task ID:', taskId);
    console.log('  - Mode:', taskData.mode);
    console.log('  - Priority:', taskData.priority);

    // 添加任务到队列
    const queueTask = await taskQueue.addTask(taskData);

    console.log('[VideoRoute] ✅ 任务已添加到队列');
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
  } catch (error: any) {
    console.error('[VideoRoute] 视频生成失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '视频生成失败',
      },
      500,
    );
  }
});

export default videoRouter;
