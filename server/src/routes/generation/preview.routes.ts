/**
 * 预览 SSE 路由
 * 
 * 提供 Server-Sent Events 端点，实时推送预览图片更新
 * GET /api/v1/generate/preview/:taskId
 */

import { Hono } from 'hono';
import fs from 'fs';
import path from 'path';
import SdCppWrapper from '../../engine/sdCppWrapper';

// 全局 wrapper 实例引用（与 generation.routes.ts 共享）
let sdCppWrapperInstance: SdCppWrapper | null = null;

/**
 * 设置 wrapper 实例（由 generation.routes.ts 调用）
 */
export function setSdCppWrapper(wrapper: SdCppWrapper): void {
  sdCppWrapperInstance = wrapper;
}

/**
 * 获取 wrapper 实例
 */
function getSdCppWrapper(): SdCppWrapper | null {
  return sdCppWrapperInstance;
}

export const previewRouter = new Hono();
export const statusRouter = new Hono();

// 存储活跃的SSE连接
const activeConnections = new Map<string, {
  controller: ReadableStreamDefaultController;
  interval: NodeJS.Timeout;
}>();

/**
 * GET /api/v1/generate/preview/:taskId
 * SSE 端点：实时推送预览图片更新
 */
previewRouter.get('/:taskId', async (c) => {
  const taskId = c.req.param('taskId');
  
  console.log(`[Preview SSE] 📡 新的SSE连接: ${taskId}`);
  
  // 设置 SSE headers
  c.header('Content-Type', 'text/event-stream');
  c.header('Cache-Control', 'no-cache');
  c.header('Connection', 'keep-alive');
  c.header('Access-Control-Allow-Origin', '*');
  
  let lastModifiedTime = 0;
  let lastHeartbeatTime = Date.now();
  
  // 创建 EventStream
  const stream = new ReadableStream({
    start(controller) {
      console.log(`[Preview SSE] ✅ Stream started for task: ${taskId}`);
      
      // 发送初始连接消息
      console.log(`[Preview SSE] 📤 发送 connected 消息`);
      controller.enqueue(`data: ${JSON.stringify({
        type: 'connected',
        taskId,
        message: 'SSE连接已建立',
        timestamp: Date.now()
      })}\n\n`);
      console.log(`[Preview SSE] ✅ connected 消息已发送`);
      lastHeartbeatTime = Date.now();
      
      // 定期检查预览文件是否存在并更新
      console.log(`[Preview SSE] ⏰ 准备设置轮询定时器...`);
      let pollCount = 0;
      const interval = setInterval(() => {
        pollCount++;
        console.log(`[Preview SSE] 🔄 轮询第 ${pollCount} 次 taskId=${taskId}`);
        
        try {
          // 获取任务信息
          const wrapper = getSdCppWrapper();
          console.log(`[Preview SSE] 🔍 wrapper 是否存在: ${!!wrapper}`);
          
          if (!wrapper) {
            console.error(`[Preview SSE] ❌ Wrapper 实例未设置！`);
            return;
          }
          
          const task = wrapper.getTask(taskId);
          console.log(`[Preview SSE] 🔍 task 获取结果:`, task ? '存在' : '不存在');
          
          if (!task) {
            console.log(`[Preview SSE] ⚠️ 任务不存在: ${taskId}`);
            return; // 不关闭连接，继续轮询
          }
          
          console.log(`[Preview SSE] 📦 task 对象:`, {
            id: task.id,
            status: task.status,
            previewPath: task.previewPath,
            hasPreviewPath: !!task.previewPath
          });
          
          // 检查是否有预览路径
          if (!task.previewPath) {
            console.log(`[Preview SSE] ⚠️ 任务 ${taskId} 未启用预览或预览路径为空`);
            return; // 未启用预览，继续轮询
          }
          
          console.log(`[Preview SSE] 📁 检查预览文件: ${task.previewPath}`);
          
          // 检查预览文件是否存在
          if (fs.existsSync(task.previewPath)) {
            const stats = fs.statSync(task.previewPath);
            const currentTime = stats.mtimeMs;
            
            console.log(`[Preview SSE] ✅ 文件存在`);
            console.log(`[Preview SSE] 📊 文件大小: ${stats.size} bytes`);
            console.log(`[Preview SSE] 📊 当前修改时间: ${currentTime}`);
            console.log(`[Preview SSE] 📊 上次记录修改时间: ${lastModifiedTime}`);
            console.log(`[Preview SSE] 📊 是否需要推送: ${currentTime > lastModifiedTime}`);
            
            // 只有当文件被修改时才发送更新
            if (currentTime > lastModifiedTime) {
              lastModifiedTime = currentTime;
              
              // 构建预览图片的URL路径（使用 output 路由）
              const previewUrl = `/api/v1/files/output/${path.basename(task.previewPath)}`;
              
              controller.enqueue(`data: ${JSON.stringify({
                type: 'preview_update',
                taskId,
                previewPath: task.previewPath,
                previewUrl,
                timestamp: Date.now(),
                fileSize: stats.size
              })}\n\n`);
              
              console.log(`[Preview SSE] 🖼️ 推送预览更新: ${previewUrl}`);
              lastHeartbeatTime = Date.now();
            } else {
              console.log(`[Preview SSE] ⏭️ 文件未更新，跳过推送`);
            }
          } else {
            console.log(`[Preview SSE] ⚠️ 预览文件不存在: ${task.previewPath}`);
          }
          
          // 发送心跳（如果超过30秒没有发送消息）
          const timeSinceLastMessage = Date.now() - lastHeartbeatTime;
          if (timeSinceLastMessage > 5000) {
            console.log(`[Preview SSE] 💓 发送心跳包（${Math.round(timeSinceLastMessage / 1000)}s无数据）`);
            controller.enqueue(`data: ${JSON.stringify({
              type: 'heartbeat',
              taskId,
              timestamp: Date.now()
            })}\n\n`);
            lastHeartbeatTime = Date.now();
          }
          
          // ✅ 只在任务完成、失败或中止时关闭连接
          if (task.status === 'completed' || task.status === 'failed' || task.status === 'aborted') {
            console.log(`[Preview SSE] ✅ 任务结束 (${task.status}), 关闭SSE连接: ${taskId}`);
            
            // 发送最终状态
            controller.enqueue(`data: ${JSON.stringify({
              type: 'task_completed',
              taskId,
              status: task.status,
              timestamp: Date.now()
            })}\n\n`);
            
            clearInterval(interval);
            controller.close();
          }
        } catch (error) {
          console.error(`[Preview SSE] ❌ 错误:`, error);
        }
      }, 500); // 每500ms检查一次
      
      // 客户端断开连接时清理
      c.req.raw.signal.addEventListener('abort', () => {
        console.log(`[Preview SSE] 🔌 客户端断开连接: ${taskId}`);
        clearInterval(interval);
        controller.close();
      });
    },
    cancel() {
      console.log(`[Preview SSE] 🗑️ Stream cancelled for task: ${taskId}`);
    }
  });
  
  return c.body(stream);
});

