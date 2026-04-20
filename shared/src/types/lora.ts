/**
 * LoRA 模型信息接口
 */
export interface LoraModel {
  id: number;
  name: string;
  path: string;
  description?: string;
  coverImage?: string;
  metadata?: {
    baseModel: string;
    triggerWords: string[];
    tags: string[];
  };
  fileSize?: number;
  hash?: string;
  isActive: boolean;
  usageCount: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * LoRA 配置接口（用于生成请求）
 */
export interface LoraConfig {
  modelId: number;
  modelPath: string;
  weight: number; // -2.0 ~ 2.0
  trigger?: string; // 触发词
}

/**
 * LoRA 预设接口
 */
export interface LoraPreset {
  id: number;
  name: string;
  description?: string;
  category?: string;
  loraConfig: LoraConfig[];
  coverImage?: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * LoRA 扫描结果接口
 */
export interface LoraScanResult {
  scanned: number;
  newModels: Array<{ name: string; path: string }>;
  existingModels: Array<{ id: number; name: string; path: string }>;
  removedModels: string[];
}

/**
 * LoRA 预设创建接口
 */
export interface LoraPresetCreate {
  name: string;
  description?: string;
  category?: string;
  loraConfig: LoraConfig[];
  coverImage?: string;
}

/**
 * LoRA 预设更新接口
 */
export interface LoraPresetUpdate {
  name?: string;
  description?: string;
  category?: string;
  loraConfig?: LoraConfig[];
  coverImage?: string;
}

/**
 * 预设接口（完整版，含模型关联）
 */
export interface Preset {
  id: number;
  name: string;
  description?: string;
  category?: string;
  modelId?: number;
  modelName?: string; // 关联查询得到
  loraConfig?: LoraConfig[];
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
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * 预设创建接口
 */
export interface PresetCreate {
  name: string;
  description?: string;
  category?: string;
  modelId?: number;
  loraConfig?: LoraConfig[];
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
