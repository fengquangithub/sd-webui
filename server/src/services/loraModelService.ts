import { eq } from 'drizzle-orm';
import { db } from '../db/database';
import { loraModels } from '../db/schema';
import { createHash } from 'crypto';
import { existsSync, statSync, readdirSync, readFileSync } from 'fs';
import { join, basename, extname } from 'path';

/**
 * LoRA 模型信息接口
 */
export interface LoraModelInfo {
  id?: number;
  name: string;
  path: string;
  description?: string;
  fileSize: number;
  hash?: string;
  metadata?: Record<string, unknown>;
}

/**
 * LoRA 模型元数据接口
 */
export interface LoraMetadata {
  name: string;
  path: string;
  format: 'safetensors' | 'ckpt' | 'pt';
  fileSize: number;
  baseModel?: string;
  triggerWords?: string[];
  tags?: string[];
  hash: string;
}

/**
 * LoRA 扫描结果接口
 */
export interface LoraScanResult {
  scanned: number;
  newModels: LoraModelInfo[];
  existingModels: LoraModelInfo[];
  removedModels: string[];
}

/**
 * LoRA 模型服务类
 * 提供 LoRA 模型扫描、元数据读取、验证等功能
 */
export class LoraModelService {
  /**
   * 扫描 LoRA 模型目录，识别 .safetensors 和 .ckpt 格式文件
   * @param directory 要扫描的目录路径
   * @returns 扫描结果
   */
  async scanLoraModels(directory: string): Promise<LoraScanResult> {
    const result: LoraScanResult = {
      scanned: 0,
      newModels: [],
      existingModels: [],
      removedModels: [],
    };

    if (!existsSync(directory)) {
      throw new Error(`目录不存在：${directory}`);
    }

    // 规范化路径（去除尾部斜杠）
    const normalizedDir = directory.replace(/\/+$/, '');

    // ✅ 检查是否是新的目录（与数据库中的所有路径对比）
    const allDbModels = await db.select().from(loraModels).all();
    if (allDbModels.length > 0) {
      // 检查数据库中是否有文件在当前目录下（规范化路径比较）
      const hasModelsInCurrentDir = allDbModels.some(
        (m) => m.path.startsWith(normalizedDir + '/') || m.path === normalizedDir,
      );

      // 如果当前数据库中没有模型在指定目录下，说明是新目录，清空所有旧记录
      if (!hasModelsInCurrentDir) {
        console.log(`📂 检测到新的 LoRA 目录，清理旧记录...`);
        const oldCount = allDbModels.length;

        // 删除所有记录（因为它们都不在新目录下）
        await db.delete(loraModels);

        console.log(`🗑️  已清理 ${oldCount} 条旧记录`);

        // 重置结果，因为要重新扫描
        allDbModels.length = 0;
      }
    }

    // 递归扫描目录获取所有文件
    const files = this.scanDirectoryRecursive(directory);
    result.scanned = files.length;

    // 过滤出 LoRA 格式文件 (.safetensors, .ckpt, .pt)
    const loraFiles = files.filter(
      (file) =>
        file.toLowerCase().endsWith('.safetensors') ||
        file.toLowerCase().endsWith('.ckpt') ||
        file.toLowerCase().endsWith('.pt'),
    );

    // ✅ 使用可能已更新的 allDbModels（如果目录切换已被清空）
    const existingDbModels = allDbModels;

    for (const filePath of loraFiles) {
      try {
        const metadata = await this.readLoraMetadata(filePath);

        // 检查是否已存在于数据库
        const existingModel = existingDbModels.find((m) => m.path === filePath);

        if (existingModel) {
          result.existingModels.push({
            id: existingModel.id,
            name: existingModel.name,
            path: existingModel.path,
            fileSize: existingModel.fileSize || metadata.fileSize,
            hash: existingModel.hash || metadata.hash,
            // ✅ 返回完整的 metadata（包括 triggerWords）
            metadata: existingModel.metadata 
              ? (typeof existingModel.metadata === 'string' 
                  ? JSON.parse(existingModel.metadata) 
                  : existingModel.metadata)
              : undefined,
          });
        } else {
          result.newModels.push({
            name: metadata.name,
            path: metadata.path,
            fileSize: metadata.fileSize,
            hash: metadata.hash,
            // ✅ 包含完整的 metadata
            metadata: {
              baseModel: metadata.baseModel,
              triggerWords: metadata.triggerWords,
              tags: metadata.tags,
            },
          });
        }
      } catch (error) {
        console.warn(`读取 LoRA 元数据失败 ${filePath}:`, error);
      }
    }

    // 检测已删除的模型并从数据库移除
    const removedPaths: string[] = [];
    for (const dbModel of existingDbModels) {
      if (!loraFiles.includes(dbModel.path) && !existsSync(dbModel.path)) {
        removedPaths.push(dbModel.path);
        
        // ✅ 从数据库删除不存在的记录
        await db.delete(loraModels).where(eq(loraModels.path, dbModel.path));
        console.log(`🗑️  已删除 LoRA 模型记录：${dbModel.name} (${dbModel.path})`);
      }
    }
    
    result.removedModels = removedPaths;

    return result;
  }

