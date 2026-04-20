import { Hono } from 'hono';
import { photoMakerModelService } from '../../services/photoMakerModelService';

export const photoMakerRouter = new Hono();

/**
 * GET /api/v1/photomaker/models
 * 获取所有 PhotoMaker 模型列表
 */
photoMakerRouter.get('/models', async (c) => {
  try {
    const models = await photoMakerModelService.getAllPhotoMakerModels();
    return c.json({
      success: true,
      data: models,
    });
  } catch (error) {
    console.error('获取 PhotoMaker 模型列表失败:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
      },
      500
    );
  }
});

/**
 * POST /api/v1/photomaker/models/scan
 * 扫描目录中的 PhotoMaker 模型
 */
photoMakerRouter.post('/models/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = body;

    if (!directory) {
      return c.json(
        {
          success: false,
          error: '请提供目录路径',
        },
        400
      );
    }

    const result = await photoMakerModelService.scanPhotoMakerModels(directory);

    return c.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('扫描 PhotoMaker 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '扫描失败',
      },
      500
    );
  }
});

/**
 * DELETE /api/v1/photomaker/models/:id
 * 删除 PhotoMaker 模型记录
 */
photoMakerRouter.delete('/models/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);

    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: '无效的模型 ID',
        },
        400
      );
    }

    const deleted = await photoMakerModelService.deletePhotoMakerModel(id);

    if (!deleted) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404
      );
    }

    return c.json({
      success: true,
      message: '模型删除成功',
    });
  } catch (error) {
    console.error('删除 PhotoMaker 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '删除失败',
      },
      500
    );
  }
});
