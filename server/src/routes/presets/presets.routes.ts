import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../db/database';
import { presets } from '../../db/schema';
import { eq, desc } from 'drizzle-orm';
import { presetService } from '../../services/presetService';

/**
 * 预设管理路由
 */
export const presetsRouter = new Hono();

// 内置预设模板
const BUILTIN_PRESETS = [
  {
    name: '动漫风格',
    description: '生成动漫风格的图像，色彩鲜艳，线条清晰',
    category: 'style',
    prompt: 'anime style, vibrant colors, clean lines, detailed, high quality',
    negativePrompt: 'realistic, photo, blurry, low quality, ugly',
    parameters: JSON.stringify({
      sampler: 'euler_a',
      steps: 25,
      cfgScale: 9,
      seed: -1,
      width: 512,
      height: 768,
    }),
    isPublic: true,
  },
  {
    name: '摄影风格',
    description: '生成照片级真实的图像',
    category: 'style',
    prompt: 'photorealistic, highly detailed, sharp focus, professional photography, 8k',
    negativePrompt: 'cartoon, anime, painting, drawing, blurry, low quality',
    parameters: JSON.stringify({
      sampler: 'dpmpp_2m',
      steps: 30,
      cfgScale: 7,
      seed: -1,
      width: 768,
      height: 512,
    }),
    isPublic: true,
  },
  {
    name: '油画风格',
    description: '生成油画艺术风格的图像',
    category: 'style',
    prompt: 'oil painting, artistic, textured brush strokes, classical art style, masterpiece',
    negativePrompt: 'photo, realistic, digital art, 3d render',
    parameters: JSON.stringify({
      sampler: 'euler_a',
      steps: 28,
      cfgScale: 8,
      seed: -1,
      width: 640,
      height: 640,
    }),
    isPublic: true,
  },
  {
    name: '水彩风格',
    description: '生成水彩画风格的图像',
    category: 'style',
    prompt: 'watercolor painting, soft colors, flowing, artistic, delicate, hand painted',
    negativePrompt: 'photo, realistic, digital, 3d, sharp edges',
    parameters: JSON.stringify({
      sampler: 'dpmpp_sde',
      steps: 25,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    }),
    isPublic: true,
  },
  {
    name: '赛博朋克',
    description: '生成赛博朋克科幻风格的图像',
    category: 'style',
    prompt: 'cyberpunk, sci-fi, neon lights, futuristic city, high tech, dark atmosphere',
    negativePrompt: 'natural, daylight, rural, historical',
    parameters: JSON.stringify({
      sampler: 'dpmpp_2m_sde',
      steps: 35,
      cfgScale: 8,
      seed: -1,
      width: 768,
      height: 512,
    }),
    isPublic: true,
  },
  {
    name: '奇幻风景',
    description: '生成奇幻风格的风景图像',
    category: 'subject',
    prompt:
      'fantasy landscape, mountains, waterfalls, magical, ethereal, epic, detailed environment',
    negativePrompt: 'urban, modern, buildings, cars',
    parameters: JSON.stringify({
      sampler: 'euler_a',
      steps: 30,
      cfgScale: 7.5,
      seed: -1,
      width: 1024,
      height: 576,
    }),
    isPublic: true,
  },
  {
    name: '人像摄影',
    description: '生成高质量人像',
    category: 'subject',
    prompt:
      'portrait photography, beautiful face, detailed eyes, professional lighting, bokeh, 85mm',
    negativePrompt: 'ugly, deformed, noisy, blurry, distorted, out of focus',
    parameters: JSON.stringify({
      sampler: 'dpmpp_2m',
      steps: 30,
      cfgScale: 7,
      seed: -1,
      width: 512,
      height: 768,
    }),
    isPublic: true,
  },
  {
    name: '概念艺术',
    description: '生成游戏/电影概念艺术风格',
    category: 'style',
    prompt: 'concept art, game art, movie concept, detailed design, professional illustration',
    negativePrompt: 'photo, sketch, unfinished, low quality',
    parameters: JSON.stringify({
      sampler: 'dpmpp_2m_sde',
      steps: 32,
      cfgScale: 7.5,
      seed: -1,
      width: 768,
      height: 512,
    }),
    isPublic: true,
  },
];

