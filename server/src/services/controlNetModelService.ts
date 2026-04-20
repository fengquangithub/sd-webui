import { db } from '../db/database';
import { controlNetModels } from '../db/schema';
import { eq, desc } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface ControlNetModelInfo {
  id?: number;
  name: string;
  path: string;
  format?: 'safetensors' | 'pth';
  fileSize?: number;
  hash?: string;
  description?: string;
  metadata?: any;
  isActive?: boolean;
  usageCount?: number;
  lastUsedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ControlNetScanResult {
  models: ControlNetModelInfo[];
  totalScanned: number;
  errors: string[];
}

class ControlNetModelService {
  /**
   * 扫描目录中的 ControlNet 模型文件
   */
  async scanControlNetModels(directory: string): Promise<ControlNetScanResult> {
    const result: ControlNetScanResult = {
      models: [],
      totalScanned: 0,
      errors: [],
    };

    try {
      if (!fs.existsSync(directory)) {
        throw new Error(`目录不存在: ${directory}`);
      }

      const files = this.scanDirectoryRecursive(directory);
      result.totalScanned = files.length;

      for (const filePath of files) {
        try {
          const ext = path.extname(filePath).toLowerCase();
          if (ext !== '.safetensors' && ext !== '.pth') {
            continue;
          }

          const stat = fs.statSync(filePath);
          const fileName = path.basename(filePath);
          const fileHash = await this.calculateFileHash(filePath);

          // 检查是否已存在
          const existing = await db
            .select()
            .from(controlNetModels)
            .where(eq(controlNetModels.path, filePath))
            .limit(1);

          if (existing.length > 0) {
            // 更新现有记录
            const existingModel = existing[0]!;
            await db
              .update(controlNetModels)
              .set({
                name: fileName,
                format: ext === '.safetensors' ? 'safetensors' : 'pth',
                fileSize: stat.size,
                hash: fileHash,
                updatedAt: new Date().toISOString(),
              })
              .where(eq(controlNetModels.id, existingModel.id));

            result.models.push({
              id: existingModel.id,
              name: fileName,
              path: filePath,
              format: ext === '.safetensors' ? 'safetensors' : 'pth',
              fileSize: stat.size,
              hash: fileHash,
              isActive: existingModel.isActive ?? undefined,
              usageCount: existingModel.usageCount ?? undefined,
              lastUsedAt: existingModel.lastUsedAt ?? undefined,
              createdAt: existingModel.createdAt,
              updatedAt: new Date().toISOString(),
            });
          } else {
            // 创建新记录
            const metadata = await this.readControlNetMetadata(filePath);
            
            const insertData = {
              name: fileName,
              path: filePath,
              format: ext === '.safetensors' ? 'safetensors' : 'pth',
              fileSize: stat.size,
              hash: fileHash,
              metadata: metadata ? JSON.stringify(metadata) : null,
              isActive: true,
              usageCount: 0,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

            const insertResult = await db.insert(controlNetModels).values(insertData).returning();
            
            if (insertResult.length > 0) {
              const insertedModel = insertResult[0]!;
              result.models.push({
                id: insertedModel.id,
                name: insertedModel.name,
                path: insertedModel.path,
                format: (insertedModel.format as 'safetensors' | 'pth') || (ext === '.safetensors' ? 'safetensors' : 'pth'),
                fileSize: insertedModel.fileSize || stat.size,
                hash: insertedModel.hash || fileHash,
                metadata: metadata,
                isActive: insertedModel.isActive ?? true,
                usageCount: insertedModel.usageCount ?? 0,
                createdAt: insertedModel.createdAt,
                updatedAt: insertedModel.updatedAt,
              });
            }
          }
        } catch (error) {
          const errorMsg = `处理文件失败 ${filePath}: ${error instanceof Error ? error.message : String(error)}`;
          console.error(errorMsg);
          result.errors.push(errorMsg);
        }
      }

      console.log(`✅ 扫描完成: 找到 ${result.models.length} 个 ControlNet 模型`);
    } catch (error) {
      const errorMsg = `扫描目录失败: ${error instanceof Error ? error.message : String(error)}`;
      console.error(errorMsg);
      result.errors.push(errorMsg);
      throw error;
    }

    return result;
  }

  /**
   * 获取所有 ControlNet 模型
   */
  async getAllControlNetModels(): Promise<ControlNetModelInfo[]> {
    try {
      const models = await db
        .select()
        .from(controlNetModels)
        .orderBy(desc(controlNetModels.createdAt));

      return models.map((model) => ({
        id: model.id,
        name: model.name,
        path: model.path,
        format: model.format as 'safetensors' | 'pth' | undefined,
        fileSize: model.fileSize || undefined,
        hash: model.hash || undefined,
        description: model.description || undefined,
        metadata: model.metadata ? JSON.parse(model.metadata) : undefined,
        isActive: model.isActive || false,
        usageCount: model.usageCount || 0,
        lastUsedAt: model.lastUsedAt || undefined,
        createdAt: model.createdAt,
        updatedAt: model.updatedAt,
      }));
    } catch (error) {
      console.error('获取 ControlNet 模型列表失败:', error);
      throw error;
    }
  }

  /**
   * 根据 ID 获取 ControlNet 模型
   */
  async getControlNetModelById(id: number): Promise<ControlNetModelInfo | null> {
    try {
      const models = await db
        .select()
        .from(controlNetModels)
        .where(eq(controlNetModels.id, id))
        .limit(1);

      if (models.length === 0) {
        return null;
      }

      const model = models[0]!;
      return {
        id: model.id,
        name: model.name,
        path: model.path,
        format: model.format as 'safetensors' | 'pth' | undefined,
        fileSize: model.fileSize || undefined,
        hash: model.hash || undefined,
        description: model.description || undefined,
        metadata: model.metadata ? JSON.parse(model.metadata) : undefined,
        isActive: model.isActive || false,
        usageCount: model.usageCount || 0,
        lastUsedAt: model.lastUsedAt || undefined,
        createdAt: model.createdAt,
        updatedAt: model.updatedAt,
      };
    } catch (error) {
      console.error(`获取 ControlNet 模型失败 (ID: ${id}):`, error);
      throw error;
    }
  }

  /**
   * 保存 ControlNet 模型
   */
  async saveControlNetModel(model: ControlNetModelInfo): Promise<ControlNetModelInfo> {
    try {
      const now = new Date().toISOString();

      if (model.id) {
        // 更新现有模型
        await db
          .update(controlNetModels)
          .set({
            name: model.name,
            path: model.path,
            format: model.format,
            fileSize: model.fileSize,
            hash: model.hash,
            description: model.description,
            metadata: model.metadata ? JSON.stringify(model.metadata) : null,
            isActive: model.isActive,
            updatedAt: now,
          })
          .where(eq(controlNetModels.id, model.id));

        return {
          ...model,
          updatedAt: now,
        };
      } else {
        // 创建新模型
        const insertData = {
          name: model.name,
          path: model.path,
          format: model.format,
          fileSize: model.fileSize,
          hash: model.hash,
          description: model.description,
          metadata: model.metadata ? JSON.stringify(model.metadata) : null,
          isActive: model.isActive ?? true,
          usageCount: model.usageCount ?? 0,
          createdAt: now,
          updatedAt: now,
        };

        const result = await db.insert(controlNetModels).values(insertData).returning();

        if (result.length === 0) {
          throw new Error('创建 ControlNet 模型失败');
        }

        const insertedModel = result[0]!;
        return {
          id: insertedModel.id,
          name: insertedModel.name,
          path: insertedModel.path,
          format: insertedModel.format as 'safetensors' | 'pth' | undefined,
          fileSize: insertedModel.fileSize || undefined,
          hash: insertedModel.hash || undefined,
          description: insertedModel.description || undefined,
          metadata: insertedModel.metadata ? JSON.parse(insertedModel.metadata) : undefined,
          isActive: insertedModel.isActive ?? false,
          usageCount: insertedModel.usageCount ?? 0,
          lastUsedAt: insertedModel.lastUsedAt || undefined,
          createdAt: insertedModel.createdAt,
          updatedAt: insertedModel.updatedAt,
        };
      }
    } catch (error) {
      console.error('保存 ControlNet 模型失败:', error);
      throw error;
    }
  }

  /**
   * 删除 ControlNet 模型
   */
  async deleteControlNetModel(id: number): Promise<boolean> {
    try {
      const result = await db.delete(controlNetModels).where(eq(controlNetModels.id, id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error(`删除 ControlNet 模型失败 (ID: ${id}):`, error);
      throw error;
    }
  }

  /**
   * 读取 ControlNet 模型元数据
   */
  private async readControlNetMetadata(filePath: string): Promise<any> {
    try {
      const ext = path.extname(filePath).toLowerCase();
      
      if (ext === '.safetensors') {
        // SAFETENSORS 格式：读取头部 JSON 元数据
        const buffer = fs.readFileSync(filePath);
        const headerSize = buffer.readUInt32LE(0);
        const headerJson = buffer.slice(8, 8 + headerSize).toString('utf-8');
        const header = JSON.parse(headerJson);
        
        return {
          format: 'safetensors',
          header: header.__metadata__ || {},
        };
      } else if (ext === '.pth') {
        // PyTorch 格式：简化元数据
        return {
          format: 'pth',
          note: 'PyTorch 格式详细元数据读取待实现',
        };
      }
      
      return null;
    } catch (error) {
      console.error(`读取元数据失败 ${filePath}:`, error);
      return null;
    }
  }

  /**
   * 计算文件 SHA256 哈希值
   */
  private async calculateFileHash(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      
      stream.on('data', (chunk) => {
        hash.update(chunk);
      });
      
      stream.on('end', () => {
        resolve(hash.digest('hex'));
      });
      
      stream.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * 递归扫描目录
   */
  private scanDirectoryRecursive(directory: string): string[] {
    const files: string[] = [];
    
    try {
      const entries = fs.readdirSync(directory, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        
        if (entry.isDirectory()) {
          // 跳过隐藏目录和 node_modules
          if (entry.name.startsWith('.') || entry.name === 'node_modules') {
            continue;
          }
          files.push(...this.scanDirectoryRecursive(fullPath));
        } else if (entry.isFile()) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.error(`扫描目录失败 ${directory}:`, error);
    }
    
    return files;
  }
}

export const controlNetModelService = new ControlNetModelService();
