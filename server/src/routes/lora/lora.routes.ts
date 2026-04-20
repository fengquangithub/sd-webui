import { Hono } from 'hono';
import { z } from 'zod';
import { loraModelService } from '../../services/loraModelService';
import { loraPresetService } from '../../services/loraPresetService';
import { eventBus } from '../../websocket/eventBus';
import { db } from '../../db/database';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';

export const loraRouter = new Hono();

// Schema 验证定义
const scanLoraModelsSchema = z.object({
  directory: z.string().min(1, '目录路径不能为空'),
});

const loraPresetSchema = z.object({
  name: z.string().min(1, '预设名称不能为空').max(100, '预设名称过长'),
  description: z.string().optional(),
  category: z.string().optional(),
  loraConfig: z
    .array(
      z.object({
        modelId: z.number(),
        weight: z.number().min(-2).max(2, '权重必须在 -2 到 2 之间'),
      }),
    )
    .min(1, '预设必须包含至少一个 LoRA 配置'),
  coverImage: z.string().url().optional(),
});

/**
 * GET /api/v1/lora/models - 获取所有 LoRA 模型列表
 */
loraRouter.get('/models', async (c) => {
  try {
    const models = await loraModelService.getAllLoraModels();
    return c.json({
      success: true,
      data: models,
    });
  } catch (error: any) {
    console.error('获取 LoRA 模型列表失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '获取 LoRA 模型列表失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/lora/models/scan - 扫描 LoRA 模型目录
 */
loraRouter.post('/models/scan', async (c) => {
  try {
    const body = await c.req.json();
    const { directory } = scanLoraModelsSchema.parse(body);

    // 执行扫描
    const result = await loraModelService.scanLoraModels(directory);

    // ✅ 保存 LoRA 目录路径到设置表
    const now = new Date().toISOString();
    const existingDirSetting = await db
      .select()
      .from(settings)
      .where(eq(settings.key, 'paths.loraDir'))
      .limit(1);
    if (existingDirSetting.length > 0) {
      await db
        .update(settings)
        .set({ value: directory, updatedAt: now })
        .where(eq(settings.key, 'paths.loraDir'));
    } else {
      await db.insert(settings).values({
        key: 'paths.loraDir',
        value: directory,
        updatedAt: now,
      });
    }

    // 保存新模型到数据库
    for (const newModel of result.newModels) {
      await loraModelService.saveLoraModel(newModel);
    }

    // 广播扫描完成事件
    eventBus.publish('lora:scan_complete', {
      scanned: result.scanned,
      newCount: result.newModels.length,
      removedCount: result.removedModels.length,
    });

    return c.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('扫描 LoRA 模型目录失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '扫描 LoRA 模型目录失败',
      },
      400,
    );
  }
});

/**
 * GET /api/v1/lora/models/search - 搜索 LoRA 模型
 */
loraRouter.get('/models/search', async (c) => {
  try {
    const keyword = c.req.query('keyword') || '';

    if (!keyword) {
      return c.json(
        {
          success: false,
          error: '请提供搜索关键词',
        },
        400,
      );
    }

    const models = await loraModelService.searchLoraModels(keyword);
    return c.json({
      success: true,
      data: models,
    });
  } catch (error: any) {
    console.error('搜索 LoRA 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '搜索 LoRA 模型失败',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/lora/models/by-hash/:hash - 根据 hash 获取 LoRA 模型
 */
loraRouter.get('/models/by-hash/:hash', async (c) => {
  try {
    const hash = c.req.param('hash');

    if (!hash) {
      return c.json(
        {
          success: false,
          error: '请提供 hash 值',
        },
        400,
      );
    }

    const model = await loraModelService.getLoraModelByHash(hash);

    if (!model) {
      return c.json(
        {
          success: false,
          error: '未找到对应的 LoRA 模型',
        },
        404,
      );
    }

    return c.json({
      success: true,
      data: {
        id: model.id,
        name: model.name,
        path: model.path,
        hash: model.hash,
        metadata: model.metadata 
          ? (typeof model.metadata === 'string' 
              ? JSON.parse(model.metadata) 
              : model.metadata)
          : undefined,
      },
    });
  } catch (error: any) {
    console.error('根据 hash 查询 LoRA 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '查询 LoRA 模型失败',
      },
      500,
    );
  }
});

/**
 * DELETE /api/v1/lora/models/:id - 删除 LoRA 模型记录
 */
loraRouter.delete('/models/:id', async (c) => {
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

    const deleted = await loraModelService.deleteLoraModel(id);

    if (!deleted) {
      return c.json(
        {
          success: false,
          error: '模型不存在',
        },
        404,
      );
    }

    // 广播删除事件
    eventBus.publish('lora:model_deleted', {
      modelId: id,
    });

    return c.json({
      success: true,
      message: '模型已删除',
    });
  } catch (error: any) {
    console.error('删除 LoRA 模型失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '删除 LoRA 模型失败',
      },
      500,
    );
  }
});

/**
 * PUT /api/v1/lora/models/:id/metadata - 更新 LoRA 模型的 metadata（修正触发词等）
 */
loraRouter.put('/models/:id/metadata', async (c) => {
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

    const body = await c.req.json();
    const { triggerWords, baseModel, tags } = body;

    // 更新数据库中的 metadata
    const updated = await loraModelService.updateLoraMetadata(id, {
      triggerWords,
      baseModel,
      tags,
    });

    if (!updated) {
      return c.json(
        {
          success: false,
          error: '模型不存在或更新失败',
        },
        404,
      );
    }

    // 广播更新事件
    eventBus.publish('lora:metadata_updated', {
      modelId: id,
      triggerWords,
    });

    return c.json({
      success: true,
      message: '元数据已更新',
    });
  } catch (error: any) {
    console.error('更新 LoRA 元数据失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '更新 LoRA 元数据失败',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/lora/presets - 获取所有 LoRA 预设列表
 */
loraRouter.get('/presets', async (c) => {
  try {
    const category = c.req.query('category');
    const presets = await loraPresetService.getAllPresets(category);

    return c.json({
      success: true,
      data: presets,
    });
  } catch (error: any) {
    console.error('获取 LoRA 预设列表失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '获取 LoRA 预设列表失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/lora/presets - 创建 LoRA 预设
 */
loraRouter.post('/presets', async (c) => {
  try {
    const body = await c.req.json();
    const preset = loraPresetSchema.parse(body);

    // 验证预设配置
    const presetData = {
      ...preset,
      loraConfig: preset.loraConfig,
    };

    const id = await loraPresetService.createPreset(presetData);

    // 广播创建事件
    eventBus.publish('lora:preset_created', {
      presetId: id,
      name: preset.name,
    });

    return c.json({
      success: true,
      data: { id },
      message: '预设创建成功',
    });
  } catch (error: any) {
    console.error('创建 LoRA 预设失败:', error);

    // Zod 验证错误处理
    if (error instanceof z.ZodError) {
      return c.json(
        {
          success: false,
          error: '参数验证失败',
          details: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        },
        400,
      );
    }

    return c.json(
      {
        success: false,
        error: error.message || '创建 LoRA 预设失败',
      },
      400,
    );
  }
});

/**
 * PUT /api/v1/lora/presets/:id - 更新 LoRA 预设
 */
loraRouter.put('/presets/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: '无效的预设 ID',
        },
        400,
      );
    }

    const body = await c.req.json();
    const update = loraPresetSchema.partial().parse(body);

    const updated = await loraPresetService.updatePreset(id, update);

    if (!updated) {
      return c.json(
        {
          success: false,
          error: '预设不存在或更新失败',
        },
        404,
      );
    }

    // 广播更新事件
    eventBus.publish('lora:preset_updated', {
      presetId: id,
    });

    return c.json({
      success: true,
      message: '预设已更新',
    });
  } catch (error: any) {
    console.error('更新 LoRA 预设失败:', error);

    if (error instanceof z.ZodError) {
      return c.json(
        {
          success: false,
          error: '参数验证失败',
          details: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        },
        400,
      );
    }

    return c.json(
      {
        success: false,
        error: error.message || '更新 LoRA 预设失败',
      },
      500,
    );
  }
});

/**
 * DELETE /api/v1/lora/presets/:id - 删除 LoRA 预设
 */
loraRouter.delete('/presets/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: '无效的预设 ID',
        },
        400,
      );
    }

    const deleted = await loraPresetService.deletePreset(id);

    if (!deleted) {
      return c.json(
        {
          success: false,
          error: '预设不存在',
        },
        404,
      );
    }

    // 广播删除事件
    eventBus.publish('lora:preset_deleted', {
      presetId: id,
    });

    return c.json({
      success: true,
      message: '预设已删除',
    });
  } catch (error: any) {
    console.error('删除 LoRA 预设失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '删除 LoRA 预设失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/lora/presets/:id/duplicate - 复制 LoRA 预设
 */
loraRouter.post('/presets/:id/duplicate', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: '无效的预设 ID',
        },
        400,
      );
    }

    const body = await c.req.json();
    const newName = body.name || `复制的预设 ${new Date().toLocaleTimeString()}`;

    const newId = await loraPresetService.duplicatePreset(id, newName);

    return c.json({
      success: true,
      data: { id: newId },
      message: '预设已复制',
    });
  } catch (error: any) {
    console.error('复制 LoRA 预设失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '复制 LoRA 预设失败',
      },
      500,
    );
  }
});

/**
 * GET /api/v1/lora/presets/:id/validate - 验证预设配置
 */
loraRouter.get('/presets/:id/validate', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: '无效的预设 ID',
        },
        400,
      );
    }

    const preset = await loraPresetService.getPresetById(id);

    if (!preset) {
      return c.json(
        {
          success: false,
          error: '预设不存在',
        },
        404,
      );
    }

    const validation = await loraPresetService.validatePreset(preset);

    return c.json({
      success: validation.valid,
      data: {
        valid: validation.valid,
        errors: validation.errors,
        presetName: preset.name,
      },
    });
  } catch (error: any) {
    console.error('验证 LoRA 预设失败:', error);
    return c.json(
      {
        success: false,
        error: error.message || '验证 LoRA 预设失败',
      },
      500,
    );
  }
});
