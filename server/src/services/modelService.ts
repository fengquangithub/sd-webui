import { eq } from 'drizzle-orm';
import { db } from '../db/database';
import { models } from '../db/schema';
import { createHash } from 'crypto';
import { existsSync, statSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * 模型信息接口
 */
export interface ModelInfo {
  id?: number;
  name: string;
  path: string;
  type: 'stable-diffusion' | 'upscale' | 'inpaint';
  architectureType?: 'separated' | 'integrated';
  vaePath?: string;
  llmPath?: string;
  fileSize: number;
  hash?: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 模型元数据接口
 */
export interface ModelMetadata {
  name: string;
  path: string;
  type: 'stable-diffusion' | 'upscale' | 'inpaint';
  fileSize: number;
  hash: string;
  format: string;
  createdAt: string;
  modifiedAt: string;
}

/**
 * 扫描结果接口
 */
export interface ScanResult {
  scanned: number;
  newModels: ModelInfo[];
  existingModels: ModelInfo[];
  removedModels: string[];
}

/**
 * 模型服务类
 * 提供模型扫描、元数据读取、验证等功能
 */
export class ModelService {
  /**
   * 扫描模型目录，识别多种格式文件
   * @param directory 要扫描的目录路径
   * @returns 扫描结果
   */
  async scanModels(directory: string): Promise<ScanResult> {
    const result: ScanResult = {
      scanned: 0,
      newModels: [],
      existingModels: [],
      removedModels: [],
    };

    if (!existsSync(directory)) {
      throw new Error(`目录不存在：${directory}`);
    }

    // 递归扫描目录获取所有文件
    const files = this.scanDirectoryRecursive(directory);
    result.scanned = files.length;

    // 过滤出支持的模型格式文件 (.gguf, .sft, .safetensors, .pth, .ckpt, .pt)
    const modelFiles = files.filter(
      (file) =>
        file.toLowerCase().endsWith('.gguf') ||
        file.toLowerCase().endsWith('.sft') ||
        file.toLowerCase().endsWith('.safetensors') ||
        file.toLowerCase().endsWith('.pth') ||
        file.toLowerCase().endsWith('.ckpt') ||
        file.toLowerCase().endsWith('.pt'),
    );

    // 获取数据库中已存在的模型
    const existingDbModels = await db.select().from(models).all();
    const existingPaths = new Set(existingDbModels.map((m) => m.path));

    for (const filePath of modelFiles) {
      try {
        const metadata = await this.readModelMetadata(filePath);

        // 检查是否已存在于数据库
        const existingModel = existingDbModels.find((m) => m.path === filePath);

        if (existingModel) {
          // 检测架构类型并更新
          const architectureType = this.detectArchitectureType(metadata.name);

          result.existingModels.push({
            id: existingModel.id,
            name: existingModel.name,
            path: existingModel.path,
            type: existingModel.type as any,
            architectureType,
            vaePath: (existingModel as any).vaePath || undefined,
            llmPath: (existingModel as any).llmPath || undefined,
            fileSize: existingModel.fileSize || metadata.fileSize,
            hash: existingModel.hash || metadata.hash,
          });

          // 如果架构类型发生变化，更新数据库
          const currentArchType = (existingModel as any).architectureType || 'integrated';
          if (currentArchType !== architectureType) {
            await db
              .update(models)
              .set({
                architectureType,
                updatedAt: new Date().toISOString(),
              })
              .where(eq(models.id, existingModel.id));
          }
        } else {
          // 检测架构类型
          const architectureType = this.detectArchitectureType(metadata.name);

          result.newModels.push({
            name: metadata.name,
            path: metadata.path,
            type: metadata.type,
            architectureType,
            fileSize: metadata.fileSize,
            hash: metadata.hash,
          });
        }
      } catch (error) {
        console.warn(`读取模型元数据失败 ${filePath}:`, error);
      }
    }

    // 检测已删除的模型
    for (const dbModel of existingDbModels) {
      if (!modelFiles.includes(dbModel.path) && !existsSync(dbModel.path)) {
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
   * 读取模型元数据
   * @param path 模型文件路径
   * @returns 模型元数据
   */
  async readModelMetadata(path: string): Promise<ModelMetadata> {
    if (!existsSync(path)) {
      throw new Error(`模型文件不存在：${path}`);
    }

    const stats = statSync(path);
    const fileName = path.split('/').pop() || path.split('\\').pop() || '';
    const format = this.detectModelFormat(fileName);
    const type = this.detectModelType(fileName);

    return {
      name: fileName.replace(/\.(gguf|sft|safetensors|pth|ckpt|pt)$/i, ''),
      path,
      type,
      fileSize: stats.size,
      hash: await this.calculateFileHash(path),
      format,
      createdAt: stats.birthtime.toISOString(),
      modifiedAt: stats.mtime.toISOString(),
    };
  }

  /**
   * 验证模型文件完整性
   * @param path 模型文件路径
   * @returns 是否有效
   */
  async validateModel(path: string): Promise<boolean> {
    try {
      if (!existsSync(path)) {
        return false;
      }

      const stats = statSync(path);

      // 检查文件大小（GGUF 模型通常 > 1GB）
      if (stats.size < 100 * 1024 * 1024) {
        // 小于 100MB 可能不是有效模型
        console.warn(`模型文件过小：${path} (${stats.size} bytes)`);
        return false;
      }

      // TODO: 读取文件头验证 GGUF 格式
      // GGUF 文件以 "GGUF" 魔数开头

      return true;
    } catch (error) {
      console.error(`验证模型失败 ${path}:`, error);
      return false;
    }
  }

  /**
   * 计算文件哈希值（SHA-256）
   * 优化：只读取文件头部和尾部数据，避免大文件长时间读取
   * @param path 文件路径
   * @returns SHA-256 哈希值（十六进制）
   */
  async calculateFileHash(path: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const fs = require('fs');
      const hash = createHash('sha256');
      const stats = statSync(path);
      const fileSize = stats.size;
      
      // 对于大文件（>100MB），只读取头部和尾部各 1MB
      // 对于小文件，读取全部内容
      const READ_SIZE = 1024 * 1024; // 1MB
      const LARGE_FILE_THRESHOLD = 100 * 1024 * 1024; // 100MB
      
      if (fileSize <= LARGE_FILE_THRESHOLD) {
        // 小文件：完整读取
        const stream = fs.createReadStream(path);
        
        stream.on('data', (chunk: Buffer) => {
          hash.update(chunk);
        });
        
        stream.on('end', () => {
          resolve(hash.digest('hex'));
        });
        
        stream.on('error', (err: Error) => {
          reject(err);
        });
      } else {
        // 大文件：只读取头部和尾部
        let bytesRead = 0;
        const headStream = fs.createReadStream(path, { start: 0, end: READ_SIZE - 1 });
        
        headStream.on('data', (chunk: Buffer) => {
          hash.update(chunk);
          bytesRead += chunk.length;
        });
        
        headStream.on('end', () => {
          // 读取尾部
          const tailStart = Math.max(READ_SIZE, fileSize - READ_SIZE);
          const tailStream = fs.createReadStream(path, { start: tailStart, end: fileSize - 1 });
          
          tailStream.on('data', (chunk: Buffer) => {
            hash.update(chunk);
          });
          
          tailStream.on('end', () => {
            // 加入文件大小信息，确保唯一性
            hash.update(Buffer.from(fileSize.toString()));
            resolve(hash.digest('hex'));
          });
          
          tailStream.on('error', (err: Error) => {
            reject(err);
          });
        });
        
        headStream.on('error', (err: Error) => {
          reject(err);
        });
      }
    });
  }

  /**
   * 检测模型格式
   */
  private detectModelFormat(fileName: string): string {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.gguf')) return 'GGUF';
    if (lowerName.endsWith('.sft')) return 'SFT';
    if (lowerName.endsWith('.safetensors')) return 'Safetensors';
    if (lowerName.endsWith('.pth')) return 'PyTorch';
    if (lowerName.endsWith('.ckpt')) return 'Checkpoint';
    if (lowerName.endsWith('.pt')) return 'PyTorch';
    return 'Unknown';
  }

  /**
   * 检测模型类型
   */
  private detectModelType(fileName: string): 'stable-diffusion' | 'upscale' | 'inpaint' {
    const lowerName = fileName.toLowerCase();

    if (
      lowerName.includes('upscale') ||
      lowerName.includes('esrgan') ||
      lowerName.includes('realesrgan')
    ) {
      return 'upscale';
    }
    if (lowerName.includes('inpaint') || lowerName.includes('inpainting')) {
      return 'inpaint';
    }
    return 'stable-diffusion';
  }

  /**
   * 检测模型架构类型
   * @param modelName 模型名称
   * @returns 架构类型：unet (SD1.x/SD2.x/SDXL), dit (DiT架构如SD3.5), flux (Flux系列), separated (分离模型)
   */
  private detectArchitectureType(modelName: string): 'separated' | 'integrated' {
    // 默认返回 separated（分离模型）
    // 用户可以通过配置手动切换为 integrated（混合模型）
    return 'separated';
  }

  /**
   * 保存模型到数据库
   */
  async saveModel(model: ModelInfo): Promise<number> {
    const result = await db
      .insert(models)
      .values({
        name: model.name,
        path: model.path,
        type: model.type,
        architectureType: model.architectureType || 'integrated',
        vaePath: model.vaePath || null,
        llmPath: model.llmPath || null,
        fileSize: model.fileSize,
        hash: model.hash,
        metadata: model.metadata ? JSON.stringify(model.metadata) : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning({ insertedId: models.id });

    return result[0]?.insertedId ?? 0;
  }

  /**
   * 从数据库删除模型
   */
  async deleteModel(id: number): Promise<boolean> {
    const result = await db
      .delete(models)
      .where(eq(models.id, id))
      .returning({ deletedId: models.id });
    return result.length > 0;
  }

  /**
   * 设置默认模型
   */
  async setDefaultModel(modelId: number): Promise<void> {
    // 先将所有模型设为非默认
    await db.update(models).set({ isDefault: false }).where(eq(models.isActive, true));

    // 再设置指定模型为默认
    await db
      .update(models)
      .set({
        isDefault: true,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, modelId));
  }

  /**
   * 更新模型使用统计
   */
  async incrementUsage(modelId: number): Promise<void> {
    // 先获取当前值
    const model = await db.select().from(models).where(eq(models.id, modelId)).limit(1);
    if (model.length === 0 || !model[0]) return;

    const currentCount = model[0].usageCount || 0;

    await db
      .update(models)
      .set({
        usageCount: currentCount + 1,
        lastUsedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(models.id, modelId));
  }

  /**
   * 获取默认模型
   */
  async getDefaultModel(): Promise<typeof models.$inferSelect | null> {
    const result = await db.select().from(models).where(eq(models.isDefault, true)).limit(1);
    return result.length > 0 && result[0] ? result[0] : null;
  }
}

// 导出单例
export const modelService = new ModelService();
