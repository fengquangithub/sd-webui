import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { getSdCppWrapper } from '../generation/generation.routes';
import { getTaskQueue } from '../../services/taskQueue';
import * as fs from 'fs';

export const quantizeRouter = new Hono();

/**
 * POST /api/v1/quantize/convert - 启动量化转换任务
 */
quantizeRouter.post(
  '/convert',
  zValidator(
    'json',
    z.object({
      inputModelPath: z.string().min(1, '输入模型路径不能为空'),
      outputPath: z.string().optional(),
      weightType: z.string().optional(),
      tensorTypeRules: z.string().optional(),
      convertName: z.string().optional(),
    }),
  ),
  async (c) => {
    try {
      const body = c.req.valid('json');
      const { inputModelPath, outputPath, weightType, tensorTypeRules, convertName } = body;

      // 验证输入文件是否存在
      if (!fs.existsSync(inputModelPath)) {
        return c.json(
          {
            success: false,
            error: '输入模型文件不存在',
          },
          400,
        );
      }

      const wrapper = await getSdCppWrapper();
      const taskQueue = getTaskQueue(wrapper);
      const taskId = `quantize_${Date.now()}`;

      // 解析输出路径
      const pathModule = require('path');
      const outputDir = outputPath ? pathModule.dirname(outputPath) : './outputs';
      const outputFileName = outputPath ? pathModule.basename(outputPath) : undefined;

      console.log(`[Quantize] 创建量化任务: ${taskId}`);
      console.log(`[Quantize] 输入模型: ${inputModelPath}`);
      console.log(`[Quantize] 输出目录: ${outputDir}`);
      if (weightType) console.log(`[Quantize] 权重类型: ${weightType}`);
      if (tensorTypeRules) console.log(`[Quantize] Tensor规则: ${tensorTypeRules}`);

      // 将任务添加到队列
      const queueTask = await taskQueue.addTask({
        taskId,
        priority: 0,
        mode: 'quantize',
        prompt: `量化转换: ${pathModule.basename(inputModelPath)}`,
        negativePrompt: '',
        parameters: {
          sampler: 'euler_a',
          steps: 20,
          cfgScale: 7.5,
          seed: -1,
          width: 512,
          height: 512,
        },
        modelPath: inputModelPath,
        quantizeConfig: {
          inputModelPath,
          outputPath,
          weightType,
          tensorTypeRules,
          convertName,
          outputDir,
          outputFileName,
        },
      });

      console.log(`[Quantize] ✅ 任务已添加到队列`);

      // WebSocket 推送更新
      const { websocketService } = await import('../../websocket');
      websocketService.broadcast('queue:update', {});

      return c.json({
        success: true,
        taskId: queueTask.taskId,
        status: queueTask.status,
        progress: queueTask.progress,
      });
    } catch (error: any) {
      console.error('[Quantize] 转换失败:', error);
      return c.json(
        {
          success: false,
          error: error.message || '转换失败',
        },
        500,
      );
    }
  },
);

/**
 * GET /api/v1/quantize/status/:taskId - 查询任务状态
 */
