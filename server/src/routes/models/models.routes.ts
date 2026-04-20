import { Hono } from 'hono';
import { z } from 'zod';
import { modelService } from '../../services/modelService';
import { controlNetModelService } from '../../services/controlNetModelService';
import { db } from '../../db/database';
import { models } from '../../db/schema';
import { eq, desc, asc, like, and } from 'drizzle-orm';
import { eventBus } from '../../websocket/eventBus';
import fs from 'fs';
import path from 'path';

/**
 * 模型管理路由
 */
export const modelsRouter = new Hono();

// ─── Schema 验证 ───────────────────────────────────────

const scanModelsSchema = z.object({
  directory: z.string().min(1),
});

const loadModelSchema = z.object({
  modelId: z.number().int().positive(),
});

const setDefaultModelSchema = z.object({
  modelId: z.number().int().positive(),
});

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().min(1).max(100).default(20),
  search: z.string().optional(),
  type: z.enum(['stable-diffusion', 'upscale', 'inpaint']).optional(),
  architectureType: z.enum(['separated', 'integrated']).optional(),
  sortBy: z.enum(['name', 'fileSize', 'createdAt', 'usageCount']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ─── 路由处理器 ───────────────────────────────────────

/**
 * POST /api/v1/models/scan
 * 扫描模型目录
 */
modelsRouter.post('/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = scanModelsSchema.parse(body);

    // 执行扫描
    const scanResult = await modelService.scanModels(directory);

    // 保存新模型到数据库
    const savedModels = [];
    for (const newModel of scanResult.newModels) {
      const id = await modelService.saveModel(newModel);
      savedModels.push({ ...newModel, id });
    }

    // 处理已删除的模型
    for (const removedPath of scanResult.removedModels) {
      const model = await db.select().from(models).where(eq(models.path, removedPath)).limit(1);
      if (model.length > 0 && model[0]) {
        await modelService.deleteModel(model[0].id);
      }
    }

    // 广播扫描完成事件
    eventBus.publish('model:scan_complete', {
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
 * GET /api/v1/models
 * 获取模型列表（分页、搜索、排序）
 */
modelsRouter.get('/', async (c) => {
  try {
    const query = querySchema.parse(c.req.query());

    // 构建筛选条件
    const conditions = [];
    if (query.search) {
      conditions.push(like(models.name, `%${query.search}%`));
    }
    if (query.type) {
      conditions.push(eq(models.type, query.type));
    }
    if (query.architectureType) {
      conditions.push(eq(models.architectureType, query.architectureType));
    }

    // 查询总数
    const totalResult = await db
      .select({ count: models.id })
      .from(models)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const total = Number(totalResult[0]?.count || 0);

    // 排序字段
    const sortField =
      query.sortBy === 'name'
        ? models.name
        : query.sortBy === 'fileSize'
          ? models.fileSize
          : query.sortBy === 'usageCount'
            ? models.usageCount
            : models.createdAt;

    const orderFunc = query.sortOrder === 'asc' ? asc : desc;

    // 查询数据
    const modelList = await db
      .select()
      .from(models)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderFunc(sortField))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);

    return c.json({
      success: true,
      data: modelList,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '查询失败',
      },
      400,
    );
  }
});

/**
 * GET /api/v1/models/:id
 * 获取模型详情
 */
modelsRouter.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const model = await db.select().from(models).where(eq(models.id, id)).limit(1);

    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    return c.json({
      success: true,
      data: model[0],
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '查询失败',
      },
      400,
    );
  }
});

/**
 * POST /api/v1/models/load
 * 加载模型
 */
modelsRouter.post('/load', async (c) => {
  try {
    const body = await c.req.json();
    const { modelId } = loadModelSchema.parse(body);

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, modelId)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // TODO: 调用 sd-cpp 预加载模型
    // await sdCppWrapper.preloadModel(model[0].path);

    // 更新更新时间
    await db
      .update(models)
      .set({
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, modelId));

    // TODO: 未来启用WebSocket事件通知
    // eventBus.publish('model:loaded', {
    //   modelId: model[0]?.id,
    //   path: model[0]?.path,
    // });

    return c.json({
      success: true,
      message: '模型加载成功',
      data: model[0],
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '加载失败',
      },
      400,
    );
  }
});

/**
 * POST /api/v1/models/unload
 * 卸载模型
 */
modelsRouter.post('/unload', async (c) => {
  try {
    const body = await c.req.json();
    const { modelId } = loadModelSchema.parse(body);

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, modelId)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // TODO: 调用 sd-cpp 卸载模型
    // await sdCppWrapper.unloadModel();

    // 更新更新时间
    await db
      .update(models)
      .set({
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, modelId));

    // TODO: 未来启用WebSocket事件通知
    // eventBus.publish('model:unloaded', {
    //   modelId: model[0]?.id,
    // });

    return c.json({
      success: true,
      message: '模型卸载成功',
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '卸载失败',
      },
      400,
    );
  }
});

/**
 * POST /api/v1/models/default
 * 设置默认模型
 */
modelsRouter.post('/default', async (c) => {
  try {
    const body = await c.req.json();
    const { modelId } = setDefaultModelSchema.parse(body);

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, modelId)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // 设置默认模型
    await modelService.setDefaultModel(modelId);

    return c.json({
      success: true,
      message: '默认模型设置成功',
      data: model[0],
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '设置失败',
      },
      400,
    );
  }
});

