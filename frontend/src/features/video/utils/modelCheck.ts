import { type Model } from '../../models/api/modelsApi';

/**
 * 判断模型是否为视频生成模型
 *
 * 根据模型名称和架构类型判断是否支持视频生成
 *
 * @param model - 模型对象或null
 * @returns 是否为视频生成模型
 */
export function isVideoModel(model: Model | null): boolean {
  if (!model) {
    return false;
  }

  const modelName = model.name.toLowerCase();

  // Wan 系列模型支持视频生成
  if (modelName.includes('wan')) {
    return true;
  }

  // 其他已知的视频生成模型关键词
  const videoModelKeywords = [
    'video',
    'vid',
    'animate',
    'animatediff',
    'svd', // Stable Video Diffusion
    'stable-video',
  ];

  return videoModelKeywords.some(keyword => modelName.includes(keyword));
}

/**
 * 获取模型不支持视频生成的提示信息
 *
 * @param model - 模型对象或null
 * @returns 提示信息字符串，如果模型支持视频生成则返回null
 */
export function getVideoModelUnsupportedMessage(model: Model | null): string | null {
  if (!model) {
    return '请先在模型管理页面加载一个模型';
  }

  if (!isVideoModel(model)) {
    return `当前模型 "${model.name}" 不支持视频生成功能。请选择 Wan 系列或其他视频生成模型。`;
  }

  return null;
}

/**
 * 检查模型是否配置完整（针对分离架构）
 *
 * @param model - 模型对象或null
 * @returns 错误信息字符串，如果配置完整则返回null
 */
export function checkVideoModelConfig(model: Model | null): string | null {
  if (!model) {
    return '请先在模型管理页面加载一个模型';
  }

  // 检查分离模型是否配置完整
  if (model.architectureType === 'separated') {
    if (!model.vaePath || !model.llmPath) {
      return '该模型为分离模型，请在模型管理中配置 VAE 和 LLM 路径';
    }
  }

  return null;
}