  /**
   * 递归扫描目录
   */
  private scanDirectoryRecursive(dir: string, files: string[] = []): string[] {
    try {
      const entries = readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(dir, entry.name);

        if (entry.isDirectory()) {
          this.scanDirectoryRecursive(fullPath, files);
        } else if (entry.isFile()) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.warn(`扫描目录失败 ${dir}:`, error);
    }

    return files;
  }

  /**
   * 读取 LoRA 模型元数据
   * 支持 Safetensors 和 Checkpoint 格式
   * @param path LoRA 文件路径
   * @returns LoRA 元数据
   */
  async readLoraMetadata(path: string): Promise<LoraMetadata> {
    if (!existsSync(path)) {
      throw new Error(`LoRA 文件不存在：${path}`);
    }

    const stats = statSync(path);
    const fileName = basename(path);
    const format = this.detectLoraFormat(fileName);

    let metadata: Partial<LoraMetadata> = {};

    // Safetensors 格式可以读取 header 中的元数据
    if (format === 'safetensors') {
      metadata = await this.readSafetensorsMetadata(path);
    }

    return {
      name: fileName.replace(/\.(safetensors|ckpt|pt)$/i, ''),
      path,
      format,
      fileSize: stats.size,
      hash: await this.calculateFileHash(path),
      ...metadata,
    };
  }

  /**
   * 读取 Safetensors 文件的元数据
   */
  private async readSafetensorsMetadata(path: string): Promise<Partial<LoraMetadata>> {
    try {
      const buffer = readFileSync(path);

      // Safetensors 格式：前 8 字节是 header 长度（uint64 LE）
      const headerLength = Number(buffer.readBigUInt64LE(0));

      // 防止读取过大的 header
      if (headerLength > 10 * 1024 * 1024) {
        // 10MB limit
        console.warn(`Safetensors header too large: ${headerLength} bytes`);
        return {};
      }

      const headerJson = buffer.toString('utf8', 8, 8 + headerLength);
      const header = JSON.parse(headerJson);

      // 提取 __metadata__ 字段
      const sdMetadata = header.__metadata__ || {};

      return {
        baseModel: sdMetadata.ss_base_model_version || 'unknown',
        triggerWords: sdMetadata.ss_tag_frequency ? JSON.parse(sdMetadata.ss_tag_frequency) : [],
        tags: sdMetadata.ss_datasets ? JSON.parse(sdMetadata.ss_datasets) : [],
      };
    } catch (error) {
      console.warn(`读取 Safetensors 元数据失败:`, error);
      return {};
    }
  }

