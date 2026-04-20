import { db } from '../db/database';
import { presets, models, loraModels } from '../db/schema';
import { eq, desc, like } from 'drizzle-orm';

/**
 * 预设创建输入接口
 */
export interface PresetCreateInput {
  name: string;
  description?: string;
  category?: string;
  modelId?: number;
  loraConfig?: Array<{
    modelId: number;
    weight: number;
    trigger?: string;
  }>;
  prompt: string;
  negativePrompt?: string;
  parameters: {
    sampler: string;
    steps: number;
    cfgScale: number;
    seed: number;
    width: number;
    height: number;
  };
  coverImage?: string;
}

/**
 * 预设完整信息接口（含关联数据）
 */
export interface PresetFull {
  id: number;
  name: string;
  description?: string;
  category?: string;
  modelId?: number;
  modelName?: string;
  loraConfig?: Array<{
    modelId: number;
    weight: number;
    trigger?: string;
    modelName?: string;
  }>;
  prompt: string;
  negativePrompt?: string;
  parameters: any;
  coverImage?: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * 预设服务类
 * 管理预设的创建、更新、删除和应用
 */
export class PresetService {
  /**
   * 获取预设列表（含模型信息）
   * @param category 分类筛选
   * @param search 搜索关键词
   * @returns 预设数组
   */
  async getPresets(category?: string, search?: string): Promise<PresetFull[]> {
    // 构建查询条件
    const conditions = [];
    if (category && category !== 'all') {
      conditions.push(eq(presets.category, category));
    }

    const presetList = await db
      .select()
      .from(presets)
      .where(conditions.length > 0 ? conditions[0] : undefined)
      .orderBy(desc(presets.createdAt));

    // 处理每个预设，关联模型信息
    const result: PresetFull[] = [];

    for (const preset of presetList) {
      // 搜索过滤
      if (search) {
        const searchLower = search.toLowerCase();
        if (
          !preset.name.toLowerCase().includes(searchLower) &&
          !preset.description?.toLowerCase().includes(searchLower)
        ) {
          continue;
        }
      }

      const presetFull: PresetFull = {
        id: preset.id,
        name: preset.name,
        description: preset.description || undefined,
        category: preset.category || undefined,
        modelId: preset.modelId || undefined,
        loraConfig: preset.loraConfig
          ? typeof preset.loraConfig === 'string'
            ? JSON.parse(preset.loraConfig)
            : preset.loraConfig
          : undefined,
        prompt: preset.prompt,
        negativePrompt: preset.negativePrompt || undefined,
        parameters:
          typeof preset.parameters === 'string'
            ? JSON.parse(preset.parameters)
            : preset.parameters,
        coverImage: preset.coverImage || undefined,
        isPublic: preset.isPublic ?? true,
        createdAt: preset.createdAt,
        updatedAt: preset.updatedAt,
      };

      // 获取模型名称
      if (presetFull.modelId) {
        const modelResult = await db
          .select()
          .from(models)
          .where(eq(models.id, presetFull.modelId))
          .limit(1);

        if (modelResult.length > 0 && modelResult[0]) {
          presetFull.modelName = modelResult[0].name;
        }
      }

      // 获取 LoRA 模型名称
      if (presetFull.loraConfig && presetFull.loraConfig.length > 0) {
        for (const config of presetFull.loraConfig) {
          const loraResult = await db
            .select()
            .from(loraModels)
            .where(eq(loraModels.id, config.modelId))
            .limit(1);

          if (loraResult.length > 0 && loraResult[0]) {
            config.modelName = loraResult[0].name;
          }
        }
      }

      result.push(presetFull);
    }

    return result;
  }

