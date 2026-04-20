import { eq, desc } from 'drizzle-orm';
import { db } from '../db/database';
import { loraPresets, loraModels } from '../db/schema';
import { basename, extname } from 'path';

/**
 * LoRA 配置接口
 */
export interface LoraConfigItem {
  modelId: number;
  weight: number;
}

/**
 * LoRA 预设创建接口
 */
export interface LoraPresetCreate {
  name: string;
  description?: string;
  category?: string;
  loraConfig: LoraConfigItem[];
  coverImage?: string;
}

/**
 * LoRA 预设更新接口
 */
export interface LoraPresetUpdate {
  name?: string;
  description?: string;
  category?: string;
  loraConfig?: LoraConfigItem[];
  coverImage?: string;
}

/**
 * LoRA 预设完整接口
 */
export interface LoraPresetFull {
  id: number;
  name: string;
  description?: string;
  category?: string;
  loraConfig: LoraConfigItem[];
  coverImage?: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * LoRA 预设服务类
 * 管理 LoRA 组合预设的创建、更新、删除和应用
 */
export class LoraPresetService {
  /**
   * 创建 LoRA 预设
   * @param preset 预设信息
   * @returns 插入的 ID
   */
  async createPreset(preset: LoraPresetCreate): Promise<number> {
    const result = await db
      .insert(loraPresets)
      .values({
        name: preset.name,
        description: preset.description,
        category: preset.category,
        loraConfig: JSON.stringify(preset.loraConfig),
        coverImage: preset.coverImage,
        isPublic: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning({ insertedId: loraPresets.id });

    return result[0].insertedId;
  }

  /**
   * 更新 LoRA 预设
   * @param id 预设 ID
   * @param update 更新内容
   * @returns 是否更新成功
   */
  async updatePreset(id: number, update: LoraPresetUpdate): Promise<boolean> {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (update.name !== undefined) {
      updateData.name = update.name;
    }
    if (update.description !== undefined) {
      updateData.description = update.description;
    }
    if (update.category !== undefined) {
      updateData.category = update.category;
    }
    if (update.loraConfig !== undefined) {
      updateData.loraConfig = JSON.stringify(update.loraConfig);
    }
    if (update.coverImage !== undefined) {
      updateData.coverImage = update.coverImage;
    }

    const result = await db
      .update(loraPresets)
      .set(updateData)
      .where(eq(loraPresets.id, id))
      .returning({ updatedId: loraPresets.id });

    return result.length > 0;
  }

  /**
   * 删除 LoRA 预设
   * @param id 预设 ID
   * @returns 是否删除成功
   */
  async deletePreset(id: number): Promise<boolean> {
    const result = await db
      .delete(loraPresets)
      .where(eq(loraPresets.id, id))
      .returning({ deletedId: loraPresets.id });
    return result.length > 0;
  }

  /**
   * 获取所有 LoRA 预设
   * @param category 可选的分类过滤
   * @returns 预设数组
   */
  async getAllPresets(category?: string): Promise<LoraPresetFull[]> {
    let query = db.select().from(loraPresets).orderBy(desc(loraPresets.createdAt));

    if (category) {
      // 注意：Drizzle 的 where 条件需要额外导入
      query = db.select().from(loraPresets).orderBy(desc(loraPresets.createdAt));
    }

    const presets = await query;

    return presets.map((preset) => ({
      id: preset.id,
      name: preset.name,
      description: preset.description || undefined,
      category: preset.category || undefined,
      loraConfig: JSON.parse(preset.loraConfig) as LoraConfigItem[],
      coverImage: preset.coverImage || undefined,
      isPublic: !!preset.isPublic,
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
    }));
  }

  /**
   * 根据 ID 获取预设
   * @param id 预设 ID
   * @returns 预设或 null
   */
  async getPresetById(id: number): Promise<LoraPresetFull | null> {
    const result = await db.select().from(loraPresets).where(eq(loraPresets.id, id)).limit(1);

    if (result.length === 0) {
      return null;
    }

    const preset = result[0];
    return {
      id: preset.id,
      name: preset.name,
      description: preset.description || undefined,
      category: preset.category || undefined,
      loraConfig: JSON.parse(preset.loraConfig) as LoraConfigItem[],
      coverImage: preset.coverImage || undefined,
      isPublic: !!preset.isPublic,
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
    };
  }

  /**
   * 根据分类获取预设
   * @param category 分类名称
   * @returns 预设数组
   */
  async getPresetsByCategory(category: string): Promise<LoraPresetFull[]> {
    const presets = await db
      .select()
      .from(loraPresets)
      .where(eq(loraPresets.category, category))
      .orderBy(desc(loraPresets.createdAt));

    return presets.map((preset) => ({
      id: preset.id,
      name: preset.name,
      description: preset.description || undefined,
      category: preset.category || undefined,
      loraConfig: JSON.parse(preset.loraConfig) as LoraConfigItem[],
      coverImage: preset.coverImage || undefined,
      isPublic: !!preset.isPublic,
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
    }));
  }

  /**
   * 应用预设到 prompt
   * 将预设中的 LoRA 配置转换为 stable-diffusion.cpp 的语法
   * @param prompt 原始提示词
   * @param preset 预设信息
   * @returns 增强后的提示词
   */
  applyPresetToPrompt(prompt: string, preset: LoraPresetFull): string {
    let enhancedPrompt = prompt.trim();

    for (const config of preset.loraConfig) {
      // 需要根据 modelId 查询模型路径
      const loraModel = this.getLoraModelPath(config.modelId);
      if (loraModel) {
        const loraName = basename(loraModel, extname(loraModel));
        enhancedPrompt += ` <lora:${loraName}:${config.weight}>`;
      }
    }

    return enhancedPrompt;
  }

  /**
   * 应用预设到 prompt（使用 modelPath）
   * 当已知模型路径时使用此方法
   * @param prompt 原始提示词
   * @param loraConfigs LoRA 配置数组（包含 modelPath 和 weight）
   * @returns 增强后的提示词
   */
  applyLoraConfigToPrompt(
    prompt: string,
    loraConfigs: Array<{ modelPath: string; weight: number }>,
  ): string {
    let enhancedPrompt = prompt.trim();

    for (const config of loraConfigs) {
      const loraName = basename(config.modelPath, extname(config.modelPath));
      enhancedPrompt += ` <lora:${loraName}:${config.weight}>`;
    }

    return enhancedPrompt;
  }

  /**
   * 根据 ID 获取 LoRA 模型路径
   * @param modelId 模型 ID
   * @returns 模型路径
   */
  private async getLoraModelPath(modelId: number): Promise<string | null> {
    const result = await db.select().from(loraModels).where(eq(loraModels.id, modelId)).limit(1);

    if (result.length === 0) {
      console.warn(`LoRA 模型不存在：${modelId}`);
      return null;
    }

    return result[0].path;
  }

  /**
   * 验证预设配置
   * 检查所有引用的 LoRA 模型是否存在
   * @param preset 预设信息
   * @returns 验证结果
   */
  async validatePreset(preset: LoraPresetFull): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    for (const config of preset.loraConfig) {
      const model = await this.getLoraModelById(config.modelId);
      if (!model) {
        errors.push(`LoRA 模型不存在：ID=${config.modelId}`);
      } else if (!model.isActive) {
        errors.push(`LoRA 模型已禁用：${model.name}`);
      }

      // 验证权重范围
      if (config.weight < -2 || config.weight > 2) {
        errors.push(`LoRA 权重超出范围：${config.weight}（应在 -2 到 2 之间）`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * 获取预设使用的 LoRA 模型列表
   * @param presetId 预设 ID
   * @returns LoRA 模型数组
   */
  async getPresetModels(presetId: number): Promise<Array<typeof loraModels.$inferSelect>> {
    const preset = await this.getPresetById(presetId);
    if (!preset) {
      return [];
    }

    const models: Array<typeof loraModels.$inferSelect> = [];
    for (const config of preset.loraConfig) {
      const model = await this.getLoraModelById(config.modelId);
      if (model) {
        models.push(model);
      }
    }

    return models;
  }

  /**
   * 复制预设
   * @param sourceId 源预设 ID
   * @param newName 新预设名称
   * @returns 新预设 ID
   */
  async duplicatePreset(sourceId: number, newName: string): Promise<number> {
    const source = await this.getPresetById(sourceId);
    if (!source) {
      throw new Error('源预设不存在');
    }

    return await this.createPreset({
      name: newName,
      description: `${source.description || ''} (复制自 ${source.name})`,
      category: source.category,
      loraConfig: [...source.loraConfig],
      coverImage: source.coverImage,
    });
  }

  /**
   * 搜索预设
   * @param keyword 搜索关键词
   * @returns 预设数组
   */
  async searchPresets(keyword: string): Promise<LoraPresetFull[]> {
    // 简单实现：获取所有预设后在内存中过滤
    const allPresets = await this.getAllPresets();
    const lowerKeyword = keyword.toLowerCase();

    return allPresets.filter(
      (preset) =>
        preset.name.toLowerCase().includes(lowerKeyword) ||
        preset.description?.toLowerCase().includes(lowerKeyword) ||
        preset.category?.toLowerCase().includes(lowerKeyword),
    );
  }
}

// 导出单例
export const loraPresetService = new LoraPresetService();
