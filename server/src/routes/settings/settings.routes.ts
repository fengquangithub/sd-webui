import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../db/database';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';

/**
 * 设置管理路由
 */
export const settingsRouter = new Hono();

// 默认设置（仅作为后备，不主动插入数据库）
const DEFAULT_SETTINGS = {
  // 路径设置
  'paths.modelDir': './models',
  'paths.outputDir': './data/outputs',
  'paths.sdCppPath': '',
  'paths.vaeModelDir': '',
  'paths.llmPath': '',
  'paths.loraDir': '',
  'paths.textEncoderDir': '',
  'paths.photoMakerDir': '',

  // 性能设置
  'performance.threads': '4',
  'performance.maxMemory': '8192',
  'performance.defaultBatchSize': '1',

  // 性能优化设置（新增）
  'performanceOptimization.offloadToCpu': 'false',
  'performanceOptimization.mmap': 'true',
  'performanceOptimization.fa': 'false',
  'performanceOptimization.autoRecommend': 'true',

  // 界面设置
  'ui.theme': 'system',
  'ui.language': 'zh-CN',
  'ui.defaultMode': 'txt2img',
  'ui.imageDisplaySize': '512',

  // 生成默认值
  'generation.defaultSampler': 'euler_a',
  'generation.defaultScheduler': '',
  'generation.defaultSteps': '20',
  'generation.defaultCfgScale': '7.5',
  'generation.defaultWidth': '512',
  'generation.defaultHeight': '512',

  // 预览设置
  'preview.enabled': 'true',
  'preview.method': 'proj',
  'preview.interval': '1',
};

/**
 * 初始化默认设置（只在设置不存在时插入）
 */
async function initializeDefaultSettings(): Promise<void> {
  try {
    const now = new Date().toISOString();
    
    // 检查是否已经有设置存在
    const existingSettings = await db.query.settings.findMany();
    
    // 如果数据库中已有设置，跳过初始化（避免覆盖用户配置）
    if (existingSettings.length > 0) {
      console.log(`[Settings] 检测到已有 ${existingSettings.length} 个设置，跳过默认值初始化`);
      return;
    }

    console.log('[Settings] 初始化默认设置...');
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await db.insert(settings).values({
        key,
        value,
        description: `Default setting for ${key}`,
        updatedAt: now,
      });
    }
    console.log(`[Settings] 已初始化 ${Object.keys(DEFAULT_SETTINGS).length} 个默认设置`);
  } catch (error) {
    console.error('[Settings] 初始化失败:', error);
  }
}

// 调用初始化
initializeDefaultSettings().catch(console.error);

// GET /api/v1/settings - 获取所有设置
settingsRouter.get('/', async (c) => {
  try {
    const allSettings = await db.query.settings.findMany();

    const settingsObject = allSettings.reduce(
      (acc, s) => {
        acc[s.key] = s.value;
        return acc;
      },
      {} as Record<string, string>,
    );

    return c.json({
      success: true,
      data: settingsObject,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch settings',
      },
      500,
    );
  }
});

// PUT /api/v1/settings - 批量更新设置
const updateSettingsSchema = z.record(z.string());

settingsRouter.put('/', async (c) => {
  try {
    const body = await c.req.json();
    const validated = updateSettingsSchema.parse(body);

    const now = new Date().toISOString();
    const updated = [];

    for (const [key, value] of Object.entries(validated)) {
      const [result] = await db
        .insert(settings)
        .values({
          key,
          value,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: settings.key,
          set: {
            value,
            updatedAt: now,
          },
        })
        .returning();

      updated.push(result);
    }

    return c.json({
      success: true,
      data: updated.reduce(
        (acc, s) => {
          if (s) {
            acc[s.key] = s.value;
          }
          return acc;
        },
        {} as Record<string, string>,
      ),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json(
        {
          success: false,
          error: 'Validation failed',
          details: error.errors,
        },
        400,
      );
    }

    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update settings',
      },
      500,
    );
  }
});

// GET /api/v1/settings/:key - 获取单个设置
settingsRouter.get('/:key', async (c) => {
  try {
    const key = c.req.param('key');

    const setting = await db.query.settings.findFirst({
      where: eq(settings.key, key),
    });

    if (!setting) {
      // 返回默认值
      const defaultValue = DEFAULT_SETTINGS[key as keyof typeof DEFAULT_SETTINGS];
      if (defaultValue !== undefined) {
        return c.json({
          success: true,
          data: {
            key,
            value: defaultValue,
          },
        });
      }

      return c.json(
        {
          success: false,
          error: 'Setting not found',
        },
        404,
      );
    }

    return c.json({
      success: true,
      data: setting,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch setting',
      },
      500,
    );
  }
});

// PUT /api/v1/settings/:key - 更新单个设置
settingsRouter.put('/:key', async (c) => {
  try {
    const key = c.req.param('key');
    const body = await c.req.json();

    if (!body.value) {
      return c.json(
        {
          success: false,
          error: 'Value is required',
        },
        400,
      );
    }

    const now = new Date().toISOString();

    const [updated] = await db
      .insert(settings)
      .values({
        key,
        value: body.value,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: {
          value: body.value,
          updatedAt: now,
        },
      })
      .returning();

    return c.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update setting',
      },
      500,
    );
  }
});

// DELETE /api/v1/settings/:key - 删除设置
settingsRouter.delete('/:key', async (c) => {
  try {
    const key = c.req.param('key');

    await db.delete(settings).where(eq(settings.key, key));

    return c.json({
      success: true,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete setting',
      },
      500,
    );
  }
});