/**
 * GET /api/v1/generate/task-status/:taskId/sse
 * SSE 端点：实时推送任务状态更新（进度、阶段等）
 */
statusRouter.get('/:taskId/sse', async (c) => {
  const taskId = c.req.param('taskId');
  
  console.log(`[Status SSE] 📡 新的状态SSE连接: ${taskId}`);
  
  // 设置 SSE headers
  c.header('Content-Type', 'text/event-stream');
  c.header('Cache-Control', 'no-cache');
  c.header('Connection', 'keep-alive');
  c.header('Access-Control-Allow-Origin', '*');
  
  let lastStatus = '';
  let lastProgress = -1;
  let lastPhase = '';
  
  // 创建 EventStream
  const stream = new ReadableStream({
    async start(controller) {
      console.log(`[Status SSE] ✅ Stream started for task: ${taskId}`);
      
      // 发送初始连接消息
      controller.enqueue(`data: ${JSON.stringify({
        type: 'connected',
        taskId,
        message: '状态SSE连接已建立',
        timestamp: Date.now()
      })}\n\n`);
      console.log(`[Status SSE] 📨 已发送初始连接消息`);
      
      // 定期检查任务状态并更新
      let lastHeartbeatTime = Date.now();
      
      // ✅ 连接建立后立即发送初始状态，避免浏览器超时
      const { db } = await import('../../db/database');
      const { queueTasks } = await import('../../db/schema');
      const { generationHistory } = await import('../../db/schema');
      const { eq } = await import('drizzle-orm');
      
      console.log(`[${new Date().toISOString()}] [Status SSE] 🔍 首次查询任务: ${taskId}`);
      
      let initialTask = await db.query.queueTasks.findFirst({
        where: eq(queueTasks.taskId, taskId),
      });
      
      if (!initialTask) {
        const historyTask = await db.query.generationHistory.findFirst({
          where: eq(generationHistory.taskId, taskId),
        });
        
        if (historyTask) {
          initialTask = {
            taskId: historyTask.taskId,
            status: 'completed',
            progress: 100,
            prompt: historyTask.prompt,
            outputImages: historyTask.outputImages || null,
            metadata: null,
            phase: 'complete',
            phaseMessage: null,
            createdAt: historyTask.createdAt,
            completedAt: historyTask.createdAt,
          } as any;
        }
      }
      
      if (initialTask) {
        // 更新lastStatus等变量，避免首次检查就推送重复数据
        lastStatus = initialTask.status || '';
        lastProgress = initialTask.progress || 0;
        lastPhase = initialTask.phase || '';
        
        console.log(`[${new Date().toISOString()}] [Status SSE] 📤 发送初始状态: status=${lastStatus}, progress=${lastProgress}%, phase=${lastPhase}`);
        
        const initialData = JSON.stringify({
          type: 'status_update',
          taskId: initialTask.taskId,
          status: initialTask.status,
          progress: initialTask.progress,
          phase: initialTask.phase,
          phaseMessage: initialTask.phaseMessage,
          prompt: initialTask.prompt,
          outputImages: initialTask.outputImages ? JSON.parse(initialTask.outputImages) : null,
          errorMessage: initialTask.errorMessage,
          metadata: initialTask.metadata ? JSON.parse(initialTask.metadata) : null,
          createdAt: initialTask.createdAt,
          completedAt: initialTask.completedAt,
          timestamp: Date.now()
        });
        
        controller.enqueue(`data: ${initialData}\n\n`);
        lastHeartbeatTime = Date.now(); // ✅ 重置心跳计时器
      } else {
        console.log(`[${new Date().toISOString()}] [Status SSE] ❌ 任务不存在: ${taskId}`);
        controller.enqueue(`data: ${JSON.stringify({
          type: 'task_not_found',
          taskId,
          message: '任务不存在',
          timestamp: Date.now()
        })}\n\n`);
        controller.close();
        return;
      }
      
      const checkInterval = setInterval(async () => {
        try {
          const now = new Date().toISOString();
          
          // 先从 queue_tasks 查询
          let task = await db.query.queueTasks.findFirst({
            where: eq(queueTasks.taskId, taskId),
          });
          
          console.log(`[${now}] [Status SSE] 📦 queue_tasks查询结果:`, task ? `找到` : '未找到');
          if (task) {
            console.log(`[Status SSE] 📦 原始task对象:`, JSON.stringify({
              taskId: task.taskId,
              status: task.status,
              progress: task.progress,
              phase: task.phase,
              phaseMessage: task.phaseMessage,
            }, null, 2));
          }
          
          // 如果 queue_tasks 没有，再从 generation_history 查询
          if (!task) {
            const historyTask = await db.query.generationHistory.findFirst({
              where: eq(generationHistory.taskId, taskId),
            });
            
            console.log(`[Status SSE] 📦 generation_history查询结果:`, historyTask ? `找到, status=${historyTask.status}` : '未找到');
            
            if (historyTask) {
              task = {
                taskId: historyTask.taskId,
                status: 'completed',
                progress: 100,
                prompt: historyTask.prompt,
                outputImages: historyTask.outputImages || null,
                metadata: historyTask.metadata,
                phase: 'complete',
                phaseMessage: null,
                createdAt: historyTask.createdAt,
                completedAt: historyTask.updatedAt || historyTask.createdAt,
              } as any;
            }
          }
          
          if (!task) {
            console.log(`[Status SSE] ❌ 任务不存在: ${taskId}`);
            controller.enqueue(`data: ${JSON.stringify({
              type: 'task_not_found',
              taskId,
              message: '任务不存在',
              timestamp: Date.now()
            })}\n\n`);
            clearInterval(checkInterval);
            controller.close();
            return;
          }
          
          // 如果任务已完成，发送最终状态后立即关闭
          if (task.status === 'completed' || task.status === 'failed') {
            console.log(`[Status SSE] ✅ 任务已结束 (${task.status}), 发送最终状态并关闭连接: ${taskId}`);
            
            controller.enqueue(`data: ${JSON.stringify({
              type: 'task_completed',
              taskId: task.taskId,
              status: task.status,
              progress: task.progress,
              outputImages: task.outputImages ? JSON.parse(task.outputImages) : null,
              timestamp: Date.now()
            })}\n\n`);
            
            clearInterval(checkInterval);
            controller.close();
            return;
          }
          
          // 检查状态是否变化
          const currentStatus = task.status || '';
          const currentProgress = task.progress || 0;
          const currentPhase = task.phase || '';
          
          console.log(`[Status SSE] 📋 当前任务状态: status=${currentStatus}, progress=${currentProgress}%, phase=${currentPhase}`);
          console.log(`[Status SSE] 📋 上次状态: status=${lastStatus}, progress=${lastProgress}, phase=${lastPhase}`);
          
          // 只有当状态、进度或阶段发生变化时才推送
          if (
            currentStatus !== lastStatus ||
            currentProgress !== lastProgress ||
            currentPhase !== lastPhase
          ) {
            console.log(`[${now}] [Status SSE] ✨ 检测到状态变化，准备推送！`);
            lastStatus = currentStatus;
            lastProgress = currentProgress;
            lastPhase = currentPhase;
            
            const statusData = JSON.stringify({
              type: 'status_update',
              taskId: task.taskId,
              status: task.status,
              progress: task.progress,
              phase: task.phase,
              phaseMessage: task.phaseMessage,
              prompt: task.prompt,
              outputImages: task.outputImages ? JSON.parse(task.outputImages) : null,
              errorMessage: task.errorMessage,
              metadata: task.metadata ? JSON.parse(task.metadata) : null,
              createdAt: task.createdAt,
              completedAt: task.completedAt,
              timestamp: Date.now()
            });
            
            console.log(`[${now}] ════════════════════════════════════════`);
            console.log(`[${now}] [Status SSE] 🚀 推送状态更新！`);
            console.log(`[${now}] [Status SSE] 📊 status=${task.status}, progress=${task.progress}%, phase=${task.phase}`);
            console.log(`[${now}] [Status SSE] 📤 推送的数据: ${statusData.substring(0, 200)}...`);
            console.log(`[${now}] ════════════════════════════════════════`);
            
            controller.enqueue(`data: ${statusData}\n\n`);
            lastHeartbeatTime = Date.now(); // 更新最后发送时间
          } else {
            console.log(`[${now}] [Status SSE] ⏭️ 状态未变化，跳过推送`);
            
            // 如果超过5秒没有发送任何消息，发送心跳保持连接
            const timeSinceLastMessage = Date.now() - lastHeartbeatTime;
            if (timeSinceLastMessage > 5000) {
              console.log(`[${now}] [Status SSE] 💓 发送心跳包（${Math.round(timeSinceLastMessage / 1000)}s无数据）`);
              controller.enqueue(`data: ${JSON.stringify({
                type: 'heartbeat',
                timestamp: Date.now()
              })}\n\n`);
              lastHeartbeatTime = Date.now();
            }
          }
        } catch (error) {
          console.error(`[Status SSE] ❌ 错误:`, error);
        }
      }, 500); // 每500ms检查一次
      
      // 客户端断开连接时清理
      c.req.raw.signal.addEventListener('abort', () => {
        const disconnectTime = new Date().toISOString();
        console.log(`[${disconnectTime}] [Status SSE] 🔌 客户端断开连接: ${taskId}`);
        clearInterval(checkInterval);
        controller.close();
      });
    },
    cancel() {
      console.log(`[Status SSE] 🗑️ Stream cancelled for task: ${taskId}`);
    }
  });
  
  return c.body(stream);
});

/**
 * 手动关闭指定任务的SSE连接
 */
export function closePreviewConnection(taskId: string): void {
  const connection = activeConnections.get(taskId);
  if (connection) {
    console.log(`[Preview SSE] 🚪 主动关闭连接: ${taskId}`);
    clearInterval(connection.interval);
    
    try {
      const closeData = JSON.stringify({
        type: 'connection_closed',
        taskId,
        message: '连接已关闭',
        timestamp: Date.now()
      });
      connection.controller.enqueue(`data: ${closeData}\n\n`);
      connection.controller.close();
    } catch (error) {
      console.error(`[Preview SSE] 关闭连接时出错:`, error);
    }
    
    activeConnections.delete(taskId);
  }
}
