import { eq } from 'drizzle-orm';
import { db } from '../db/database';
import { taeModels } from '../db/schema';
import { createHash } from 'crypto';
import { existsSync, statSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * TAE 模型信息接口 (TAESD - Tiny AutoEncoder for Stable Diffusion)
 */
export interface TaeModelInfo {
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
 * TAE 扫描结果接口
 */
export interface TaeScanResult {
  scanned: number;
  newModels: TaeModelInfo[];
  existingModels: TaeModelInfo[];
  removedModels: string[];
}

/**
 * TAE 模型服务类
 * 提供 TAE 模型扫描、元数据读取、验证等功能
 */
export class TaeModelService {
  /**
   * 扫描 TAE 模型目录，识别 .safetensors/.pth 格式文件
   * @param directory 要扫描的目录路径
   * @returns 扫描结果
   */
  async scanTaeModels(directory: string): Promise<TaeScanResult> {
    const result: TaeScanResult = {
      scanned: 0,
      newModels: [],
      existingModels: [],
      removedModels: [],
    };

    if (!existsSync(directory)) {
      throw new Error(`目录不存在：${directory}`);
    }

    // 检查是否是新目录
    const allDbModels = await db.select().from(taeModels).all();
    if (allDbModels.length > 0) {
      const hasModelsInCurrentDir = allDbModels.some((m) => m.path.startsWith(directory));

      if (!hasModelsInCurrentDir) {
        console.log(`📂 检测到新的 TAE 目录，清理旧记录...`);
        const oldCount = allDbModels.length;
        await db.delete(taeModels);
        console.log(`🗑️  已清理 ${oldCount} 条旧记录`);
        allDbModels.length = 0;
      }
    }

    // 递归扫描目录获取所有文件
    const files = this.scanDirectoryRecursive(directory);
    result.scanned = files.length;

    // 过滤出 TAE 格式文件 (.safetensors, .pth)
    const taeFiles = files.filter(
      (file) =>
        file.toLowerCase().endsWith('.safetensors') ||
        file.toLowerCase().endsWith('.pth'),
    );

    // 获取数据库中已存在的模型
    const existingPaths = new Set(allDbModels.map((m) => m.path));

    for (const filePath of taeFiles) {
      try {
        const metadata = await this.readTaeMetadata(filePath);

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
        console.warn(`读取 TAE 模型元数据失败 ${filePath}:`, error);
      }
    }

    // 检测已删除的模型（在数据库中但不在文件系统中）
    const currentPaths = new Set(taeFiles);
    for (const model of allDbModels) {
      if (!currentPaths.has(model.path)) {
        result.removedModels.push(model.path);
      }
    }

    return result;
  }

  /**
   * 递归扫描目录
   * @param dir 目录路径
   * @param files 文件列表
   * @returns 所有文件的完整路径列表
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
   * 读取 TAE 模型元数据
   * @param path 模型文件路径
   * @returns TAE 模型元数据
   */
  async readTaeMetadata(path: string): Promise<{
    name: string;
    path: string;
    format: string;
    fileSize: number;
    hash: string;
  }> {
    if (!existsSync(path)) {
      throw new Error(`TAE 模型文件不存在：${path}`);
    }

    const stats = statSync(path);
    const fileName = path.split('/').pop() || path.split('\\').pop() || '';
    const format = this.detectTaeFormat(fileName);

    return {
      name: fileName.replace(/\.(safetensors|pth)$/i, ''),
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
   * 检测 TAE 文件格式
   */
  private detectTaeFormat(fileName: string): string {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.safetensors')) return 'Safetensors';
    if (lowerName.endsWith('.pth')) return 'PyTorch';
    return 'Unknown';
  }

  /**
   * 保存 TAE 模型到数据库
   * @param model TAE 模型信息
   * @returns 插入的 ID
   */
  async saveTaeModel(model: TaeModelInfo): Promise<number | null> {
    try {
      // 先检查是否已存在
      const existing = await db.select().from(taeModels).where(eq(taeModels.path, model.path)).limit(1);

      if (existing.length > 0 && existing[0]) {
        return existing[0].id;
      }

      // 不存在则插入新记录
      const result = await db
        .insert(taeModels)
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
        .returning({ insertedId: taeModels.id });

      return result[0]?.insertedId ?? null;
    } catch (error) {
      console.error('保存 TAE 模型失败:', error);
      return null;
    }
  }

  /**
   * 获取所有 TAE 模型列表
   * @returns TAE 模型列表
   */
  async getAllTaeModels(): Promise<any[]> {
    try {
      const models = await db.select().from(taeModels).orderBy(taeModels.name);
      return models.map((model) => ({
        ...model,
        metadata: model.metadata ? JSON.parse(model.metadata) : null,
      }));
    } catch (error) {
      console.error('获取 TAE 模型列表失败:', error);
      return [];
    }
  }

  /**
   * 删除 TAE 模型记录
   * @param id 模型 ID
   */
  async deleteTaeModel(id: number): Promise<void> {
    try {
      await db.delete(taeModels).where(eq(taeModels.id, id));
    } catch (error) {
      console.error('删除 TAE 模型失败:', error);
      throw error;
    }
  }
}

export const taeModelService = new TaeModelService();