  /**
   * 验证 LoRA 文件完整性
   * @param path LoRA 文件路径
   * @returns 是否有效
   */
  async validateLoraModel(path: string): Promise<boolean> {
    try {
      if (!existsSync(path)) {
        return false;
      }

      const stats = statSync(path);

      // 检查文件大小（LoRA 文件通常 > 10MB）
      if (stats.size < 10 * 1024 * 1024) {
        // 小于 10MB 可能不是有效 LoRA
        console.warn(`LoRA 文件过小：${path} (${stats.size} bytes)`);
        return false;
      }

      // 检查文件大小上限（通常 < 1GB）
      if (stats.size > 10 * 1024 * 1024 * 1024) {
        console.warn(`LoRA 文件过大：${path} (${stats.size} bytes)`);
        return false;
      }

      // 对于 Safetensors 格式，验证 header
      if (path.toLowerCase().endsWith('.safetensors')) {
        const buffer = readFileSync(path);
        const headerLength = Number(buffer.readBigUInt64LE(0));

        // 验证 header 长度合理性
        if (headerLength < 8 || headerLength > 10 * 1024 * 1024) {
          console.warn(`Safetensors header 长度异常：${headerLength}`);
          return false;
        }

        // 尝试解析 header JSON
        try {
          const headerJson = buffer.toString('utf8', 8, 8 + headerLength);
          JSON.parse(headerJson);
        } catch (error) {
          console.warn('Safetensors header JSON 解析失败');
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error(`验证 LoRA 失败 ${path}:`, error);
      return false;
    }
  }

  /**
   * 计算文件哈希值（SHA-256）
   * 使用流式处理避免大文件内存占用
   * @param path 文件路径
   * @returns SHA-256 哈希值（十六进制）
   */
  async calculateFileHash(path: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = createHash('sha256');
      const stream = require('fs').createReadStream(path);

      stream.on('data', (chunk: Buffer) => {
        hash.update(chunk);
      });

      stream.on('end', () => {
        resolve(hash.digest('hex'));
      });

      stream.on('error', (err: Error) => {
        reject(err);
      });
    });
  }