/**
 * 初始化内置预设
 */
async function initializeBuiltInPresets(): Promise<void> {
  const now = new Date().toISOString();

  for (const preset of BUILTIN_PRESETS) {
    // 检查是否已存在
    const existing = await db.query.presets.findFirst({
      where: eq(presets.name, preset.name),
    });

    if (!existing) {
      await db.insert(presets).values({
        ...preset,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}

// 调用初始化
initializeBuiltInPresets().catch(console.error);

// Schema 验证定义
const createPresetSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  category: z.string().optional(),
  modelId: z.number().int().positive().optional(),
  loraConfig: z
    .array(
      z.object({
        modelId: z.number(),
        weight: z.number().min(-2).max(2),
        trigger: z.string().optional(),
      }),
    )
    .optional(),
  prompt: z.string().min(1),
  negativePrompt: z.string().optional(),
  parameters: z.object({
    sampler: z.string(),
    steps: z.number().int().positive(),
    cfgScale: z.number().positive(),
    seed: z.number().int(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  coverImage: z.string().optional(),
});

// GET /api/v1/presets/export - 导出预设（必须在 /:id 之前）
presetsRouter.get('/export', async (c) => {
  try {
    const exportData = await presetService.exportPresets();

    return c.json({
      success: true,
      data: exportData,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export presets',
      },
      500,
    );
  }
});

// POST /api/v1/presets/import - 导入预设（必须在 /:id 之前）
const importSchema = z.object({
  presets: z.array(createPresetSchema),
});

presetsRouter.post('/import', async (c) => {
  try {
    const body = await c.req.json();
    const validated = importSchema.parse(body);

    const importedCount = await presetService.importPresets(validated.presets);

    return c.json({
      success: true,
      data: { importedCount },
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
        error: error instanceof Error ? error.message : 'Failed to import presets',
      },
      500,
    );
  }
});

// GET /api/v1/presets - 获取预设列表
presetsRouter.get('/', async (c) => {
  try {
    const category = c.req.query('category');
    const search = c.req.query('search');

    const allPresets = await presetService.getPresets(category, search);

    return c.json({
      success: true,
      data: allPresets,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch presets',
      },
      500,
    );
  }
});

// GET /api/v1/presets/:id - 获取单个预设详情
presetsRouter.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const preset = await presetService.getPresetById(id);

    if (!preset) {
      return c.json(
        {
          success: false,
          error: 'Preset not found',
        },
        404,
      );
    }

    return c.json({
      success: true,
      data: preset,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch preset',
      },
      500,
    );
  }
});

// POST /api/v1/presets - 创建预设
presetsRouter.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const validated = createPresetSchema.parse(body);

    const id = await presetService.createPreset(validated);

    const created = await presetService.getPresetById(id);

    return c.json(
      {
        success: true,
        data: created,
      },
      201,
    );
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
        error: error instanceof Error ? error.message : 'Failed to create preset',
      },
      500,
    );
  }
});

// PUT /api/v1/presets/:id - 更新预设
const updatePresetSchema = createPresetSchema.partial();

presetsRouter.put('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();
    const validated = updatePresetSchema.parse(body);

    await presetService.updatePreset(id, validated);

    const updated = await presetService.getPresetById(id);

    return c.json({
      success: true,
      data: updated,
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
        error: error instanceof Error ? error.message : 'Failed to update preset',
      },
      500,
    );
  }
});

// DELETE /api/v1/presets/:id - 删除预设
presetsRouter.delete('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    await presetService.deletePreset(id);

    return c.json({
      success: true,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete preset',
      },
      500,
    );
  }
});

// POST /api/v1/presets/:id/apply - 应用预设
presetsRouter.post('/:id/apply', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const config = await presetService.applyPreset(id);

    return c.json({
      success: true,
      data: config,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to apply preset',
      },
      500,
    );
  }
});
