import { Hono } from 'hono';
import { z } from 'zod';
import { taeModelService } from '../../services/taeModelService';
import { eventBus } from '../../websocket/eventBus';

/**
 * TAE 模型管理路由
 */
export const taeRouter = new Hono();

// Schema 验证定义
const scanTaeModelsSchema = z.object({
  directory: z.string().min(1, '目录路径不能为空'),
});

/**
 * GET /api/v1/tae/models - 获取所有 TAE 模型列表
 */
taeRouter.get('/models', async (c) => {
  try {
    const models = await taeModelService.getAllTaeModels();
    return c.json({
      success: true,
      data: models,
    });
  } catch (error: any) {
    console.error('获取 TAE 模型列表失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '获取 TAE 模型列表失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/tae/models/scan - 扫描 TAE 模型目录
 */
taeRouter.post('/models/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = scanTaeModelsSchema.parse(body);

    // 执行扫描
    const scanResult = await taeModelService.scanTaeModels(directory);

    // 保存新模型到数据库
    const savedModels = [];
    for (const newModel of scanResult.newModels) {
      const id = await taeModelService.saveTaeModel(newModel);
      if (id) {
        savedModels.push({ ...newModel, id });
      }
    }

    // 删除已移除的模型
    if (scanResult.removedModels.length > 0) {
      console.log(`🗑️  检测到 ${scanResult.removedModels.length} 个已移除的 TAE 模型`);
      // 这里可以添加逻辑从数据库中删除已不存在的模型记录
    }

    // 广播事件通知前端刷新
    eventBus.publish('tae:scan_complete', {
      scanned: scanResult.scanned,
      newCount: savedModels.length,
      existingCount: scanResult.existingModels.length,
      removedCount: scanResult.removedModels.length,
    });

    return c.json({
      success: true,
      data: {
        ...scanResult,
        newModels: savedModels,
      },
    });
  } catch (error: any) {
    console.error('扫描 TAE 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '扫描 TAE 模型失败',
      },
      400,
    );
  }
});

/**
 * DELETE /api/v1/tae/models/:id - 删除 TAE 模型记录
 */
taeRouter.delete('/models/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: '无效的模型 ID',
        },
        400,
      );
    }

    await taeModelService.deleteTaeModel(id);

    // 广播事件通知前端刷新
    eventBus.publish('tae:model_deleted', { id });

    return c.json({
      success: true,
      message: 'TAE 模型已删除',
    });
  } catch (error: any) {
    console.error('删除 TAE 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '删除 TAE 模型失败',
      },
      500,
    );
  }
});
