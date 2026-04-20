import type { GenerationParams } from '@/features/generation/components/ParameterPanel';
import type { ImageMetadata } from '@/services/metadataService';
import type { LoraConfig } from 'shared/src/types/lora';

/**
 * 根据 hash 异步查询 LoRA 模型 ID
 */
async function fetchLoraModelIdByHash(hash: string): Promise<number | null> {
  try {
    const response = await fetch(`/api/v1/lora/models/by-hash/${hash}`);
    if (!response.ok) {
      return null;
    }
    const result = await response.json();
    if (result.success && result.data?.id) {
      return result.data.id;
    }
    return null;
  } catch (error) {
    console.error(`查询 LoRA hash ${hash} 失败:`, error);
    return null;
  }
}

/**
 * 将 ImageMetadata 转换为 GenerationParams
 * @param metadata 图片元数据
 * @returns 转换后的参数（LoRA 配置为异步填充）
 */
export async function convertMetadataToParams(metadata: ImageMetadata): Promise<Partial<GenerationParams>> {
  const params: Partial<GenerationParams> = {};

  // 基础参数映射
  if (metadata.steps !== undefined) {
    params.steps = metadata.steps;
  }
  if (metadata.cfgScale !== undefined) {
    params.cfgScale = metadata.cfgScale;
  }
  if (metadata.seed !== undefined) {
    params.seed = metadata.seed;
  }
  if (metadata.width !== undefined) {
    params.width = metadata.width;
  }
  if (metadata.height !== undefined) {
    params.height = metadata.height;
  }
  if (metadata.sampler !== undefined) {
    params.sampler = metadata.sampler;
  }
  if (metadata.clipSkip !== undefined) {
    params.clipSkip = metadata.clipSkip;
  }

  // LoRA 配置转换（异步查询 hash）
  if (metadata.loraHashes && Object.keys(metadata.loraHashes).length > 0) {
    const loraConfig: LoraConfig[] = [];

    for (const [modelName, hash] of Object.entries(metadata.loraHashes)) {
      const weight = metadata.loraWeights?.[modelName] || 1.0;

      // 异步查询 hash 获取 modelId
      const modelId = await fetchLoraModelIdByHash(hash);

      if (modelId !== null) {
        loraConfig.push({
          modelId,
          modelPath: modelName,
          weight,
          trigger: '', // 触发词需要从其他地方获取或手动输入
        });
      } else {
        console.warn(`未找到 hash=${hash} 对应的 LoRA 模型，跳过`);
      }
    }

    if (loraConfig.length > 0) {
      params.loraConfig = loraConfig;
    }
  }

  return params;
}

/**
 * 合并元数据参数到现有参数(保留未设置的值)
 */
export async function mergeMetadataWithParams(
  metadata: ImageMetadata,
  existingParams: GenerationParams
): Promise<GenerationParams> {
  const convertedParams = await convertMetadataToParams(metadata);

  return {
    ...existingParams,
    ...convertedParams,
  };
}