  /**
   * 获取单个预设详情
   * @param id 预设 ID
   * @returns 预设完整信息
   */
  async getPresetById(id: number): Promise<PresetFull | null> {
    const preset = await db.query.presets.findFirst({
      where: eq(presets.id, id),
    });

    if (!preset) {
      return null;
    }

    const presetFull: PresetFull = {
      id: preset.id,
      name: preset.name,
      description: preset.description || undefined,
      category: preset.category || undefined,
      modelId: preset.modelId || undefined,
      loraConfig: preset.loraConfig
        ? typeof preset.loraConfig === 'string'
          ? JSON.parse(preset.loraConfig)
          : preset.loraConfig
        : undefined,
      prompt: preset.prompt,
      negativePrompt: preset.negativePrompt || undefined,
      parameters:
        typeof preset.parameters === 'string'
          ? JSON.parse(preset.parameters)
          : preset.parameters,
      coverImage: preset.coverImage || undefined,
      isPublic: preset.isPublic ?? true,
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
    };

    // 获取模型名称
    if (presetFull.modelId) {
      const modelResult = await db
        .select()
        .from(models)
        .where(eq(models.id, presetFull.modelId))
        .limit(1);

      if (modelResult.length > 0 && modelResult[0]) {
        presetFull.modelName = modelResult[0].name;
      }
    }

    // 获取 LoRA 模型名称
    if (presetFull.loraConfig && presetFull.loraConfig.length > 0) {
      for (const config of presetFull.loraConfig) {
        const loraResult = await db
          .select()
          .from(loraModels)
          .where(eq(loraModels.id, config.modelId))
          .limit(1);

        if (loraResult.length > 0 && loraResult[0]) {
          config.modelName = loraResult[0].name;
        }
      }
    }

    return presetFull;
  }

  /**
   * 创建预设
   * @param data 预设数据
   * @returns 创建的预设 ID
   */
  async createPreset(data: PresetCreateInput): Promise<number> {
    // 验证模型存在性
    if (data.modelId) {
      const modelExists = await db
        .select()
        .from(models)
        .where(eq(models.id, data.modelId))
        .limit(1);

      if (modelExists.length === 0) {
        throw new Error(`模型不存在：ID=${data.modelId}`);
      }
    }

    // 验证 LoRA 模型存在性
    if (data.loraConfig && data.loraConfig.length > 0) {
      for (const config of data.loraConfig) {
        const loraExists = await db
          .select()
          .from(loraModels)
          .where(eq(loraModels.id, config.modelId))
          .limit(1);

        if (loraExists.length === 0) {
          throw new Error(`LoRA 模型不存在：ID=${config.modelId}`);
        }

        // 验证权重范围
        if (config.weight < -2 || config.weight > 2) {
          throw new Error(`LoRA 权重超出范围：${config.weight}（应在 -2 到 2 之间）`);
        }
      }
    }

    const now = new Date().toISOString();

    const [created] = await db
      .insert(presets)
      .values({
        name: data.name,
        description: data.description,
        category: data.category,
        modelId: data.modelId,
        loraConfig: data.loraConfig ? JSON.stringify(data.loraConfig) : null,
        prompt: data.prompt,
        negativePrompt: data.negativePrompt,
        parameters: JSON.stringify(data.parameters),
        coverImage: data.coverImage,
        isPublic: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created || !created.id) {
      throw new Error('创建预设失败');
    }

    return created.id;
  }

  /**
   * 更新预设
   * @param id 预设 ID
   * @param data 更新数据
   * @returns 是否更新成功
   */
  async updatePreset(id: number, data: Partial<PresetCreateInput>): Promise<boolean> {
    // 检查预设是否存在
    const existing = await db.query.presets.findFirst({
      where: eq(presets.id, id),
    });

    if (!existing) {
      throw new Error('预设不存在');
    }

    // 验证模型存在性
    if (data.modelId) {
      const modelExists = await db
        .select()
        .from(models)
        .where(eq(models.id, data.modelId))
        .limit(1);

      if (modelExists.length === 0) {
        throw new Error(`模型不存在：ID=${data.modelId}`);
      }
    }

    // 验证 LoRA 模型存在性
    if (data.loraConfig && data.loraConfig.length > 0) {
      for (const config of data.loraConfig) {
        const loraExists = await db
          .select()
          .from(loraModels)
          .where(eq(loraModels.id, config.modelId))
          .limit(1);

        if (loraExists.length === 0) {
          throw new Error(`LoRA 模型不存在：ID=${config.modelId}`);
        }

        if (config.weight < -2 || config.weight > 2) {
          throw new Error(`LoRA 权重超出范围：${config.weight}（应在 -2 到 2 之间）`);
        }
      }
    }

    const updateData: any = {
      updatedAt: new Date().toISOString(),
    };

    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.modelId !== undefined) updateData.modelId = data.modelId;
    if (data.loraConfig !== undefined)
      updateData.loraConfig = JSON.stringify(data.loraConfig);
    if (data.prompt !== undefined) updateData.prompt = data.prompt;
    if (data.negativePrompt !== undefined) updateData.negativePrompt = data.negativePrompt;
    if (data.parameters !== undefined) updateData.parameters = JSON.stringify(data.parameters);
    if (data.coverImage !== undefined) updateData.coverImage = data.coverImage;

    await db.update(presets).set(updateData).where(eq(presets.id, id));

    return true;
  }

