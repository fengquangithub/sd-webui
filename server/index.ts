// 入口文件 - 启动服务器
import server from './src/app';
import { cleanupRunningTasks } from './src/services/taskQueue';

console.log('🎨 Stable Diffusion WebUI Server');
console.log('================================');

// 添加进程退出处理
process.on('SIGTERM', async () => {
  console.log('[Server] 收到 SIGTERM 信号，清理运行中的任务...');
  await cleanupRunningTasks();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[Server] 收到 SIGINT 信号，清理运行中的任务...');
  await cleanupRunningTasks();
  process.exit(0);
});

process.on('uncaughtException', async (error) => {
  console.error('[Server] 未捕获的异常:', error);
  await cleanupRunningTasks();
  process.exit(1);
});

process.on('unhandledRejection', async (reason, promise) => {
  console.error('[Server] 未处理的 Promise 拒绝:', reason);
  await cleanupRunningTasks();
  process.exit(1);
});

export default {
  port: server.port,
  hostname: server.hostname,
  fetch: server.fetch,
  websocket: server.websocket,
  // 设置SSE长连接超时时间（0表示永不超时）
  idleTimeout: 0,
};
