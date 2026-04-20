import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../../db/database';
import { settings, upscaleModels } from '../../db/schema';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { UpscaleModelService } from '../../services/upscaleModelService';

interface ModelFileInfo {
  fileName: string;
  fullPath: string;
}

export const upscaleRouter = new Hono();
const upscaleModelService = new UpscaleModelService();

/**
 * GET /api/v1/upscale/models - 获取可用的超分模型列表
 */
upscaleRouter.get('/models', async (c) => {
  try {
    // 从数据库查询所有超分模型
    const models = await upscaleModelService.getAllUpscaleModels();

    return c.json({
      success: true,
      data: models,
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '获取超分模型列表失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/upscale/models/scan - 扫描目录并保存到数据库
 */
upscaleRouter.post('/models/scan', zValidator('json', z.object({
  directory: z.string().min(1, '目录路径不能为空'),
})), async (c) => {
  try {
    const { directory } = c.req.valid('json');

    // 验证目录是否存在
    if (!fs.existsSync(directory)) {
      return c.json({
        success: false,
        error: '目录不存在',
      }, 400);
    }

    // 扫描目录
    const result = await upscaleModelService.scanUpscaleModels(directory);

    // 保存新模型到数据库
    for (const newModel of result.newModels) {
      await upscaleModelService.saveUpscaleModel(newModel);
    }

    return c.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '扫描失败',
      },
      500,
    );
  }
});

/**
 * DELETE /api/v1/upscale/models/:id - 删除超分模型记录
 */
upscaleRouter.delete('/models/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json({
        success: false,
        error: '无效的模型ID',
      }, 400);
    }

    const deleted = await upscaleModelService.deleteUpscaleModel(id);

    if (!deleted) {
      return c.json({
        success: false,
        error: '模型不存在',
      }, 404);
    }

    return c.json({
      success: true,
      message: '模型已删除',
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '删除失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/upscale/models/:modelId/custom-path - 保存自定义模型路径
 */
upscaleRouter.post('/models/:modelId/custom-path', zValidator('json', z.object({
  customPath: z.string().min(1, '模型路径不能为空'),
})), async (c) => {
  try {
    const { modelId } = c.req.param();
    const { customPath } = c.req.valid('json');

    // 验证文件是否存在
    if (!fs.existsSync(customPath)) {
      return c.json({
        success: false,
        error: '模型文件不存在',
      }, 400);
    }

    // 保存到数据库，key 格式：upscale.model.{modelId}.customPath
    const settingKey = `upscale.model.${modelId}.customPath`;
    const now = new Date().toISOString();
    await db.insert(settings).values({
      key: settingKey,
      value: customPath,
      updatedAt: now,
    }).onConflictDoUpdate({
      target: settings.key,
      set: { value: customPath, updatedAt: now },
    });

    return c.json({
      success: true,
      data: { modelId, customPath },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '保存模型路径失败',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/upscale/models/:modelId/custom-path - 获取自定义模型路径
 */
upscaleRouter.get('/models/:modelId/custom-path', async (c) => {
  try {
    const { modelId } = c.req.param();
    const settingKey = `upscale.model.${modelId}.customPath`;

    const setting = await db.query.settings.findFirst({
      where: eq(settings.key, settingKey),
    });

    return c.json({
      success: true,
      data: {
        modelId,
        customPath: setting?.value || null,
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '获取模型路径失败',
      },
      500,
    );
  }
});
