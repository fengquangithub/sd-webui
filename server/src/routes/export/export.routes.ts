import { Hono } from 'hono';
import { getReqHeader } from 'hono/utils/headers';

/**
 * 批量操作与导出路由
 */

export const exportRouter = new Hono();

/**
 * POST /api/v1/export/batch - 批量导出为 ZIP
 */
exportRouter.post('/batch', async (c) => {
  try {
    const body = await c.req.json();
    const { historyIds, format = 'png', quality = 1, includeMetadata = true } = body;

    if (!historyIds || !Array.isArray(historyIds) || historyIds.length === 0) {
      return c.json(
        {
          success: false,
          error: '请选择要导出的图片',
        },
        400,
      );
    }

    // TODO: 从数据库查询历史记录
    // const historyRecords = await db.query.history.findMany({
    //   where: inArray(history.id, historyIds),
    // });

    // 临时实现：返回文件列表
    const files = historyIds.map((id: string) => ({
      id,
      filename: `image-${id}.${format}`,
      path: `/api/v1/files/download/${id}`,
    }));

    return c.json({
      success: true,
      data: {
        files,
        format,
        quality,
        includeMetadata,
        totalFiles: files.length,
      },
    });
  } catch (error) {
    console.error('Batch export failed:', error);
    return c.json(
      {
        success: false,
        error: '批量导出失败',
      },
      500,
    );
  }
});

/**
 * POST /api/v1/export/convert - 格式转换
 */
exportRouter.post('/convert', async (c) => {
  try {
    const body = await c.req.json();
    const { historyId, format = 'jpeg', quality = 0.9 } = body;

    if (!historyId) {
      return c.json(
        {
          success: false,
          error: '请指定要转换的图片 ID',
        },
        400,
      );
    }

    // TODO: 实际转换逻辑
    // 1. 读取原图
    // 2. 使用 sharp 转换格式
    // 3. 保存新文件

    return c.json({
      success: true,
      data: {
        originalId: historyId,
        convertedFormat: format,
        downloadUrl: `/api/v1/files/download/${historyId}-converted.${format}`,
      },
    });
  } catch (error) {
    console.error('Convert failed:', error);
    return c.json(
      {
        success: false,
        error: '格式转换失败',
      },
      500,
    );
  }
});

/**
 * DELETE /api/v1/export/batch-delete - 批量删除
 */
exportRouter.delete('/batch-delete', async (c) => {
  try {
    const body = await c.req.json();
    const { historyIds, deleteFiles = true } = body;

    if (!historyIds || !Array.isArray(historyIds) || historyIds.length === 0) {
      return c.json(
        {
          success: false,
          error: '请选择要删除的记录',
        },
        400,
      );
    }

    // TODO: 批量删除数据库记录
    // if (deleteFiles) {
    //   // 同时删除文件
    //   for (const id of historyIds) {
    //     await unlinkFile(id);
    //   }
    // }

    // await db.delete(history).where(inArray(history.id, historyIds));

    return c.json({
      success: true,
      data: {
        deletedCount: historyIds.length,
      },
    });
  } catch (error) {
    console.error('Batch delete failed:', error);
    return c.json(
      {
        success: false,
        error: '批量删除失败',
      },
      500,
    );
  }
});
