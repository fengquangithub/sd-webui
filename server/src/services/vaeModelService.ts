import { eq } from 'drizzle-orm';
import { db } from '../db/database';
import { vaeModels } from '../db/schema';
import { createHash } from 'crypto';
import { existsSync, statSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * VAE 模型信息接口
 */
export interface VaeModelInfo {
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
 * VAE 扫描结果接口
 */
export interface VaeScanResult {
  scanned: number;
  newModels: VaeModelInfo[];
  existingModels: VaeModelInfo[];
  removedModels: string[];
}

/**
 * VAE 模型服务类
 * 提供 VAE 模型扫描、元数据读取、验证等功能
 */
export class VaeModelService {
  /**
   * 扫描 VAE 模型目录，识别 .sft/.safetensors/.pth 格式文件
   * @param directory 要扫描的目录路径
   * @returns 扫描结果
   */
  async scanVaeModels(directory: string): Promise<VaeScanResult> {
    const result: VaeScanResult = {
      scanned: 0,
      newModels: [],
      existingModels: [],
      removedModels: [],
    };

    if (!existsSync(directory)) {
      throw new Error(`目录不存在：${directory}`);
    }

    // 检查是否是新目录
    const allDbModels = await db.select().from(vaeModels).all();
    if (allDbModels.length > 0) {
      const hasModelsInCurrentDir = allDbModels.some((m) => m.path.startsWith(directory));

      if (!hasModelsInCurrentDir) {
        console.log(`📂 检测到新的 VAE 目录，清理旧记录...`);
        const oldCount = allDbModels.length;
        await db.delete(vaeModels);
        console.log(`🗑️  已清理 ${oldCount} 条旧记录`);
        allDbModels.length = 0;
      }
    }

    // 递归扫描目录获取所有文件
    const files = this.scanDirectoryRecursive(directory);
    result.scanned = files.length;

    // 过滤出 VAE 格式文件 (.sft, .safetensors, .pth)
    const vaeFiles = files.filter(
      (file) =>
        file.toLowerCase().endsWith('.sft') ||
        file.toLowerCase().endsWith('.safetensors') ||
        file.toLowerCase().endsWith('.pth'),
    );

    // 获取数据库中已存在的模型
    const existingPaths = new Set(allDbModels.map((m) => m.path));

    for (const filePath of vaeFiles) {
      try {
        const metadata = await this.readVaeMetadata(filePath);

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
        console.warn(`读取 VAE 模型元数据失败 ${filePath}:`, error);
      }
    }

    // 检测已删除的模型
    for (const dbModel of allDbModels) {
      if (!vaeFiles.includes(dbModel.path) && !existsSync(dbModel.path)) {
        result.removedModels.push(dbModel.path);
      }
    }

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
   * 读取 VAE 模型元数据
   * @param path 模型文件路径
   * @returns VAE 模型元数据
   */
  async readVaeMetadata(path: string): Promise<{
    name: string;
    path: string;
    format: string;
    fileSize: number;
    hash: string;
  }> {
    if (!existsSync(path)) {
      throw new Error(`VAE 模型文件不存在：${path}`);
    }

    const stats = statSync(path);
    const fileName = path.split('/').pop() || path.split('\\').pop() || '';
    const format = this.detectVaeFormat(fileName);

    return {
      name: fileName.replace(/\.(sft|safetensors|pth)$/i, ''),
      path,
      format,
      fileSize: stats.size,
      hash: await this.calculateFileHash(path),
    };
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
   * 检测 VAE 文件格式
   */
  private detectVaeFormat(fileName: string): string {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.sft')) return 'SFT';
    if (lowerName.endsWith('.safetensors')) return 'Safetensors';
    if (lowerName.endsWith('.pth')) return 'PyTorch';
    return 'Unknown';
  }

  /**
   * 保存 VAE 模型到数据库
   * @param model VAE 模型信息
   * @returns 插入的 ID
   */
  async saveVaeModel(model: VaeModelInfo): Promise<number | null> {
    try {
      // 先检查是否已存在
      const existing = await db.select().from(vaeModels).where(eq(vaeModels.path, model.path)).limit(1);

      if (existing.length > 0 && existing[0]) {
        return existing[0].id;
      }

      // 不存在则插入新记录
      const result = await db
        .insert(vaeModels)
        .values({
          name: model.name,
          path: model.path,
          format: model.format,
          fileSize: model.fileSize,
          hash: model.hash,
          description: model.description,
          metadata: model.metadata ? JSON.stringify(model.metadata) : null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .returning({ insertedId: vaeModels.id });

      return result[0]?.insertedId ?? null;
    } catch (error: any) {
      console.error('保存 VAE 模型失败:', error.message);
      return null;
    }
  }

  /**
   * 从数据库删除 VAE 模型
   * @param id 模型 ID
   * @returns 是否删除成功
   */
  async deleteVaeModel(id: number): Promise<boolean> {
    const result = await db
      .delete(vaeModels)
      .where(eq(vaeModels.id, id))
      .returning({ deletedId: vaeModels.id });
    return result.length > 0;
  }

  /**
   * 获取所有 VAE 模型列表
   * @returns VAE 模型数组（包含解析后的 metadata）
   */
  async getAllVaeModels() {
    const rows = await db.select().from(vaeModels).orderBy(vaeModels.name);

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      path: row.path,
      format: row.format || undefined,
      description: row.description || undefined,
      metadata: row.metadata
        ? typeof row.metadata === 'string'
          ? JSON.parse(row.metadata)
          : row.metadata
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
   * 更新 VAE 模型使用统计
   * @param modelId 模型 ID
   */
  async incrementUsage(modelId: number): Promise<void> {
    const model = await db.select().from(vaeModels).where(eq(vaeModels.id, modelId)).limit(1);
    if (model.length === 0 || !model[0]) return;

    const currentCount = model[0].usageCount || 0;

    await db
      .update(vaeModels)
      .set({
        usageCount: currentCount + 1,
        lastUsedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(vaeModels.id, modelId));
  }
}

// 导出单例
export const vaeModelService = new VaeModelService();