/**
 * DELETE /api/v1/models/:id
 * 删除模型
 */
modelsRouter.delete('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, id)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // TODO: 可选：同时删除文件
    // if (deleteFile) {
    //   fs.unlinkSync(model[0].path);
    // }

    // 从数据库删除
    await modelService.deleteModel(id);

    return c.json({
      success: true,
      message: '模型删除成功',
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

/**
 * PUT /api/v1/models/:id/metadata
 * 更新模型元数据
 */
modelsRouter.put('/:id/metadata', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, id)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // 更新元数据
    await db
      .update(models)
      .set({
        description: body.description,
        metadata: body.metadata ? JSON.stringify(body.metadata) : model[0]?.metadata,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, id));

    const updated = await db.select().from(models).where(eq(models.id, id)).limit(1);

    return c.json({
      success: true,
      data: updated[0],
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '更新失败',
      },
      400,
    );
  }
});

/**
 * PATCH /api/v1/models/:id/architecture
 * 切换模型的架构类型（混合/分离）
 */
modelsRouter.patch('/:id/architecture', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();

    // 验证参数
    const { architectureType } = z
      .object({
        architectureType: z.enum(['separated', 'integrated']),
      })
      .parse(body);

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, id)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // 更新架构类型
    await db
      .update(models)
      .set({
        architectureType,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, id));

    const updated = await db.select().from(models).where(eq(models.id, id)).limit(1);

    return c.json({
      success: true,
      data: updated[0],
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '更新失败',
      },
      400,
    );
  }
});

/**
 * PATCH /api/v1/models/:id/config
 * 更新分离模型的 VAE 和 LLM 配置
 */
modelsRouter.patch('/:id/config', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();

    // 验证参数
    const { vaePath, taePath, llmPath } = z
      .object({
        vaePath: z.string().optional(),
        taePath: z.string().optional(),
        llmPath: z.string().optional(),
      })
      .parse(body);

    // 验证模型存在
    const model = await db.select().from(models).where(eq(models.id, id)).limit(1);
    if (!model || model.length === 0) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // 验证是否为分离模型
    if (model[0]?.architectureType !== 'separated') {
      return c.json(
        {
          success: false,
          error: '仅支持分离模型',
        },
        400,
      );
    }

    // 更新配置（空字符串转为 null）
    await db
      .update(models)
      .set({
        vaePath: vaePath === '' ? null : vaePath !== undefined ? vaePath : model[0]?.vaePath,
        taePath: taePath === '' ? null : taePath !== undefined ? taePath : model[0]?.taePath,
        llmPath: llmPath === '' ? null : llmPath !== undefined ? llmPath : model[0]?.llmPath,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, id));

    const updated = await db.select().from(models).where(eq(models.id, id)).limit(1);

    return c.json({
      success: true,
      data: updated[0],
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '更新失败',
      },
      400,
    );
  }
});

// ─── ControlNet 模型管理 ───────────────────────────────────────

/**
 * POST /api/v1/models/controlnet/scan
 * 扫描 ControlNet 模型目录并保存到数据库
 */
modelsRouter.post('/controlnet/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = z.object({ directory: z.string().min(1) }).parse(body);

    // 检查目录是否存在
    if (!fs.existsSync(directory)) {
      return c.json(
        {
          success: false,
          error: '目录不存在',
        },
        400,
      );
    }

    // 使用服务类扫描并保存
    const result = await controlNetModelService.scanControlNetModels(directory);

    return c.json({
      success: true,
      data: {
        models: result.models,
        count: result.models.length,
        totalScanned: result.totalScanned,
        errors: result.errors,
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
 * GET /api/v1/models/controlnet/list
 * 获取已注册的 ControlNet 模型列表（从数据库读取）
 */
modelsRouter.get('/controlnet/list', async (c) => {
  try {
    const models = await controlNetModelService.getAllControlNetModels();
    
    return c.json({
      success: true,
      data: {
        models,
        count: models.length,
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '获取列表失败',
      },
      400,
    );
  }
});

/**
 * POST /api/v1/models/controlnet/register
 * 注册新的 ControlNet 模型
 */
modelsRouter.post('/controlnet/register', async (c) => {
  try {
    const body = await c.req.json();
    const { name, path: modelPath, description } = z
      .object({
        name: z.string().min(1),
        path: z.string().min(1),
        description: z.string().optional(),
      })
      .parse(body);

    // 检查文件是否存在
    if (!fs.existsSync(modelPath)) {
      return c.json(
        {
          success: false,
          error: '模型文件不存在',
        },
        400,
      );
    }

    // 保存到数据库
    const model = await controlNetModelService.saveControlNetModel({
      name,
      path: modelPath,
      description,
    });

    return c.json({
      success: true,
      data: {
        model,
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '注册失败',
      },
      400,
    );
  }
});

/**
 * DELETE /api/v1/models/controlnet/:id
 * 删除 ControlNet 模型
 */
modelsRouter.delete('/controlnet/:id', async (c) => {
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

    const deleted = await controlNetModelService.deleteControlNetModel(id);
    
    if (!deleted) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    return c.json({
      success: true,
      message: '模型删除成功',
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
