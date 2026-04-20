import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../db/database';
import { queueTasks } from '../../db/schema';
import { eq, desc, asc } from 'drizzle-orm';
import { websocketService } from '../../websocket';
import { getTaskQueue } from '../../services/taskQueue';
import path from 'path';
import * as fs from 'fs';

/**
 * 队列管理路由
 */
export const queueRouter = new Hono();

// 获取队列状态（支持分页）
queueRouter.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1');
    const pageSize = parseInt(c.req.query('pageSize') || '20');
    const status = c.req.query('status');

    // 构建查询条件
    let allTasks = await db.query.queueTasks.findMany({
      orderBy: [desc(queueTasks.priority), desc(queueTasks.createdAt)],
    });

    // 按状态过滤
    if (status && status !== 'all') {
      allTasks = allTasks.filter((t) => t.status === status);
    }

    // 解析所有任务的 JSON 字段
    const parsedTasks = allTasks.map((task) => ({
      ...task,
      outputImages: task.outputImages ? JSON.parse(task.outputImages) : [],
      logs: task.logs ? JSON.parse(task.logs) : [],
      parameters: task.parameters ? JSON.parse(task.parameters) : {},
      loraConfig: task.loraConfig ? JSON.parse(task.loraConfig) : [],
      metadata: task.metadata ? JSON.parse(task.metadata) : {},
    }));

    // 计算统计（基于所有数据，不受分页影响）
    const pending = allTasks.filter((t) => t.status === 'pending').length;
    const processing = allTasks.filter((t) => t.status === 'processing').length;
    const completed = allTasks.filter((t) => t.status === 'completed').length;
    const failed = allTasks.filter((t) => t.status === 'failed').length;
    const aborted = allTasks.filter((t) => t.status === 'aborted').length;

    // 分页处理
    const total = parsedTasks.length;
    const totalPages = Math.ceil(total / pageSize);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const paginatedTasks = parsedTasks.slice(start, end);

    return c.json({
      success: true,
      data: {
        total,
        pending,
        processing,
        completed,
        failed,
        aborted,
        tasks: paginatedTasks,
        pagination: {
          page,
          pageSize,
          totalPages,
          total,
        },
      },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get queue status',
      },
      500,
    );
  }
});

// 添加任务到队列
const addTaskSchema = z.object({
  priority: z.number().int().default(0),
  metadata: z.record(z.any()).optional(),
});