  /**
   * 检测 LoRA 格式
   */
  private detectLoraFormat(fileName: string): 'safetensors' | 'ckpt' | 'pt' {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.safetensors')) {
      return 'safetensors';
    }
    if (lowerName.endsWith('.ckpt')) {
      return 'ckpt';
    }
    if (lowerName.endsWith('.pt')) {
      return 'pt';
    }
    return 'safetensors'; // 默认
  }

  /**
   * 保存 LoRA 模型到数据库
   * @param model LoRA 模型信息
   * @returns 插入的 ID
   */
  async saveLoraModel(model: LoraModelInfo): Promise<number | null> {
    try {
      // 先检查是否已存在
      const existing = await db
        .select()
        .from(loraModels)
        .where(eq(loraModels.path, model.path))
        .limit(1);

      if (existing.length > 0 && existing[0]) {
        // 已存在则返回现有 ID
        return existing[0].id;
      }

      // 不存在则插入新记录
      const result = await db
        .insert(loraModels)
        .values({
          name: model.name,
          path: model.path,
          description: model.description,
          fileSize: model.fileSize,
          hash: model.hash,
          metadata: model.metadata ? JSON.stringify(model.metadata) : null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .returning({ insertedId: loraModels.id });

      return result[0]?.insertedId ?? null;
    } catch (error: any) {
      console.error('保存 LoRA 模型失败:', error.message);
      return null;
    }
  }

  /**
   * 从数据库删除 LoRA 模型
   * @param id 模型 ID
   * @returns 是否删除成功
   */
  async deleteLoraModel(id: number): Promise<boolean> {
    const result = await db
      .delete(loraModels)
      .where(eq(loraModels.id, id))
      .returning({ deletedId: loraModels.id });
    return result.length > 0;
  }

  /**
   * 获取所有 LoRA 模型列表
   * @returns LoRA 模型数组（包含解析后的 metadata）
   */
  async getAllLoraModels() {
    const rows = await db.select().from(loraModels).orderBy(loraModels.name);
    
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      path: row.path,
      description: row.description || undefined,
      coverImage: row.coverImage || undefined,
      // ✅ 关键：解析 metadata JSON 字符串
      metadata: row.metadata 
        ? (typeof row.metadata === 'string' 
            ? JSON.parse(row.metadata) 
            : row.metadata)
        : undefined,
      fileSize: row.fileSize || undefined,
      hash: row.hash || undefined,
      isActive: Boolean(row.isActive),
      usageCount: row.usageCount || 0,
      lastUsedAt: row.lastUsedAt || undefined,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  }

  /**
   * 更新 LoRA 模型使用统计
   * @param modelId 模型 ID
   */
  async incrementUsage(modelId: number): Promise<void> {
    const model = await db.select().from(loraModels).where(eq(loraModels.id, modelId)).limit(1);
    if (model.length === 0) return;

    const currentCount = model[0].usageCount || 0;

    await db
      .update(loraModels)
      .set({
        usageCount: currentCount + 1,
        lastUsedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(loraModels.id, modelId));
  }

  /**
   * 更新 LoRA 模型的 metadata（修正触发词等）
   * @param modelId 模型 ID
   * @param metadata 新的 metadata 数据
   * @returns 是否更新成功
   */
  async updateLoraMetadata(
    modelId: number,
    metadata: Partial<{ triggerWords: string[]; baseModel: string; tags: string[] }>,
  ): Promise<boolean> {
    try {
      // 先获取现有记录
      const existing = await db
        .select()
        .from(loraModels)
        .where(eq(loraModels.id, modelId))
        .limit(1);

      if (existing.length === 0) {
        return false;
      }

      // 解析现有的 metadata
      let currentMetadata: any = {};
      const existingModel = existing[0];
      if (existingModel?.metadata) {
        currentMetadata = typeof existingModel.metadata === 'string'
          ? JSON.parse(existingModel.metadata)
          : existingModel.metadata;
      }

      // 合并新的 metadata
      const updatedMetadata = {
        ...currentMetadata,
        ...metadata,
      };

      // 更新数据库
      await db
        .update(loraModels)
        .set({
          metadata: JSON.stringify(updatedMetadata),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(loraModels.id, modelId));

      console.log(`✅ 已更新 LoRA 元数据：ID=${modelId}`, updatedMetadata);
      return true;
    } catch (error: any) {
      console.error('更新 LoRA 元数据失败:', error.message);
      return false;
    }
  }

  /**
   * 根据 ID 获取 LoRA 模型
   * @param id 模型 ID
   * @returns LoRA 模型或 null
   */
  async getLoraModelById(id: number): Promise<typeof loraModels.$inferSelect | null> {
    const result = await db.select().from(loraModels).where(eq(loraModels.id, id)).limit(1);
    return result.length > 0 ? result[0] : null;
  }

  /**
   * 根据路径获取 LoRA 模型
   * @param path 文件路径
   * @returns LoRA 模型或 null
   */
  async getLoraModelByPath(path: string): Promise<typeof loraModels.$inferSelect | null> {
    const result = await db.select().from(loraModels).where(eq(loraModels.path, path)).limit(1);
    return result.length > 0 ? result[0] : null;
  }

  /**
   * 根据 hash 获取 LoRA 模型
   * @param hash 文件哈希值
   * @returns LoRA 模型或 null
   */
  async getLoraModelByHash(hash: string): Promise<typeof loraModels.$inferSelect | null> {
    const result = await db.select().from(loraModels).where(eq(loraModels.hash, hash)).limit(1);
    return result.length > 0 ? result[0] : null;
  }

  /**
   * 搜索 LoRA 模型
   * @param keyword 搜索关键词
   * @returns LoRA 模型数组
   */
  async searchLoraModels(keyword: string): Promise<typeof loraModels.$inferSelect[]> {
    const searchTerm = `%${keyword}%`;
    return await db
      .select()
      .from(loraModels)
      .where(eq(loraModels.name, searchTerm))
      .orderBy(loraModels.name);
  }
}

// 导出单例
export const loraModelService = new LoraModelService();
