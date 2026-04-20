import { Hono } from 'hono';
import { z } from 'zod';
import { vaeModelService } from '../../services/vaeModelService';
import { eventBus } from '../../websocket/eventBus';

/**
 * VAE 模型管理路由
 */
export const vaeRouter = new Hono();

// Schema 验证定义
const scanVaeModelsSchema = z.object({
  directory: z.string().min(1, '目录路径不能为空'),
});

/**
 * GET /api/v1/vae/models - 获取所有 VAE 模型列表
 */
vaeRouter.get('/models', async (c) => {
  try {
    const models = await vaeModelService.getAllVaeModels();
    return c.json({
      success: true,
      data: models,
    });
  } catch (error: any) {
    console.error('获取 VAE 模型列表失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '获取 VAE 模型列表失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/vae/models/scan - 扫描 VAE 模型目录
 */
vaeRouter.post('/models/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = scanVaeModelsSchema.parse(body);

    // 执行扫描
    const scanResult = await vaeModelService.scanVaeModels(directory);

    // 保存新模型到数据库
    const savedModels = [];
    for (const newModel of scanResult.newModels) {
      const id = await vaeModelService.saveVaeModel(newModel);
      if (id) {
        savedModels.push({ ...newModel, id });
      }
    }

    // 处理已删除的模型
    for (const removedPath of scanResult.removedModels) {
      // TODO: 从数据库中删除
    }

    // 广播扫描完成事件
    eventBus.publish('vae:scan_complete', {
      scanned: scanResult.scanned,
      newCount: savedModels.length,
      removedCount: scanResult.removedModels.length,
    });

    return c.json({
      success: true,
      data: {
        scanned: scanResult.scanned,
        newModels: savedModels,
        existingModels: scanResult.existingModels,
        removedModels: scanResult.removedModels,
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '扫描失败',
      },
      400,
    );
  }
});

/**
 * DELETE /api/v1/vae/models/:id - 删除 VAE 模型记录
 */
vaeRouter.delete('/models/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    // 验证模型存在
    const models = await vaeModelService.getAllVaeModels();
    const model = models.find((m) => m.id === id);

    if (!model) {
      return c.json(
        {
          success: false,
          error: 'VAE 模型不存在',
        },
        404,
      );
    }

    // 从数据库删除
    const deleted = await vaeModelService.deleteVaeModel(id);

    if (!deleted) {
      return c.json(
        {
          success: false,
          error: '删除失败',
        },
        500,
      );
    }

    return c.json({
      success: true,
      message: 'VAE 模型删除成功',
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '删除失败',
      },
      400,
    );
  }
});