queueRouter.post('/add', async (c) => {
  try {
    const body = await c.req.json();
    const validated = addTaskSchema.parse(body);

    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    const [inserted] = await db
      .insert(queueTasks)
      .values({
        taskId,
        priority: validated.priority || 0,
        status: 'pending',
        progress: 0,
        createdAt: now,
      })
      .returning();

    // WebSocket 推送更新
    websocketService.broadcast('queue:update', {});

    return c.json(
      {
        success: true,
        data: inserted,
      },
      201,
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json(
        {
          success: false,
          error: 'Validation failed',
          details: error.errors,
        },
        400,
      );
    }

    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add task',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/queue/task/:taskId/abort
 * 终止正在运行的任务
 */
queueRouter.post('/task/:taskId/abort', async (c) => {
  try {
    const { taskId } = c.req.param();

    // 检查任务状态
    const task = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    if (!task) {
      return c.json(
        {
          success: false,
          error: '任务不存在',
        },
        404,
      );
    }

    if (task.status !== 'processing') {
      return c.json(
        {
          success: false,
          error: '只能终止运行中的任务',
        },
        400,
      );
    }

    // 更新任务状态为已终止
    await db
      .update(queueTasks)
      .set({
        status: 'aborted',
        phase: 'completed',
        phaseMessage: '任务被用户终止',
        errorMessage: '任务被用户终止',
        completedAt: new Date().toISOString(),
      })
      .where(eq(queueTasks.taskId, taskId));

    websocketService.broadcast('queue:update', {});
    websocketService.broadcast('task:complete', { taskId });

    return c.json({
      success: true,
      message: '任务已终止',
    });
  } catch (error) {
    console.error('[QueueRouter] 终止任务失败:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to abort task',
      },
      500,
    );
  }
});

/**
 * DELETE /api/v1/queue/task/:taskId
 * 删除任务（仅支持 pending/failed/completed 状态）
 */
queueRouter.delete('/task/:taskId', async (c) => {
  try {
    const { taskId } = c.req.param();

    // 检查任务状态
    const task = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    // ✅ 如果任务不存在，仍然尝试清理日志文件，然后返回成功（幂等删除）
    if (!task) {
      // 尝试清理日志文件（有就删，没有不报错）
      try {
        const logDir = path.join(process.cwd(), 'outputs', 'task-logs');
        const logFilePath = path.join(logDir, `${taskId}.log`);
        if (fs.existsSync(logFilePath)) {
          fs.unlinkSync(logFilePath);
          console.log(`[Queue] 已清理孤立日志文件：${logFilePath}`);
        }
      } catch (e) {
        // 忽略错误
      }

      return c.json({
        success: true,
        message: '任务已不存在',
      });
    }

    // 运行中的任务不能直接删除，需要先终止
    if (task.status === 'processing') {
      return c.json(
        {
          success: false,
          error: '无法删除运行中的任务，请先终止',
        },
        400,
      );
    }

    const result = await db.delete(queueTasks).where(eq(queueTasks.taskId, taskId)).returning();

    // 删除任务后，清理对应的日志文件（有就删，没有不报错）
    try {
      const logDir = path.join(process.cwd(), 'outputs', 'task-logs');
      const logFilePath = path.join(logDir, `${taskId}.log`);
      if (fs.existsSync(logFilePath)) {
        fs.unlinkSync(logFilePath);
        console.log(`[Queue] 已删除任务日志文件：${logFilePath}`);
      }
    } catch (e) {
      // 忽略错误，不影响主流程
      console.error(`[Queue] 删除任务日志文件失败：`, e);
    }

    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      message: `任务 ${task.status === 'pending' ? '待处理' : task.status === 'failed' ? '失败' : '已完成'} 已删除`,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete task',
      },
      500,
    );
  }
});

// 清空队列（仅清除 pending 任务）
queueRouter.delete('/clear/all', async (c) => {
  try {
    const result = await db.delete(queueTasks).where(eq(queueTasks.status, 'pending')).returning();

    // WebSocket 推送更新
    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      data: { cleared: result.length },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to clear queue',
      },
      500,
    );
  }
});

// 暂停队列（标记所有 pending 任务为 paused）
queueRouter.post('/pause', async (c) => {
  try {
    // TODO: 实现暂停逻辑
    // 目前只是广播事件
    websocketService.broadcast('queue:paused', {});

    return c.json({
      success: true,
      message: 'Queue paused (not fully implemented)',
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to pause queue',
      },
      500,
    );
  }
});

// 恢复队列
queueRouter.post('/resume', async (c) => {
  try {
    // TODO: 实现恢复逻辑
    // 目前只是广播事件
    websocketService.broadcast('queue:resumed', {});

    return c.json({
      success: true,
      message: 'Queue resumed (not fully implemented)',
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to resume queue',
      },
      500,
    );
  }
});

// 重新排序任务
const reorderSchema = z.object({
  priority: z.number().int(),
});

queueRouter.post('/reorder/:taskId', async (c) => {
  try {
    const { taskId } = c.req.param();
    const body = await c.req.json();
    const validated = reorderSchema.parse(body);

    const [updated] = await db
      .update(queueTasks)
      .set({ priority: validated.priority })
      .where(eq(queueTasks.taskId, taskId))
      .returning();

    if (!updated) {
      return c.json(
        {
          success: false,
          error: 'Task not found',
        },
        404,
      );
    }

    // WebSocket 推送更新
    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json(
        {
          success: false,
          error: 'Validation failed',
          details: error.errors,
        },
        400,
      );
    }

    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to reorder task',
      },
      500,
    );
  }
});

// ============================================
// 新增 API 接口
// ============================================

/**
 * POST /api/v1/queue/add-with-params
 * 添加带完整参数的任务到队列
 */
