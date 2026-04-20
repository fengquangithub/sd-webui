import { Hono } from 'hono';
import { z } from 'zod';
import { historyRepository } from '../../services/historyRepository';
import { eventBus } from '../../websocket/eventBus';

// Body Parser 中间件
const bodyParser = async (c: any) => {
  const contentType = c.req.header('content-type');
  if (contentType?.includes('application/json')) {
    return await c.req.json();
  }
  return null;
};

/**
 * 历史记录路由
 */
export const historyRouter = new Hono();

// ─── Schema 验证 ───────────────────────────────────────

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().min(1).max(100).default(20),
  mode: z.enum(['txt2img', 'img2img', 'inpaint', 'upscale']).optional(),
  favorite: z.coerce.boolean().optional(),
  search: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(['pending', 'running', 'completed', 'failed']).optional(),
  sortBy: z.enum(['createdAt', 'generationTime', 'rating', 'id']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const updateHistorySchema = z.object({
  prompt: z.string().optional(),
  negativePrompt: z.string().optional(),
  tags: z.array(z.string()).optional(),
  rating: z.number().int().min(0).max(5).optional(),
  isFavorite: z.boolean().optional(),
  metadata: z.record(z.unknown()).optional(),
});

const batchDeleteSchema = z.object({
  ids: z.array(z.number().int().positive()),
});

// ─── 路由处理器 ───────────────────────────────────────

/**
 * GET /api/v1/history
 * 获取历史列表（分页、筛选）
 */
historyRouter.get('/', async (c) => {
  try {
    const query = querySchema.parse(c.req.query());

    const result = await historyRepository.findAll({
      page: query.page,
      pageSize: query.pageSize,
      mode: query.mode,
      favorite: query.favorite,
      search: query.search,
      startDate: query.startDate,
      endDate: query.endDate,
      status: query.status,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return c.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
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
 * DELETE /api/v1/history/batch
 * 批量删除 - 必须放在 /:id 路由之前，否则会被 /:id 匹配
 */
historyRouter.delete('/batch', async (c) => {
  try {
    // 手动解析 JSON 请求体 - 使用 Bun 的 Request.json() 方法
    const body = await c.req.raw.json();
    const { ids } = batchDeleteSchema.parse(body);

    const deletedCount = await historyRepository.batchDelete(ids);

    // 广播删除事件
    for (const id of ids) {
      eventBus.publish('history:deleted', { id });
    }

    return c.json({
      success: true,
      data: {
        deletedCount,
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '批量删除失败',
      },
      400,
    );
  }
});

/**
 * GET /api/v1/history/:id
 * 获取历史详情
 */
historyRouter.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const record = await historyRepository.findById(id);

    if (!record) {
      return c.json(
        {
          success: false,
          error: '记录不存在',
        },
        404,
      );
    }

    return c.json({
      success: true,
      data: record,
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
 * GET /api/v1/history/:id/png-info
 * 读取 PNG Info
 */
historyRouter.get('/:id/png-info', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const record = await historyRepository.findById(id);

    if (!record) {
      return c.json(
        {
          success: false,
          error: '记录不存在',
        },
        404,
      );
    }

    // TODO: 从图片文件读取 PNG Info
    // const pngInfo = await readPngInfo(record.imageUrl);

    return c.json({
      success: true,
      data: {
        parameters: record.metadata ? JSON.parse(record.metadata) : null,
        prompt: record.prompt,
        negativePrompt: record.negativePrompt,
      },
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '读取失败',
      },
      400,
    );
  }
});

/**
 * DELETE /api/v1/history/:id
 * 删除单条历史
 */
historyRouter.delete('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const deleted = await historyRepository.delete(id);

    if (!deleted) {
      return c.json(
        {
          success: false,
          error: '删除失败',
        },
        400,
      );
    }

    // 广播删除事件
    eventBus.publish('history:deleted', { id });

    return c.json({
      success: true,
      message: '删除成功',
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
 * POST /api/v1/history/:id/favorite
 * 收藏/取消收藏
 */
historyRouter.post('/:id/favorite', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    const record = await historyRepository.toggleFavorite(id);

    if (!record) {
      return c.json(
        {
          success: false,
          error: '操作失败',
        },
        400,
      );
    }

    return c.json({
      success: true,
      data: record,
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '操作失败',
      },
      400,
    );
  }
});

/**
 * POST /api/v1/history/:id/rating
 * 评分
 */
historyRouter.post('/:id/rating', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();

    const { rating } = z
      .object({
        rating: z.number().int().min(0).max(5),
      })
      .parse(body);

    const record = await historyRepository.update(id, { rating });

    if (!record) {
      return c.json(
        {
          success: false,
          error: '更新失败',
        },
        400,
      );
    }

    return c.json({
      success: true,
      data: record,
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || '评分失败',
      },
      400,
    );
  }
});

/**
 * POST /api/v1/history/:id/tags
 * 更新标签
 */
historyRouter.post('/:id/tags', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();

    const { tags } = z
      .object({
        tags: z.array(z.string()),
      })
      .parse(body);

    const record = await historyRepository.update(id, { tags });

    if (!record) {
      return c.json(
        {
          success: false,
          error: '更新失败',
        },
        400,
      );
    }

    return c.json({
      success: true,
      data: record,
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
 * PUT /api/v1/history/:id
 * 更新历史信息
 */
historyRouter.put('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();

    const parsed = updateHistorySchema.parse(body);
    const record = await historyRepository.update(id, parsed);

    if (!record) {
      return c.json(
        {
          success: false,
          error: '更新失败',
        },
        400,
      );
    }

    return c.json({
      success: true,
      data: record,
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
