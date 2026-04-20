import { eq } from 'drizzle-orm';
import { db } from '../db/database';
import { upscaleModels } from '../db/schema';
import { createHash } from 'crypto';
import { existsSync, statSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * 超分模型信息接口
 */
export interface UpscaleModelInfo {
  id?: number;
  name: string;
  path: string;
  format?: string;
  fileSize: number;
  hash?: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 超分扫描结果接口
 */
export interface UpscaleScanResult {
  scanned: number;
  newModels: UpscaleModelInfo[];
  existingModels: UpscaleModelInfo[];
  removedModels: string[];
}

/**
 * 超分模型服务类
 * 提供超分模型扫描、元数据读取、验证等功能
 */
export class UpscaleModelService {
  /**
   * 扫描超分模型目录，识别 .pth 格式文件
   * @param directory 要扫描的目录路径
   * @returns 扫描结果
   */
  async scanUpscaleModels(directory: string): Promise<UpscaleScanResult> {
    const result: UpscaleScanResult = {
      scanned: 0,
      newModels: [],
      existingModels: [],
      removedModels: [],
    };

    if (!existsSync(directory)) {
      throw new Error(`目录不存在：${directory}`);
    }

    // 检查是否是新目录
    const allDbModels = await db.select().from(upscaleModels).all();
    if (allDbModels.length > 0) {
      const hasModelsInCurrentDir = allDbModels.some((m) => m.path.startsWith(directory));

      if (!hasModelsInCurrentDir) {
        console.log(`📂 检测到新的超分模型目录，清理旧记录...`);
        const oldCount = allDbModels.length;
        await db.delete(upscaleModels);
        console.log(`🗑️  已清理 ${oldCount} 条旧记录`);
        allDbModels.length = 0;
      }
    }

    // 递归扫描目录获取所有文件
    const files = this.scanDirectoryRecursive(directory);
    result.scanned = files.length;

    // 过滤出超分模型格式文件 (.pth)
    const upscaleFiles = files.filter((file) => file.toLowerCase().endsWith('.pth'));

    for (const filePath of upscaleFiles) {
      try {
        const metadata = await this.readUpscaleMetadata(filePath);

        // 检查是否已存在于数据库
        const existingModel = allDbModels.find((m) => m.path === filePath);

        if (existingModel) {
          result.existingModels.push({
            id: existingModel.id,
            name: existingModel.name,
            path: existingModel.path,
            format: existingModel.format || undefined,
            fileSize: existingModel.fileSize || metadata.fileSize,
            hash: existingModel.hash || metadata.hash,
          });
        } else {
          result.newModels.push({
            name: metadata.name,
            path: metadata.path,
            format: metadata.format,
            fileSize: metadata.fileSize,
            hash: metadata.hash,
          });
        }
      } catch (error) {
        console.warn(`⚠️ 读取超分模型元数据失败: ${filePath}`, error);
      }
    }

    // 检测已删除的模型
    const currentPaths = new Set(upscaleFiles);
    for (const dbModel of allDbModels) {
      if (!currentPaths.has(dbModel.path)) {
        result.removedModels.push(dbModel.path);
      }
    }

    return result;
  }

  /**
   * 保存超分模型到数据库
   * @param model 模型信息
   * @returns 插入的 ID
   */
  async saveUpscaleModel(model: UpscaleModelInfo): Promise<number> {
    const now = new Date().toISOString();
    const result = await db
      .insert(upscaleModels)
      .values({
        name: model.name,
        path: model.path,
        format: model.format || 'pth',
        fileSize: model.fileSize,
        hash: model.hash,
        description: model.description,
        metadata: model.metadata ? JSON.stringify(model.metadata) : null,
        isActive: true,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ insertedId: upscaleModels.id });

    return result[0]?.insertedId ?? 0;
  }

  /**
   * 获取所有超分模型
   * @returns 模型数组
   */
  async getAllUpscaleModels(): Promise<typeof upscaleModels.$inferSelect[]> {
    return await db.select().from(upscaleModels).orderBy(upscaleModels.createdAt);
  }

  /**
   * 根据 ID 获取超分模型
   * @param id 模型 ID
   * @returns 模型或 null
   */
  async getUpscaleModelById(id: number): Promise<typeof upscaleModels.$inferSelect | null> {
    const result = await db.select().from(upscaleModels).where(eq(upscaleModels.id, id)).limit(1);
    return result.length > 0 ? (result[0] ?? null) : null;
  }

  /**
   * 删除超分模型记录（仅删除数据库记录，不删除文件）
   * @param id 模型 ID
   * @returns 是否删除成功
   */
  async deleteUpscaleModel(id: number): Promise<boolean> {
    const result = await db
      .delete(upscaleModels)
      .where(eq(upscaleModels.id, id))
      .returning({ deletedId: upscaleModels.id });
    return result.length > 0;
  }

  /**
   * 递归扫描目录获取所有文件
   * @param directory 目录路径
   * @returns 文件路径数组
   */
  private scanDirectoryRecursive(directory: string): string[] {
    const files: string[] = [];

    if (!existsSync(directory)) {
      return files;
    }

    const items = readdirSync(directory);

    for (const item of items) {
      const fullPath = join(directory, item);

      try {
        const stats = statSync(fullPath);

        if (stats.isDirectory()) {
          // 递归扫描子目录
          const subFiles = this.scanDirectoryRecursive(fullPath);
          files.push(...subFiles);
        } else if (stats.isFile()) {
          files.push(fullPath);
        }
      } catch (error) {
        console.warn(`⚠️ 无法访问文件: ${fullPath}`, error);
      }
    }

    return files;
  }

  /**
   * 读取超分模型元数据
   * @param filePath 文件路径
   * @returns 元数据
   */
  private async readUpscaleMetadata(filePath: string): Promise<UpscaleModelInfo> {
    const stats = statSync(filePath);
    const fileName = filePath.split('/').pop() || filePath;
    const name = fileName.replace(/\.pth$/i, '');

    // 计算文件哈希（使用前 8KB）
    const hash = await this.calculateFileHash(filePath);

    return {
      name,
      path: filePath,
      format: 'pth',
      fileSize: stats.size,
      hash,
    };
  }

  /**
   * 计算文件哈希
   * @param filePath 文件路径
   * @returns SHA256 哈希值
   */
  private async calculateFileHash(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        const fs = require('fs');
        const crypto = require('crypto');
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath, { start: 0, end: 8192 });

        stream.on('data', (chunk: Buffer) => hash.update(chunk));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', reject);
      } catch (error) {
        reject(error);
      }
    });
  }
}

// 导出单例
export const upscaleModelService = new UpscaleModelService();
