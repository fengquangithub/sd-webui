import { eq, and, sql, desc, asc, like, or, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../db/database';
import { generationHistory } from '../db/schema';
import path from 'path';
import fs from 'fs/promises';

/**
 * 历史记录筛选条件
 */
export interface HistoryFilters {
  page?: number;
  pageSize?: number;
  mode?: 'txt2img' | 'img2img' | 'inpaint' | 'upscale';
  modelId?: number;
  favorite?: boolean;
  search?: string;
  startDate?: string;
  endDate?: string;
  status?: 'pending' | 'running' | 'completed' | 'failed';
  sortBy?: 'createdAt' | 'generationTime' | 'rating' | 'id';
  sortOrder?: 'asc' | 'desc';
}

/**
 * 创建历史记录 DTO
 */
export interface CreateHistoryDto {
  taskId: string;
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale';
  prompt: string;
  negativePrompt?: string;
  sampler: string;
  steps: number;
  cfgScale: number;
  seed: number;
  width: number;
  height: number;
  imageUrl: string;
  thumbnailUrl?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  generationTime?: number;
  outputPath?: string;
  outputImages?: string[];
  errorMessage?: string;
  metadata?: Record<string, unknown>;
  
  // 批处理相关
  batchIndex?: number; // 批次索引（从 0 开始）
  batchTotal?: number; // 总批次数量
}

/**
 * 更新历史记录 DTO
 */
export interface UpdateHistoryDto {
  prompt?: string;
  negativePrompt?: string;
  tags?: string[];
  rating?: number;
  isFavorite?: boolean;
  metadata?: Record<string, unknown>;
}

/**
 * 分页结果接口
 */
export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/**
 * 历史数据访问层
 * 提供 CRUD 操作、搜索、筛选等功能
 */
export class HistoryRepository {
  /**
   * 获取历史记录列表（支持分页和筛选）
   */
  async findAll(
    filters: HistoryFilters = {},
  ): Promise<PaginatedResult<typeof generationHistory.$inferSelect>> {
    const {
      page = 1,
      pageSize = 20,
      mode,
      favorite,
      search,
      startDate,
      endDate,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = filters;

    // 构建筛选条件
    const conditions = [];

    if (mode) {
      conditions.push(eq(generationHistory.mode, mode));
    }

    if (favorite !== undefined) {
      conditions.push(eq(generationHistory.isFavorite, favorite));
    }

    if (status) {
      conditions.push(eq(generationHistory.status, status));
    }

    if (search) {
      conditions.push(like(generationHistory.prompt, `%${search}%`));
    }

    if (startDate) {
      conditions.push(gte(generationHistory.createdAt, startDate));
    }

    if (endDate) {
      conditions.push(lte(generationHistory.createdAt, endDate));
    }

    // 查询总数
    const totalResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(generationHistory)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const total = Number(totalResult[0]?.count || 0);

    // 排序
    const orderBy =
      sortBy === 'generationTime'
        ? generationHistory.generationTime
        : sortBy === 'rating'
          ? generationHistory.rating
          : generationHistory.createdAt;

    const orderFunc = sortOrder === 'asc' ? asc : desc;

    // 查询数据
    const records = await db
      .select()
      .from(generationHistory)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderFunc(orderBy))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    // 将文件路径转换为 API URL
    const recordsWithUrls = records.map((record) => ({
      ...record,
      imageUrl: record.imageUrl ? `/api/v1/files/output/${path.basename(record.imageUrl)}` : '',
    }));

    return {
      data: recordsWithUrls,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  /**
   * 根据 ID 获取历史记录
   */
  async findById(id: number): Promise<typeof generationHistory.$inferSelect | null> {
    const result = await db
      .select()
      .from(generationHistory)
      .where(eq(generationHistory.id, id))
      .limit(1);

    return result.length > 0 ? result[0] : null;
  }

  /**
   * 根据 Task ID 获取历史记录
   */
  async findByTaskId(taskId: string): Promise<typeof generationHistory.$inferSelect | null> {
    const result = await db
      .select()
      .from(generationHistory)
      .where(eq(generationHistory.taskId, taskId))
      .limit(1);

    return result.length > 0 ? result[0] : null;
  }

  /**
   * 创建历史记录
   */
  async create(dto: CreateHistoryDto): Promise<typeof generationHistory.$inferSelect> {
    const result = await db
      .insert(generationHistory)
      .values({
        taskId: dto.taskId,
        mode: dto.mode,
        prompt: dto.prompt,
        negativePrompt: dto.negativePrompt,
        sampler: dto.sampler,
        steps: dto.steps,
        cfgScale: dto.cfgScale,
        seed: dto.seed,
        width: dto.width,
        height: dto.height,
        imageUrl: dto.imageUrl,
        thumbnailUrl: dto.thumbnailUrl,
        status: dto.status,
        generationTime: dto.generationTime,
        outputPath: dto.outputPath,
        outputImages: dto.outputImages ? JSON.stringify(dto.outputImages) : null,
        errorMessage: dto.errorMessage,
        metadata: dto.metadata ? JSON.stringify(dto.metadata) : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isFavorite: false,
        rating: 0,
        tags: null,
        // 批处理相关
        batchIndex: dto.batchIndex,
        batchTotal: dto.batchTotal,
      })
      .returning();

    return result[0];
  }

  /**
   * 更新历史记录
   */
  async update(
    id: number,
    dto: UpdateHistoryDto,
  ): Promise<typeof generationHistory.$inferSelect | null> {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (dto.prompt !== undefined) {
      updateData.prompt = dto.prompt;
    }
    if (dto.negativePrompt !== undefined) {
      updateData.negativePrompt = dto.negativePrompt;
    }
    if (dto.tags !== undefined) {
      updateData.tags = JSON.stringify(dto.tags);
    }
    if (dto.rating !== undefined) {
      updateData.rating = dto.rating;
    }
    if (dto.isFavorite !== undefined) {
      updateData.isFavorite = dto.isFavorite;
    }
    if (dto.metadata !== undefined) {
      updateData.metadata = JSON.stringify(dto.metadata);
    }

    const result = await db
      .update(generationHistory)
      .set(updateData)
      .where(eq(generationHistory.id, id))
      .returning();

    return result.length > 0 ? result[0] : null;
  }

  /**
   * 删除单条历史记录（包括图片文件）
   */
  async delete(id: number): Promise<boolean> {
    // 先获取记录以删除图片文件
    const record = await this.findById(id);
    
    if (record) {
      // 删除图片文件
      await this.deleteImageFiles(record);
    }

    const result = await db
      .delete(generationHistory)
      .where(eq(generationHistory.id, id))
      .returning({ deletedId: generationHistory.id });

    return result.length > 0;
  }

  /**
   * 批量删除历史记录（包括图片文件）
   */
  async batchDelete(ids: number[]): Promise<number> {
    // 先获取所有记录以删除图片文件
    const records = await db
      .select()
      .from(generationHistory)
      .where(inArray(generationHistory.id, ids));
    
    // 删除所有相关的图片文件
    for (const record of records) {
      await this.deleteImageFiles(record);
    }

    const result = await db
      .delete(generationHistory)
      .where(inArray(generationHistory.id, ids))
      .returning({ deletedId: generationHistory.id });

    return result.length;
  }

  /**
   * 删除图片文件（支持 batchIndex）
   */
  private async deleteImageFiles(record: typeof generationHistory.$inferSelect): Promise<void> {
    try {
      const outputDir = path.join(process.cwd(), 'outputs');
      
      // 如果有 outputImages 字段，删除所有批次图片
      if (record.outputImages) {
        const images: string[] = JSON.parse(record.outputImages);
        for (const imagePath of images) {
          const fileName = path.basename(imagePath);
          const fullPath = path.join(outputDir, fileName);
          
          try {
            await fs.unlink(fullPath);
            console.log(`[HistoryRepository] ✅ 已删除图片文件：${fullPath}`);
          } catch (error) {
            console.warn(`[HistoryRepository] ⚠️ 删除图片失败：${fullPath}`, error);
          }
        }
      } else if (record.imageUrl) {
        // 兼容旧格式：从 imageUrl 提取文件名
        const fileName = path.basename(record.imageUrl);
        const fullPath = path.join(outputDir, fileName);
        
        try {
          await fs.unlink(fullPath);
          console.log(`[HistoryRepository] ✅ 已删除图片文件：${fullPath}`);
        } catch (error) {
          console.warn(`[HistoryRepository] ⚠️ 删除图片失败：${fullPath}`, error);
        }
      }
      
      // 如果有 batchIndex，尝试删除可能的其他批次文件
      if (record.batchIndex !== undefined && record.taskId) {
        // 尝试删除同一 taskId 下的所有批次图片
        const allRecordsWithSameTaskId = await db
          .select()
          .from(generationHistory)
          .where(eq(generationHistory.taskId, record.taskId));
        
        for (const relatedRecord of allRecordsWithSameTaskId) {
          if (relatedRecord.outputImages) {
            const images: string[] = JSON.parse(relatedRecord.outputImages);
            for (const imagePath of images) {
              const fileName = path.basename(imagePath);
              const fullPath = path.join(outputDir, fileName);
              
              try {
                await fs.unlink(fullPath);
                console.log(`[HistoryRepository] ✅ 已删除关联图片：${fullPath}`);
              } catch (error) {
                // 忽略不存在的文件
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('[HistoryRepository] ❌ 删除图片文件失败:', error);
    }
  }

  /**
   * 切换收藏状态
   */
  async toggleFavorite(id: number): Promise<typeof generationHistory.$inferSelect | null> {
    const record = await this.findById(id);
    if (!record) return null;

    const result = await db
      .update(generationHistory)
      .set({
        isFavorite: !record.isFavorite,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(generationHistory.id, id))
      .returning();

    return result[0] || null;
  }

  /**
   * 按提示词搜索
   */
  async searchByPrompt(keyword: string): Promise<(typeof generationHistory.$inferSelect)[]> {
    return await db
      .select()
      .from(generationHistory)
      .where(like(generationHistory.prompt, `%${keyword}%`))
      .orderBy(desc(generationHistory.createdAt))
      .limit(50);
  }

  /**
   * 按日期范围查询
   */
  async findByDateRange(
    startDate: string,
    endDate: string,
  ): Promise<(typeof generationHistory.$inferSelect)[]> {
    return await db
      .select()
      .from(generationHistory)
      .where(
        and(gte(generationHistory.createdAt, startDate), lte(generationHistory.createdAt, endDate)),
      )
      .orderBy(desc(generationHistory.createdAt));
  }

  /**
   * 获取总记录数
   */
  async getTotalCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(generationHistory);

    return Number(result[0]?.count || 0);
  }

  /**
   * 获取收藏数量
   */
  async getFavoriteCount(): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(generationHistory)
      .where(eq(generationHistory.isFavorite, true));

    return Number(result[0]?.count || 0);
  }

  /**
   * 按模式统计数量
   */
  async countByMode(mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale'): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(generationHistory)
      .where(eq(generationHistory.mode, mode));

    return Number(result[0]?.count || 0);
  }

  /**
   * 获取最近生成的记录
   */
  async findRecent(limit: number = 10): Promise<(typeof generationHistory.$inferSelect)[]> {
    return await db
      .select()
      .from(generationHistory)
      .orderBy(desc(generationHistory.createdAt))
      .limit(limit);
  }

  /**
   * 清理过期记录（可选功能）
   */
  async cleanupOlderThan(days: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const result = await db
      .delete(generationHistory)
      .where(lte(generationHistory.createdAt, cutoffDate.toISOString()))
      .returning({ deletedId: generationHistory.id });

    return result.length;
  }
}

// 导出单例
export const historyRepository = new HistoryRepository();
