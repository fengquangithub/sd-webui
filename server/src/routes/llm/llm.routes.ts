import { Hono } from 'hono';
import { z } from 'zod';
import { llmModelService } from '../../services/llmModelService';
import { eventBus } from '../../websocket/eventBus';

/**
 * LLM 模型管理路由
 */
export const llmRouter = new Hono();

// Schema 验证定义
const scanLlmModelsSchema = z.object({
  directory: z.string().min(1, '目录路径不能为空'),
});

/**
 * GET /api/v1/llm/models - 获取所有 LLM 模型列表
 */
llmRouter.get('/models', async (c) => {
  try {
    const models = await llmModelService.getAllLlmModels();
    return c.json({
      success: true,
      data: models,
    });
  } catch (error: any) {
    console.error('获取 LLM 模型列表失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '获取 LLM 模型列表失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/llm/models/scan - 扫描 LLM 模型目录
 */
llmRouter.post('/models/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = scanLlmModelsSchema.parse(body);

    // 执行扫描
    const scanResult = await llmModelService.scanLlmModels(directory);

    // 保存新模型到数据库
    const savedModels = [];
    for (const newModel of scanResult.newModels) {
      const id = await llmModelService.saveLlmModel(newModel);
      if (id) {
        savedModels.push({ ...newModel, id });
      }
    }

    // 处理已删除的模型
    for (const removedPath of scanResult.removedModels) {
      // TODO: 从数据库中删除
    }

    // 广播扫描完成事件
    eventBus.publish('llm:scan_complete', {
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
 * DELETE /api/v1/llm/models/:id - 删除 LLM 模型记录
 */
llmRouter.delete('/models/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    // 验证模型存在
    const models = await llmModelService.getAllLlmModels();
    const model = models.find((m) => m.id === id);

    if (!model) {
      return c.json(
        {
          success: false,
          error: 'LLM 模型不存在',
        },
        404,
      );
    }

    // 从数据库删除
    const deleted = await llmModelService.deleteLlmModel(id);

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
      message: 'LLM 模型删除成功',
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