const addTaskWithParamsSchema = z.object({
  mode: z.enum(['txt2img', 'img2img', 'inpaint', 'upscale']),
  prompt: z.string(),
  negativePrompt: z.string().optional(),
  parameters: z.object({
    sampler: z.string(),
    steps: z.number(),
    cfgScale: z.number(),
    seed: z.number(),
    width: z.number(),
    height: z.number(),
    batchCount: z.number().optional(),
    batchSize: z.number().optional(),
    denoisingStrength: z.number().optional(),
  }),
  modelPath: z.string(),
  loraConfig: z
    .array(
      z.object({
        modelId: z.string(),
        modelPath: z.string(),
        weight: z.number(),
      }),
    )
    .optional(),
  inputImagePath: z.string().optional(),
  maskImagePath: z.string().optional(),
  priority: z.number().default(0),
  batchId: z.string().optional(),
});

queueRouter.post('/add-with-params', async (c) => {
  try {
    const body = await c.req.json();
    const validated = addTaskWithParamsSchema.parse(body);

    // 导入 TaskQueue（避免循环依赖）
    const { getTaskQueue } = await import('../../services/taskQueue');
    const { getSdCppWrapper } = await import('../../routes/generation/generation.routes');
    const sdCppWrapper = await getSdCppWrapper();
    const taskQueue = getTaskQueue(sdCppWrapper);

    // 添加任务到队列
    const task = await taskQueue.addTask(validated);

    return c.json(
      {
        success: true,
        data: task,
      },
      201,
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json(
        {
          success: false,
          error: 'Validation failed',
          details: error.errors,
        },
        400,
      );
    }

    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add task',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/queue/task/:taskId
 * 获取单个任务详情
 */
queueRouter.get('/task/:taskId', async (c) => {
  try {
    const { taskId } = c.req.param();

    const task = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    if (!task) {
      return c.json(
        {
          success: false,
          error: 'Task not found',
        },
        404,
      );
    }

    // 解析 JSON 字段
    const parsedOutputImages = task.outputImages ? JSON.parse(task.outputImages) : [];
    const parsedLogs = task.logs ? JSON.parse(task.logs) : [];
    const parsedParameters = task.parameters ? JSON.parse(task.parameters) : {};
    const parsedLoraConfig = task.loraConfig ? JSON.parse(task.loraConfig) : [];
    const parsedMetadata = task.metadata ? JSON.parse(task.metadata) : {};

    return c.json({
      success: true,
      data: {
        ...task,
        outputImages: parsedOutputImages,
        logs: parsedLogs,
        parameters: parsedParameters,
        loraConfig: parsedLoraConfig,
        metadata: parsedMetadata,
      },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get task',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/queue/task/:taskId/logs
 * 获取任务日志（直接从日志文件读取）
 */
queueRouter.get('/task/:taskId/logs', async (c) => {
  try {
    const { taskId } = c.req.param();
    const { level, source, page = '1', pageSize = '500' } = c.req.query();

    const task = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    if (!task) {
      return c.json({
        success: true,
        data: { logs: [], total: 0 },
      });
    }

    // ✅ 直接从日志文件读取
    const logDir = path.join(process.cwd(), 'outputs', 'task-logs');
    const logFilePath = path.join(logDir, `${taskId}.log`);

    if (!fs.existsSync(logFilePath)) {
      return c.json({
        success: true,
        data: { logs: [], total: 0 },
      });
    }

    const fileContent = fs.readFileSync(logFilePath, 'utf-8');
    const lines = fileContent.split('\n');

    // 将每行转换为 LogEntry 格式（保留所有非空行）
    let allLogs = lines
      .filter((line) => line.length > 0)
      .map((line) => ({
        level: line.includes('error') || line.includes('Error') ? 'error' : 'info',
        source: 'engine',
        message: line,
      }));

    // 过滤
    if (level) {
      allLogs = allLogs.filter((log) => log.level === level);
    }
    if (source) {
      allLogs = allLogs.filter((log) => log.source === source);
    }

    const total = allLogs.length;
    const start = (parseInt(page) - 1) * parseInt(pageSize);
    const end = start + parseInt(pageSize);
    const logs = allLogs.slice(start, end);

    return c.json({
      success: true,
      data: { logs, total },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get logs',
      },
      500,
    );
  }
});

/**
 * 辅助函数：删除任务的日志文件
 */
const deleteTaskFiles = (task: { taskId: string; mode?: string; quantizeConfig?: string | null }): void => {
  try {
    // 删除日志文件（有就删，没有不报错）
    const logDir = path.join(process.cwd(), 'outputs', 'task-logs');
    const logFilePath = path.join(logDir, `${task.taskId}.log`);
    if (fs.existsSync(logFilePath)) {
      fs.unlinkSync(logFilePath);
      console.log(`[Queue] 已删除任务日志文件：${logFilePath}`);
    }
  } catch (e) {
    console.error(`[Queue] 删除任务日志文件失败：`, e);
  }
};

/**
 * POST /api/v1/queue/clear/completed
 * 清空已完成任务
 */
queueRouter.post('/clear/completed', async (c) => {
  try {
    const result = await db
      .delete(queueTasks)
      .where(eq(queueTasks.status, 'completed'))
      .returning();

    // 删除日志文件
    result.forEach((task) => deleteTaskFiles(task));

    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      data: { cleared: result.length },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to clear completed tasks',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/queue/clear/aborted
 * 清空已终止任务
 */
queueRouter.post('/clear/aborted', async (c) => {
  try {
    const result = await db.delete(queueTasks).where(eq(queueTasks.status, 'aborted')).returning();

    // 删除日志文件
    result.forEach((task) => deleteTaskFiles(task));

    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      data: { cleared: result.length },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to clear aborted tasks',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/queue/clear/failed
 * 清空已失败任务
 */
queueRouter.post('/clear/failed', async (c) => {
  try {
    const result = await db.delete(queueTasks).where(eq(queueTasks.status, 'failed')).returning();

    // 删除日志文件
    result.forEach((task) => deleteTaskFiles(task));

    websocketService.broadcast('queue:update', {});

    return c.json({
      success: true,
      data: { cleared: result.length },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to clear failed tasks',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/queue/statistics
 * 获取队列统计信息
 */
queueRouter.get('/statistics', async (c) => {
  try {
    const allTasks = await db.query.queueTasks.findMany();

    const pending = allTasks.filter((t) => t.status === 'pending').length;
    const processing = allTasks.filter((t) => t.status === 'processing').length;
    const completed = allTasks.filter((t) => t.status === 'completed').length;
    const failed = allTasks.filter((t) => t.status === 'failed').length;

    // 计算平均生成时间
    const completedTasks = allTasks.filter((t) => t.status === 'completed' && t.generationTime);
    const avgGenerationTime =
      completedTasks.length > 0
        ? completedTasks.reduce((sum, t) => sum + (t.generationTime || 0), 0) /
          completedTasks.length
        : 0;

    // 按模式分类的平均时间
    const avgGenerationTimeByMode: Record<string, number> = {};
    const modes = ['txt2img', 'img2img', 'inpaint', 'upscale'];

    for (const mode of modes) {
      const modeTasks = allTasks.filter(
        (t) => t.status === 'completed' && t.mode === mode && t.generationTime,
      );
      if (modeTasks.length > 0) {
        avgGenerationTimeByMode[mode] =
          modeTasks.reduce((sum, t) => sum + (t.generationTime || 0), 0) / modeTasks.length;
      }
    }

    // 按模型分类的平均时间（取前10个最常用的模型）
    const avgGenerationTimeByModel: Record<string, number> = {};
    const modelTasksMap: Record<string, number[]> = {};

    completedTasks.forEach((task) => {
      if (task.modelPath && task.generationTime) {
        if (!modelTasksMap[task.modelPath]) {
          modelTasksMap[task.modelPath] = [];
        }
        modelTasksMap[task.modelPath]!.push(task.generationTime);
      }
    });

    // 计算每个模型的平均时间
    Object.entries(modelTasksMap).forEach(([modelPath, times]) => {
      if (times.length >= 3) {
        // 至少3次运行才统计
        avgGenerationTimeByModel[modelPath] = times.reduce((sum, t) => sum + t, 0) / times.length;
      }
    });

    return c.json({
      success: true,
      data: {
        total: allTasks.length,
        pending,
        processing,
        completed,
        failed,
        avgGenerationTime,
        avgGenerationTimeByMode,
        avgGenerationTimeByModel,
      },
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get statistics',
      },
      500,
    );
  }
});

export default queueRouter;