quantizeRouter.get('/status/:taskId', async (c) => {
  try {
    const taskId = c.req.param('taskId');
    const wrapper = await getSdCppWrapper();
    const { getTaskQueue } = await import('../../services/taskQueue');
    const taskQueue = getTaskQueue(wrapper);

    // 首先从队列数据库查询任务
    const { db } = await import('../../db/database');
    const { queueTasks } = await import('../../db/schema');
    const { eq } = await import('drizzle-orm');
    
    const dbTask = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    if (!dbTask) {
      // 回退到 wrapper 查询（兼容旧任务）
      const task = wrapper.getTask(taskId);
      if (!task) {
        return c.json(
          {
            success: false,
            error: '任务不存在',
          },
          404,
        );
      }
      return c.json({
        success: true,
        taskId: task.id,
        status: task.status,
        progress: task.progress || 0,
        logs: [],
        outputPath: task.outputPath,
        error: task.error,
      });
    }

    // 从数据库读取任务状态
    const status = dbTask.status === 'processing' ? 'running' : dbTask.status;
    const progress = dbTask.progress || 0;

    // 从日志文件读取日志
    let logs: string[] = [];
    try {
      const logFilePath = wrapper.getLogFilePath();
      if (logFilePath && fs.existsSync(logFilePath)) {
        const logContent = fs.readFileSync(logFilePath, 'utf-8');
        logs = logContent.split('\n').filter((line: string) => line.trim().length > 0);
      }
    } catch (err) {
      console.error('[Quantize] 读取日志文件失败:', err);
    }

    return c.json({
      success: true,
      taskId: dbTask.taskId,
      status,
      progress,
      logs,
      error: dbTask.errorMessage,
    });
  } catch (error: any) {
    console.error('[Quantize] 查询任务状态失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '查询任务状态失败',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/quantize/stream/:taskId - SSE流式推送任务状态和日志
 */
quantizeRouter.get('/stream/:taskId', async (c) => {
  try {
    const taskId = c.req.param('taskId');
    const wrapper = await getSdCppWrapper();
    const { getTaskQueue } = await import('../../services/taskQueue');
    const { db } = await import('../../db/database');
    const { queueTasks } = await import('../../db/schema');
    const { eq } = await import('drizzle-orm');

    // 检查任务是否存在（优先从数据库查询）
    const dbTask = await db.query.queueTasks.findFirst({
      where: eq(queueTasks.taskId, taskId),
    });

    if (!dbTask) {
      // 回退到 wrapper 查询（兼容旧任务）
      const task = wrapper.getTask(taskId);
      if (!task) {
        return c.json(
          {
            success: false,
            error: '任务不存在',
          },
          404,
        );
      }
    } else {
      console.log(`[Quantize SSE] 📡 从数据库找到任务: ${taskId}, 状态: ${dbTask.status}`);
    }

    console.log(`[Quantize SSE] 📡 新的SSE连接: ${taskId}`);

    // 设置 SSE headers
    c.header('Content-Type', 'text/event-stream');
    c.header('Cache-Control', 'no-cache');
    c.header('Connection', 'keep-alive');
    c.header('Access-Control-Allow-Origin', '*');

    // 发送初始连接消息
    const encoder = new TextEncoder();
    c.res.body?.cancel(); // 清除默认响应体

    const stream = new ReadableStream({
      async start(controller) {
        let isClosed = false;

        // 发送消息的辅助函数
        const sendMessage = (data: any) => {
          if (isClosed) return;
          try {
            const message = `data: ${JSON.stringify(data)}\n\n`;
            controller.enqueue(encoder.encode(message));
          } catch (err) {
            console.error('[Quantize SSE] 发送消息失败:', err);
            isClosed = true;
          }
        };

        // 读取当前所有日志
        let allLogs: string[] = [];
        try {
          const logFilePath = wrapper.getLogFilePath();
          if (logFilePath && fs.existsSync(logFilePath)) {
            const logContent = fs.readFileSync(logFilePath, 'utf-8');
            allLogs = logContent.split('\n').filter((line: string) => line.trim().length > 0);
          }
        } catch (err) {
          console.error('[Quantize SSE] 读取初始日志失败:', err);
        }

        // 发送初始状态（包含所有日志）
        const initialStatus = dbTask ? (dbTask.status === 'processing' ? 'running' : dbTask.status) : 'running';
        const initialProgress = dbTask ? dbTask.progress || 0 : 0;
        
        sendMessage({
          type: 'connected',
          taskId,
          status: initialStatus,
          progress: initialProgress,
          logs: allLogs,
          message: 'SSE连接已建立',
        });

        // 记录已发送的日志行数
        let lastLineCount = allLogs.length;

        // 轮询定时器
        const pollInterval = setInterval(async () => {
          try {
            // 优先从数据库查询任务状态
            const currentDbTask = await db.query.queueTasks.findFirst({
              where: eq(queueTasks.taskId, taskId),
            });

            if (!currentDbTask) {
              // 回退到 wrapper 查询
              const currentTask = wrapper.getTask(taskId);
              if (!currentTask) {
                sendMessage({
                  type: 'error',
                  error: '任务不存在',
                });
                clearInterval(pollInterval);
                controller.close();
                isClosed = true;
                return;
              }
              
              // 读取新增日志
              let newLogs: string[] = [];
              try {
                const logFilePath = wrapper.getLogFilePath();
                if (logFilePath && fs.existsSync(logFilePath)) {
                  const logContent = fs.readFileSync(logFilePath, 'utf-8');
                  const allLines = logContent.split('\n').filter((line: string) => line.trim().length > 0);
                  if (allLines.length > lastLineCount) {
                    newLogs = allLines.slice(lastLineCount);
                    lastLineCount = allLines.length;
                  }
                }
              } catch (err) {
                console.error('[Quantize SSE] 读取日志文件失败:', err);
              }

              // 发送状态更新
              sendMessage({
                type: 'update',
                status: currentTask.status,
                progress: currentTask.progress || 0,
                logs: newLogs,
                outputPath: currentTask.outputPath,
                error: currentTask.error,
              });

              // 如果任务完成或失败，停止轮询
              if (currentTask.status === 'completed' || currentTask.status === 'failed') {
                console.log(`[Quantize SSE] ✅ 任务结束: ${currentTask.status}`);
                isClosed = true;
                clearInterval(pollInterval);
                controller.close();
                return;
              }
            } else {
              // 从数据库读取状态
              const status = currentDbTask.status === 'processing' ? 'running' : currentDbTask.status;
              const progress = currentDbTask.progress || 0;

              // 读取新增日志
              let newLogs: string[] = [];
              try {
                const logFilePath = wrapper.getLogFilePath();
                if (logFilePath && fs.existsSync(logFilePath)) {
                  const logContent = fs.readFileSync(logFilePath, 'utf-8');
                  const allLines = logContent.split('\n').filter((line: string) => line.trim().length > 0);
                  if (allLines.length > lastLineCount) {
                    newLogs = allLines.slice(lastLineCount);
                    lastLineCount = allLines.length;
                  }
                }
              } catch (err) {
                console.error('[Quantize SSE] 读取日志文件失败:', err);
              }

              // 发送状态更新
              sendMessage({
                type: 'update',
                status,
                progress,
                logs: newLogs,
                error: currentDbTask.errorMessage,
              });

              // 如果任务完成或失败，停止轮询
              if (currentDbTask.status === 'completed' || currentDbTask.status === 'failed' || currentDbTask.status === 'aborted') {
                console.log(`[Quantize SSE] ✅ 任务结束: ${currentDbTask.status}`);
                isClosed = true;
                clearInterval(pollInterval);
                controller.close();
                return;
              }
            }
          } catch (err) {
            console.error('[Quantize SSE] 轮询错误:', err);
          }
        }, 1000);

        // 清理函数
        return () => {
          console.log(`[Quantize SSE] 🔌 连接关闭: ${taskId}`);
          clearInterval(pollInterval);
          isClosed = true;
        };
      },
    });

    return c.newResponse(stream as any, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('[Quantize SSE] 创建SSE连接失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '创建SSE连接失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/quantize/cancel/:taskId - 取消任务
 */
quantizeRouter.post('/cancel/:taskId', async (c) => {
  try {
    const taskId = c.req.param('taskId');
    const wrapper = await getSdCppWrapper();

    wrapper.abort();

    console.log(`[Quantize] 取消任务: ${taskId}`);

    return c.json({
      success: true,
      message: '任务已取消',
    });
  } catch (error: any) {
    console.error('[Quantize] 取消任务失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '取消任务失败',
      },
      500,
    );
  }
});
