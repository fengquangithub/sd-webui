import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { upgradeWebSocket, websocket } from 'hono/bun';
import { errorHandler, requestLogger, notFoundHandler } from './middleware/errorHandler';
import { WebSocketConnectionManager } from './websocket/connectionManager';
import { healthRouter } from './routes/health.routes';
import { generationRouter } from './routes/generation/generation.routes';
import filesRouter from './routes/files/files.routes';
import { modelsRouter } from './routes/models/models.routes';
import { historyRouter } from './routes/history/history.routes';
import { queueRouter } from './routes/queue/queue.routes';
import { presetsRouter } from './routes/presets/presets.routes';
import { settingsRouter } from './routes/settings/settings.routes';
import { monitorRouter } from './routes/monitor/monitor.routes';
import { exportRouter } from './routes/export/export.routes';
import {
  previewRouter as generationPreviewRouter,
  statusRouter as generationStatusRouter,
  setSdCppWrapper as setPreviewWrapper,
} from './routes/generation/preview.routes';
import { previewRouter } from './routes/preview/preview.routes';
import { loraRouter } from './routes/lora/lora.routes';
import { upscaleRouter } from './routes/upscale/upscale.routes';
import { vaeRouter } from './routes/vae/vae.routes';
import { taeRouter } from './routes/tae/tae.routes';
import { llmRouter } from './routes/llm/llm.routes';
import { photoMakerRouter } from './routes/photoMaker/photoMaker.routes';
import logsRouter from './routes/logs/logs.routes';
import { estimateRouter } from './routes/estimate/estimate.routes';
import { quantizeRouter } from './routes/quantize/quantize.routes';
import { metadataRouter } from './routes/generation/metadata.routes';
import { initializeDatabase } from './db/database';
import { startResourcePush } from './routes/monitor/monitor.routes';

// 创建 Hono 应用
const app = new Hono();

// WebSocket 连接管理器
let wsConnectionManager: WebSocketConnectionManager | null = null;

// 客户端 ID 计数器
let clientIdCounter = 0;

// ─── 中间件 ───────────────────────────────────────────────

// CORS 配置
app.use(
  '*',
  cors({
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    exposeHeaders: ['X-Request-Id'],
    maxAge: 86400,
  }),
);

// 安全头
app.use('*', secureHeaders());

// 请求日志
app.use('*', requestLogger);

// ─── 路由 ───────────────────────────────────────────────

// 初始化 WebSocket 连接管理器（服务器启动时）
wsConnectionManager = new WebSocketConnectionManager();
console.log('✅ WebSocket connection manager initialized at startup');

// WebSocket 路由
app.get(
  '/ws',
  upgradeWebSocket((c) => {
    const clientId = `client_${++clientIdCounter}`;
    
    return {
      onOpen(event, ws) {
        console.log(`🔌 WebSocket connection opened: ${clientId}`);
        
        // 注册连接
        wsConnectionManager!.handleConnection(ws, clientId);
      },
      
      onMessage(event, ws) {
        console.log('Received message:', event.data);
        try {
          const message = JSON.parse(event.data as string);
          // 处理客户端消息
          wsConnectionManager?.handleMessage(ws, message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      },
      
      onClose(event, ws) {
        console.log(`🔌 WebSocket connection closed: ${clientId}`);
      },
      
      onError(event, ws) {
        console.error(`❌ WebSocket error for ${clientId}:`, event);
      },
    };
  })
);

// API v1 路由
const apiV1 = new Hono();
apiV1.route('/', healthRouter);
apiV1.route('/generate', generationRouter);
apiV1.route('/generate/preview', generationPreviewRouter); // 预览图片 SSE: /api/v1/generate/preview/:taskId
apiV1.route('/generate/task-status', generationStatusRouter);  // 任务状态 SSE: /api/v1/generate/task-status/:taskId/sse
apiV1.route('/files', filesRouter);
apiV1.route('/models', modelsRouter);
apiV1.route('/history', historyRouter);
apiV1.route('/queue', queueRouter);
apiV1.route('/presets', presetsRouter);
apiV1.route('/settings', settingsRouter);
apiV1.route('/monitor', monitorRouter);
apiV1.route('/export', exportRouter);
apiV1.route('/preview', previewRouter);
apiV1.route('/lora', loraRouter);
apiV1.route('/upscale', upscaleRouter);
apiV1.route('/vae', vaeRouter);
apiV1.route('/tae', taeRouter);
apiV1.route('/llm', llmRouter);
apiV1.route('/photomaker', photoMakerRouter);
apiV1.route('/logs', logsRouter);
apiV1.route('/estimate', estimateRouter);
apiV1.route('/quantize', quantizeRouter);
apiV1.route('/metadata', metadataRouter);

// 注册 API 路由
app.route('/api/v1', apiV1);

// 启动资源监控推送
startResourcePush(2000); // 每 2 秒更新一次

// 404 处理
app.notFound(notFoundHandler);

// 错误处理
app.onError(errorHandler);

// ─── 服务器启动 ───────────────────────────────────────────

const PORT = process.env.SERVER_PORT || 7860;
const HOST = process.env.SERVER_HOST || '127.0.0.1';

// 初始化数据库
initializeDatabase();

console.log(`🚀 Server starting at http://${HOST}:${PORT}`);
console.log(`📡 WebSocket available at ws://${HOST}:${PORT}/ws`);

export default {
  port: Number(PORT),
  hostname: HOST,
  fetch: app.fetch,
  websocket
};