  /**
   * 删除预设
   * @param id 预设 ID
   * @returns 是否删除成功
   */
  async deletePreset(id: number): Promise<boolean> {
    // 检查预设是否存在
    const existing = await db.query.presets.findFirst({
      where: eq(presets.id, id),
    });

    if (!existing) {
      throw new Error('预设不存在');
    }

    // 内置预设不可删除
    const BUILTIN_PRESET_NAMES = [
      '动漫风格',
      '摄影风格',
      '油画风格',
      '水彩风格',
      '赛博朋克',
      '奇幻风景',
      '人像摄影',
      '概念艺术',
    ];

    if (BUILTIN_PRESET_NAMES.includes(existing.name)) {
      throw new Error('内置预设不可删除');
    }

    await db.delete(presets).where(eq(presets.id, id));

    return true;
  }

  /**
   * 应用预设
   * 返回完整的生成配置（含模型路径、LoRA路径等）
   * @param id 预设 ID
   * @returns 生成配置
   */
  async applyPreset(id: number): Promise<any> {
    const preset = await this.getPresetById(id);

    if (!preset) {
      throw new Error('预设不存在');
    }

    // 构建返回的配置
    const config: any = {
      prompt: preset.prompt,
      negativePrompt: preset.negativePrompt,
      parameters: preset.parameters,
      loraConfig: preset.loraConfig,
    };

    // 如果预设包含模型，添加模型信息
    if (preset.modelId) {
      const modelResult = await db
        .select()
        .from(models)
        .where(eq(models.id, preset.modelId))
        .limit(1);

      if (modelResult.length > 0 && modelResult[0]) {
        const model = modelResult[0];
        config.modelId = model.id;
        config.modelPath = model.path;
        config.vaePath = model.vaePath;
        config.llmPath = model.llmPath;
        config.separatedArchitecture = model.architectureType === 'separated';
      }
    }

    // 为 LoRA 配置添加路径
    if (config.loraConfig && config.loraConfig.length > 0) {
      for (const loraConfig of config.loraConfig) {
        const loraResult = await db
          .select()
          .from(loraModels)
          .where(eq(loraModels.id, loraConfig.modelId))
          .limit(1);

        if (loraResult.length > 0 && loraResult[0]) {
          loraConfig.modelPath = loraResult[0].path;
        }
      }
    }

    return config;
  }

  /**
   * 导出预设
   * @returns 导出的预设数据
   */
  async exportPresets(): Promise<any[]> {
    const allPresets = await db.query.presets.findMany({
      where: eq(presets.isPublic, true),
    });

    return allPresets.map((p) => ({
      name: p.name,
      description: p.description,
      category: p.category,
      modelId: p.modelId,
      loraConfig: p.loraConfig
        ? typeof p.loraConfig === 'string'
          ? JSON.parse(p.loraConfig)
          : p.loraConfig
        : undefined,
      prompt: p.prompt,
      negativePrompt: p.negativePrompt,
      parameters: typeof p.parameters === 'string' ? JSON.parse(p.parameters) : p.parameters,
    }));
  }

  /**
   * 导入预设
   * @param presetsData 预设数据数组
   * @returns 导入的预设数量
   */
  async importPresets(presetsData: any[]): Promise<number> {
    const now = new Date().toISOString();
    let importedCount = 0;

    for (const presetData of presetsData) {
      try {
        // 检查是否已存在同名预设
        const existing = await db.query.presets.findFirst({
          where: eq(presets.name, presetData.name),
        });

        if (existing) {
          console.log(`跳过已存在的预设：${presetData.name}`);
          continue;
        }

        await db.insert(presets).values({
          name: presetData.name,
          description: presetData.description,
          category: presetData.category,
          modelId: presetData.modelId,
          loraConfig: presetData.loraConfig
            ? JSON.stringify(presetData.loraConfig)
            : null,
          prompt: presetData.prompt,
          negativePrompt: presetData.negativePrompt,
          parameters: JSON.stringify(presetData.parameters),
          coverImage: presetData.coverImage,
          isPublic: true,
          createdAt: now,
          updatedAt: now,
        });

        importedCount++;
      } catch (error) {
        console.error(`导入预设失败：${presetData.name}`, error);
      }
    }

    return importedCount;
  }
}

// 导出单例
export const presetService = new PresetService();
