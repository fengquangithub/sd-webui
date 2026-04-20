/**
 * 命令构建器 - 构建 stable-diffusion.cpp 的命令行参数
 *
 * 功能:
 * - 映射 API 参数到 CLI 参数
 * - 处理默认值
 * - 参数验证
 * - 支持 txt2img 和 img2img 模式
 */

import path, { basename, extname } from 'path';
import sharp from 'sharp';

/**
 * 调度器类型枚举
 */
export type SchedulerType =
  | 'discrete'
  | 'karras'
  | 'exponential'
  | 'ays'
  | 'gits'
  | 'smoothstep'
  | 'sgm_uniform'
  | 'simple'
  | 'kl_optimal'
  | 'lcm'
  | 'bong_tangent';

export interface Txt2ImgParams {
  /** 正向提示词 */
  prompt: string;
  /** 负向提示词 */
  negativePrompt?: string;
  /** 模型路径 */
  modelPath: string;
  /** 输出目录 */
  outputDir: string;
  /** 采样步数 */
  steps?: number;
  /** CFG 引导系数 */
  cfgScale?: number;
  /** 随机种子 */
  seed?: number;
  /** 图像宽度 */
  width?: number;
  /** 图像高度 */
  height?: number;
  /** 采样器类型 */
  sampler?: string;
  /** 批次数量 */
  batchCount?: number;
  /** 批次大小 */
  batchSize?: number;

  /** LoRA 配置 */
  loraConfig?: Array<{
    modelId: number;
    modelPath: string;
    weight: number;
    trigger?: string;
  }>;
  /** ControlNet 参数 */
  controlNet?: {
    imagePath: string;
    strength: number;
    canny?: boolean;
  };
  /** LoRA 模型目录 */
  loraModelDir?: string;
  /** VAE 路径（分离模型） */
  vaePath?: string;
  /** TAE (TAESD) 路径（分离模型，优先于 VAE） */
  taePath?: string;
  /** LLM 路径（分离模型） */
  llmPath?: string;
  /** CLIP-L 文本编码器路径 */
  clipLPath?: string;
  /** CLIP-G 文本编码器路径 */
  clipGPath?: string;
  /** CLIP-Vision 编码器路径 */
  clipVisionPath?: string;
  /** T5XXL 文本编码器路径 */
  t5xxlPath?: string;
  /** LLM Vision 模型路径 */
  llmVisionPath?: string;
  /** 是否使用分离模型 */
  separatedArchitecture?: boolean;
  /** 任务 ID */
  taskId?: string;
  /** 是否启用实时预览 */
  enablePreview?: boolean;
  /** 预览方法 */
  previewMethod?: 'none' | 'proj' | 'tae' | 'vae';
  /** 预览间隔 */
  previewInterval?: number;
  /** 预览路径 */
  previewPath?: string;

  // === 高级采样参数 ===
  eta?: number;
  flowShift?: number;
  timestepShift?: number;
  sigmas?: string;
  clipSkip?: number;
  /** 调度器类型 */
  scheduler?: SchedulerType;

  // === SLG 配置 ===
  slg?: {
    scale: number;
    skipLayerStart: number;
    skipLayerEnd: number;
    skipLayers: string;
  };

  // === PhotoMaker 配置 ===
  photoMaker?: {
    modelPath: string;
    idImagesDir: string;
    idEmbedPath?: string;
    styleStrength: number;
  };

  // === Reference Images (Flux Kontext) 配置 ===
  referenceImages?: Array<{
    path: string;
    index?: number;
  }>;
  increaseRefIndex?: boolean;
  disableAutoResizeRefImage?: boolean;

  // === High Noise 双阶段采样配置 ===
  highNoiseConfig?: {
    enabled: boolean;
    highNoiseSteps: number;
    lowNoiseSteps: number;
    highNoiseSeed?: number;
    // 新增字段
    highNoiseCfgScale?: number;
    highNoiseImgCfgScale?: number;
    highNoiseGuidance?: number;
    highNoiseSlgScale?: number;
    highNoiseSkipLayerStart?: number;
    highNoiseSkipLayerEnd?: number;
    highNoiseEta?: number;
    highNoiseSamplingMethod?: string;
    highNoiseSkipLayers?: string;
  };

  // === Cache 缓存优化配置 ===
  cacheMode?:
    | 'disabled'
    | 'easycache'
    | 'ucache'
    | 'dbcache'
    | 'taylorseer'
    | 'cache-dit'
    | 'spectrum';
  cacheOption?: string;
  scmMask?: string;
  scmPolicy?: 'dynamic' | 'static';

  // === VAE Tiling 精细控制配置 ===
  vaeTileSize?: string;
  vaeRelativeTileSize?: boolean;
  vaeTileOverlap?: number;

  // === 循环填充配置 ===
  circular?: boolean;
  circularX?: boolean;
  circularY?: boolean;

  // === 输出序列控制 ===
  outputBeginIdx?: number;

  // === Tensor 类型 ===
  tensorTypeRules?: string;
  weightType?: string;

  // === RNG 配置 ===
  rng?: 'std_default' | 'cuda' | 'cpu';
  samplerRng?: 'std_default' | 'cuda' | 'cpu';

  // === Prediction Type Override ===
  predictionType?: 'eps' | 'v' | 'edm_v' | 'sd3_flow' | 'flux_flow' | 'flux2_flow';

  // === 预览增强选项 ===
  taesdPreviewOnly?: boolean;
  previewNoisy?: boolean;

  // === Flash Attention 变体 ===
  diffusionFa?: boolean;
  diffusionConvDirect?: boolean;
  vaeConvDirect?: boolean;

  // === Chroma/Qwen 模型专用参数 ===
  chromaT5MaskPad?: number;
  chromaDisableDitMask?: boolean;
  chromaEnableT5Mask?: boolean;
  qwenImageZeroCondT?: boolean;

  // === LoRA 应用模式 ===
  loraApplyMode?: 'auto' | 'immediately' | 'at_runtime';

  // === SDXL VAE 选项 ===
  forceSdxlVaeConvScale?: boolean;

  // === 性能优化配置 ===
  offloadToCpu?: boolean;
  mmap?: boolean;
  fa?: boolean;
  /** CLIP 保持在 CPU */
  clipOnCpu?: boolean;
  /** VAE 保持在 CPU */
  vaeOnCpu?: boolean;
  /** ControlNet 保持在 CPU */
  controlNetCpu?: boolean;

  // === 调试和日志参数 ===
  color?: boolean; // 彩色日志
  convertName?: string; // 转换模式tensor名称
}

/**
 * convert 模式参数
 */
export interface ConvertParams {
  /** 输入模型路径 */
  modelPath: string;
  /** 输出目录 */
  outputDir: string;
  /** 输出文件名(可选) */
  outputFileName?: string;
  /** 权重类型 */
  weightType?: string;
  /** Tensor类型规则 */
  tensorTypeRules?: string;
  /** 转换名称过滤 */
  convertName?: string;
  /** 任务ID */
  taskId?: string;
}

/**
 * upscale 参数
 */
export interface UpscaleParams {
  inputImagePath: string;
  outputDir: string;
  upscaleFactor?: number;
  /** 超分模型路径 */
  upscaleModelPath?: string;
  /** ESRGAN 上采样器运行次数 */
  upscaleRepeats?: number;
  /** ESRGAN 上采样的 tile 大小 */
  upscaleTileSize?: number;
  /** 是否启用实时预览 */
  enablePreview?: boolean;
  /** 预览方法：none, proj, tae, vae（默认：proj） */
  previewMethod?: 'none' | 'proj' | 'tae' | 'vae';
  /** 预览间隔步数 */
  previewInterval?: number;
  /** 预览文件路径（可选，默认使用输出目录） */
  previewPath?: string;
}

/**
 * 获取图片的真实尺寸（支持 PNG/JPEG/WebP/TIFF/GIF/SVG）
 * @param imagePath 图片文件路径
 * @returns { width: number, height: number } 图片宽度和高度
 */
async function getImageDimensions(imagePath: string): Promise<{ width: number; height: number }> {
  try {
    const metadata = await sharp(imagePath).metadata();

    if (!metadata.width || !metadata.height) {
      throw new Error('无法获取图片尺寸信息');
    }

    return {
      width: metadata.width,
      height: metadata.height,
    };
  } catch (error) {
    console.warn('[CommandBuilder] ⚠️ 无法读取图片尺寸:', error);
    return { width: 512, height: 512 }; // 默认值
  }
}

export interface InpaintParams extends Txt2ImgParams {
  inputImagePath: string;
  maskImagePath: string;
  denoisingStrength?: number;
}

/**
 * 视频生成参数
 */
export interface VideoGenParams {
  prompt: string;
  negativePrompt?: string;
  modelPath: string;
  outputDir: string;
  videoFrames?: number;
  fps?: number;
  endImagePath?: string;
  controlVideoPath?: string;
  steps?: number;
  cfgScale?: number;
  seed?: number;
  width?: number;
  height?: number;
  sampler?: string;
  separatedArchitecture?: boolean;
  vaePath?: string;
  taePath?: string; // TAE (TAESD) 路径
  llmPath?: string;
  // 视频生成专用参数
  moeBoundary?: number;  // Wan2.2 MoE 时间步边界
  vaceStrength?: number; // WAN VACE 强度
}

export interface UpscaleParams {
  inputImagePath: string;
  outputDir: string;
  upscaleFactor?: number;
  /** 是否启用实时预览 */
  enablePreview?: boolean;
  /** 预览方法：none, proj, tae, vae（默认：proj） */
  previewMethod?: 'none' | 'proj' | 'tae' | 'vae';
  /** 预览间隔步数 */
  previewInterval?: number;
  /** 预览文件路径（可选，默认使用输出目录） */
  previewPath?: string;
}

export class CommandBuilder {
  private executable: string;
  private args: string[] = [];

  constructor(executable: string = 'stable-diffusion') {
    this.executable = executable;
  }

  /**
   * 直接使用原始字符串
   */
  private wrapWithQuotes(str: string): string {
    return str;
  }

  /**
   * 构建 txt2img 命令
   */
  buildTxt2Img(params: Txt2ImgParams & { taskId: string }): string[] {
    this.args = [];

    // 启用详细输出
    this.addArg('-v');

    // 提示词（必需，添加引号）
    if (!params.prompt) {
      throw new Error('prompt 是必需参数');
    }
    this.addArg('--prompt', `${params.prompt}`);

    // 负向提示词（添加引号）
    if (params.negativePrompt) {
      this.addArg('-n', `${params.negativePrompt}`);
    }

    // 模型路径处理：检测是否是分离架构（txt2img）
    console.log('\n[CommandBuilder] 🔍 [txt2img] 检查分离架构参数:');
    console.log('  params.separatedArchitecture:', params.separatedArchitecture);
    console.log('  typeof params.separatedArchitecture:', typeof params.separatedArchitecture);
    console.log(
      '  params.separatedArchitecture !== false:',
      params.separatedArchitecture !== false,
    );

    const isSeparated = params.separatedArchitecture !== false; // 默认 true
    console.log('  ✅ isSeparated 计算结果:', isSeparated);
    console.log('========================================\n');

    if (isSeparated) {
      // 分离架构需要独立的组件
      if (!params.llmPath) {
        const errorMsg = `分离架构模型需要指定 LLM/Text Encoder 路径\n\n请在设置页面配置：\n1. 打开设置页面\n2. 找到 "LLM/Text Encoder 路径" 配置项\n3. 填写 Qwen3-4B-Instruct-2507-Q4_K_M.gguf 或其他兼容的 LLM 模型路径\n\n当前 modelPath: ${params.modelPath}`;
        console.error(`\n[CommandBuilder] ❌ ${errorMsg}\n`);
        throw new Error(errorMsg);
      }

      // 优先使用 TAE，如果没有则使用 VAE
      const decoderPath = params.taePath || params.vaePath;
      if (!decoderPath) {
        const errorMsg = `分离架构模型需要指定 TAE 或 VAE 路径\n\n请在设置页面配置：\n1. 打开设置页面\n2. 找到 "TAE 模型路径" 或 "VAE 模型路径" 配置项\n3. 填写 ae.safetensors、tae.safetensors 或 ae.sft 文件路径\n\n当前 modelPath: ${params.modelPath}`;
        console.error(`\n[CommandBuilder] ❌ ${errorMsg}\n`);
        throw new Error(errorMsg);
      }

      this.addArg('--diffusion-model', params.modelPath);
      this.addArg('--llm', params.llmPath);

      // 根据使用的是 TAE 还是 VAE 添加对应参数
      if (params.taePath) {
        this.addArg('--tae', params.taePath);
        console.log(`[CommandBuilder] 📝 使用 TAE 解码器: ${params.taePath}`);
      } else if (params.vaePath) {
        this.addArg('--vae', params.vaePath);
        console.log(`[CommandBuilder] 📝 使用 VAE 解码器: ${params.vaePath}`);
      }

      // 添加多文本编码器路径（如果提供）
      if (params.clipLPath) {
        console.log(`[CommandBuilder] 📝 添加 CLIP-L 路径: ${params.clipLPath}`);
        this.addArg('--clip-l', params.clipLPath);
      }
      if (params.clipGPath) {
        console.log(`[CommandBuilder] 📝 添加 CLIP-G 路径: ${params.clipGPath}`);
        this.addArg('--clip-g', params.clipGPath);
      }
      if (params.clipVisionPath) {
        console.log(`[CommandBuilder] 📝 添加 CLIP-Vision 路径: ${params.clipVisionPath}`);
        this.addArg('--clip-vision', params.clipVisionPath);
      }
      if (params.t5xxlPath) {
        console.log(`[CommandBuilder] 📝 添加 T5XXL 路径: ${params.t5xxlPath}`);
        this.addArg('--t5xxl', params.t5xxlPath);
      }
      if (params.llmVisionPath) {
        console.log(`[CommandBuilder] 📝 添加 LLM Vision 路径: ${params.llmVisionPath}`);
        this.addArg('--llm-vision', params.llmVisionPath);
      }
    } else {
      // 传统完整模型
      if (!params.modelPath) {
        throw new Error('modelPath 是必需参数');
      }
      this.addArg('--model', params.modelPath);
    }

    // 输出文件路径（包含 taskId）
    // SD-CPP 在 batch 模式下会覆盖同一个文件，需要使用占位符
    // 尝试使用 %d 占位符，SD-CPP 会自动替换为批次号 (0, 1, 2...)
    const outputFileName = `${params.taskId}_txt2img_%d.png`;
    const outputPath = path.join(params.outputDir, outputFileName);
    this.addArg('-o', outputPath);

    // 采样步数（默认 20）
    const steps = params.steps ?? 20;
    if (steps < 1 || steps > 150) {
      throw new Error('steps 必须在 1-150 之间');
    }
    this.addArg('--steps', String(steps));

    // CFG Scale（默认 7.0）
    const cfgScale = params.cfgScale ?? 7.0;
    if (cfgScale < 0 || cfgScale > 30) {
      throw new Error('cfgScale 必须在 0-30 之间');
    }
    this.addArg('--cfg-scale', String(cfgScale));

    // 随机种子（默认 -1 表示随机）
    this.addArg('--seed', String(params.seed ?? -1));

    // 图像尺寸
    const width = params.width ?? 512;
    const height = params.height ?? 512;
    if (width < 64 || width > 2048 || height < 64 || height > 2048) {
      throw new Error('宽高必须在 64-2048 之间');
    }
    this.addArg('-W', String(width));
    this.addArg('-H', String(height));

    // 采样器 - 需要映射前端格式到 sd-cli 格式
    if (params.sampler) {
      // 前端使用 dpm++_2m 格式，sd-cli 需要 dpm++2m 格式
      const samplerMap: Record<string, string> = {
        'dpm++_2m': 'dpm++2m',
        'dpm++_2s_a': 'dpm++2s_a',
        'dpm++_2m_sde': 'dpm++2m_sde',
        'dpm++_sde': 'dpm++sde',
      };
      const mappedSampler = samplerMap[params.sampler] || params.sampler;
      this.addArg('--sampling-method', mappedSampler);
    }

    // 批次设置
    if (params.batchCount && params.batchCount > 1) {
      this.addArg('-n', String(params.batchCount));
    }
    if (params.batchSize && params.batchSize > 1) {
      this.addArg('-b', String(params.batchSize));
    }

    // LoRA 配置
    console.log('\n========================================');
    console.log('[CommandBuilder] 🔧 检查 LoRA 参数:');
    console.log('========================================');
    console.log('params.loraModelDir:', params.loraModelDir);
    console.log('params.loraConfig:', JSON.stringify(params.loraConfig, null, 2));
    console.log('========================================\n');

    if (params.loraModelDir) {
      console.log(`  ✅ 添加 LoRA 模型目录：${params.loraModelDir}`);
      this.addArg('--lora-model-dir', params.loraModelDir);
    } else {
      console.warn('  ⚠️ params.loraModelDir 不存在或为空');
    }

    if (params.loraConfig && params.loraConfig.length > 0) {
      let enhancedPrompt = params.prompt;
      console.log('\n========================================');
      console.log('[CommandBuilder] 🔧 开始处理 LoRA 配置:');
      console.log('========================================');
      console.log('原始 prompt:', enhancedPrompt);

      for (const lora of params.loraConfig) {
        const loraName = basename(lora.modelPath, extname(lora.modelPath));
        const loraSyntax = `<lora:${loraName}:${lora.weight}>`;
        console.log(`  - 添加 LoRA: ${loraName} (权重：${lora.weight})`);
        console.log(`    语法：${loraSyntax}`);
        enhancedPrompt += ` ${loraSyntax}`;

        // ✅ 添加触发词到 prompt
        if (lora.trigger) {
          console.log(`  - 添加触发词：${lora.trigger}`);
          enhancedPrompt += `, ${lora.trigger}`;
        }
      }

      console.log('\n最终拼接的 prompt:', enhancedPrompt);
      console.log('========================================\n');

      // 更新 prompt 参数
      this.updateArg('--prompt', `${enhancedPrompt}`);
    }

    // ControlNet
    if (params.controlNet) {
      this.addArg('--control-image', params.controlNet.imagePath);
      this.addArg('--control-strength', String(params.controlNet.strength));
      if (params.controlNet.canny) {
        this.addArg('--canny');
      }
    }

    // 高级采样参数
    if (params.eta !== undefined && params.eta !== 0) {
      console.log(`[CommandBuilder] 🎯 设置 eta: ${params.eta}`);
      this.addArg('--eta', String(params.eta));
    }

    if (params.flowShift !== undefined) {
      console.log(`[CommandBuilder] 🎯 设置 flow-shift: ${params.flowShift}`);
      this.addArg('--flow-shift', String(params.flowShift));
    }

    if (params.timestepShift !== undefined) {
      console.log(`[CommandBuilder] 🎯 设置 timestep-shift: ${params.timestepShift}`);
      this.addArg('--timestep-shift', String(params.timestepShift));
    }

    if (params.sigmas) {
      console.log(`[CommandBuilder] 🎯 设置 sigmas: ${params.sigmas}`);
      this.addArg('--sigmas', params.sigmas);
    }

    if (params.clipSkip !== undefined && params.clipSkip !== -1) {
      console.log(`[CommandBuilder] 🎯 设置 clip-skip: ${params.clipSkip}`);
      this.addArg('--clip-skip', String(params.clipSkip));
    }

    // 调度器参数
    if (params.scheduler) {
      console.log(`[CommandBuilder] 🎯 设置调度器: ${params.scheduler}`);
      this.addArg('--scheduler', params.scheduler);
    }

    // SLG (Skip Layer Guidance) 参数
    if (params.slg && params.slg.scale > 0) {
      console.log(`[CommandBuilder] 🎯 启用 SLG:`);
      console.log(`  scale: ${params.slg.scale}`);
      console.log(`  skipLayerStart: ${params.slg.skipLayerStart}`);
      console.log(`  skipLayerEnd: ${params.slg.skipLayerEnd}`);
      console.log(`  skipLayers: ${params.slg.skipLayers}`);
      this.addArg('--slg-scale', String(params.slg.scale));
      this.addArg('--skip-layer-start', String(params.slg.skipLayerStart));
      this.addArg('--skip-layer-end', String(params.slg.skipLayerEnd));
      this.addArg('--skip-layers', params.slg.skipLayers);
    }

    // 实时预览功能
    if (params.enablePreview) {
      console.log('\n[CommandBuilder] 🖼️ [txt2img] 启用实时预览:');
      console.log('  previewMethod:', params.previewMethod || 'proj');
      console.log('  previewInterval:', params.previewInterval || 1);
      console.log('========================================\n');

      // 添加 --preview 参数，使用配置的预览方法（默认：proj）
      const previewMethod = params.previewMethod || 'proj';
      this.addArg('--preview', previewMethod);

      // 设置预览文件路径
      const previewPath =
        params.previewPath || path.join(params.outputDir, `${params.taskId}_preview.png`);
      this.addArg('--preview-path', previewPath);

      // 设置预览间隔
      const interval = params.previewInterval || 1;
      if (interval >= 1 && interval <= 100) {
        this.addArg('--preview-interval', String(interval));
      }
    }

    // PhotoMaker 参数
    if (params.photoMaker) {
      console.log('\n[CommandBuilder] 📸 [txt2img] 启用 PhotoMaker:');
      console.log('  modelPath:', params.photoMaker.modelPath);
      console.log('  idImagesDir:', params.photoMaker.idImagesDir);
      console.log('  styleStrength:', params.photoMaker.styleStrength);
      console.log('========================================\n');

      this.addArg('--photo-maker', params.photoMaker.modelPath);
      this.addArg('--pm-id-images-dir', params.photoMaker.idImagesDir);

      if (params.photoMaker.idEmbedPath) {
        this.addArg('--pm-id-embed-path', params.photoMaker.idEmbedPath);
      }

      this.addArg('--pm-style-strength', String(params.photoMaker.styleStrength));
    }

    // Reference Images (Flux Kontext) 参数
    if (params.referenceImages && params.referenceImages.length > 0) {
      console.log('\n[CommandBuilder] 🖼️ [txt2img] 添加参考图:');
      console.log('  数量:', params.referenceImages.length);
      console.log('  increaseRefIndex:', params.increaseRefIndex ?? true);
      console.log('========================================\n');

      params.referenceImages.forEach((ref, idx) => {
        const index = params.increaseRefIndex !== false ? idx + 1 : ref.index || idx;
        this.addArg('-r', `${index}:${ref.path}`);
        console.log(`  - 参考图 ${idx + 1}: index=${index}, path=${ref.path}`);
      });

      if (params.disableAutoResizeRefImage) {
        this.addArg('--disable-auto-resize-ref-image');
        console.log('  已禁用自动调整参考图大小');
      }
    }

    // High Noise 双阶段采样参数
    if (params.highNoiseConfig && params.highNoiseConfig.enabled) {
      console.log('\n[CommandBuilder] 🔊 [txt2img] 启用 High Noise 双阶段采样:');
      console.log('  highNoiseSteps:', params.highNoiseConfig.highNoiseSteps);
      console.log('  lowNoiseSteps:', params.highNoiseConfig.lowNoiseSteps);
      if (params.highNoiseConfig.highNoiseSeed !== undefined) {
        console.log('  highNoiseSeed:', params.highNoiseConfig.highNoiseSeed);
      }
      console.log('========================================\n');

      this.addArg('--high-noise', String(params.highNoiseConfig.highNoiseSteps));
      this.addArg('--low-noise', String(params.highNoiseConfig.lowNoiseSteps));

      if (params.highNoiseConfig.highNoiseSeed !== undefined) {
        this.addArg('--high-noise-seed', String(params.highNoiseConfig.highNoiseSeed));
      }

      // 新增 High Noise 子参数
      if (params.highNoiseConfig.highNoiseCfgScale !== undefined) {
        this.addArg('--high-noise-cfg-scale', String(params.highNoiseConfig.highNoiseCfgScale));
      }
      if (params.highNoiseConfig.highNoiseImgCfgScale !== undefined) {
        this.addArg(
          '--high-noise-img-cfg-scale',
          String(params.highNoiseConfig.highNoiseImgCfgScale),
        );
      }
      if (params.highNoiseConfig.highNoiseGuidance !== undefined) {
        this.addArg('--high-noise-guidance', String(params.highNoiseConfig.highNoiseGuidance));
      }
      if (
        params.highNoiseConfig.highNoiseSlgScale !== undefined &&
        params.highNoiseConfig.highNoiseSlgScale > 0
      ) {
        this.addArg('--high-noise-slg-scale', String(params.highNoiseConfig.highNoiseSlgScale));
      }
      if (params.highNoiseConfig.highNoiseSkipLayerStart !== undefined) {
        this.addArg(
          '--high-noise-skip-layer-start',
          String(params.highNoiseConfig.highNoiseSkipLayerStart),
        );
      }
      if (params.highNoiseConfig.highNoiseSkipLayerEnd !== undefined) {
        this.addArg(
          '--high-noise-skip-layer-end',
          String(params.highNoiseConfig.highNoiseSkipLayerEnd),
        );
      }
      if (params.highNoiseConfig.highNoiseEta !== undefined) {
        this.addArg('--high-noise-eta', String(params.highNoiseConfig.highNoiseEta));
      }
      if (params.highNoiseConfig.highNoiseSamplingMethod) {
        this.addArg('--high-noise-sampling-method', params.highNoiseConfig.highNoiseSamplingMethod);
      }
      if (params.highNoiseConfig.highNoiseSkipLayers) {
        this.addArg('--high-noise-skip-layers', params.highNoiseConfig.highNoiseSkipLayers);
      }
    }

    // Cache 缓存优化参数
    if (params.cacheMode && params.cacheMode !== 'disabled') {
      console.log('\n[CommandBuilder] 💾 [txt2img] 启用缓存优化:');
      console.log('  cacheMode:', params.cacheMode);
      if (params.cacheOption) {
        console.log('  cacheOption:', params.cacheOption);
      }
      if (params.scmMask) {
        console.log('  scmMask:', params.scmMask);
      }
      if (params.scmPolicy) {
        console.log('  scmPolicy:', params.scmPolicy);
      }
      console.log('========================================\n');

      this.addArg('--cache-mode', params.cacheMode);

      if (params.cacheOption) {
        this.addArg('--cache-option', params.cacheOption);
      }

      if (params.scmMask) {
        this.addArg('--scm-mask', params.scmMask);
      }

      if (params.scmPolicy) {
        this.addArg('--scm-policy', params.scmPolicy);
      }
    }

    // VAE Tiling 精细控制参数
    if (params.vaeTileSize) {
      console.log('\n[CommandBuilder] 🧩 [txt2img] 启用 VAE Tiling:');
      console.log('  tileSize:', params.vaeTileSize);
      console.log('  relativeTileSize:', params.vaeRelativeTileSize);
      console.log('  tileOverlap:', params.vaeTileOverlap);
      console.log('========================================\n');

      this.addArg('--vae-tiling');
      this.addArg('--vae-tile-size', params.vaeTileSize); // 修正参数名

      if (params.vaeRelativeTileSize) {
        this.addArg('--vae-relative-tile-size'); // 修正参数名
      }

      if (params.vaeTileOverlap !== undefined) {
        this.addArg('--vae-tile-overlap', String(params.vaeTileOverlap)); // 修正参数名
      }
    }

    // 性能优化参数
    if (params.offloadToCpu) {
      console.log('\n[CommandBuilder] 🧠 [txt2img] 启用 CPU Offload（卸载到CPU）:');
      console.log('========================================\n');
      this.addArg('--offload-to-cpu');
    }

    if (params.clipOnCpu) {
      console.log('\n[CommandBuilder] 🧠 [txt2img] CLIP 保持在 CPU（低显存模式）:');
      console.log('========================================\n');
      this.addArg('--clip-on-cpu');
    }

    if (params.vaeOnCpu) {
      console.log('\n[CommandBuilder] 🧠 [txt2img] VAE 保持在 CPU（低显存模式）:');
      console.log('========================================\n');
      this.addArg('--vae-on-cpu');
    }

    if (params.controlNetCpu) {
      console.log('\n[CommandBuilder] 🧠 [txt2img] ControlNet 保持在 CPU（低显存模式）:');
      console.log('========================================\n');
      this.addArg('--control-net-cpu');
    }

    if (params.mmap !== false) {
      // 默认启用
      console.log('\n[CommandBuilder] 💾 [txt2img] 启用 MMAP（内存映射）:');
      console.log('========================================\n');
      this.addArg('--mmap');
    }

    if (params.fa) {
      console.log('\n[CommandBuilder] ⚡ [txt2img] 启用 Flash Attention（快速注意力）:');
      console.log('========================================\n');
      this.addArg('--fa');
    }

    // 循环填充参数
    if (params.circular) {
      console.log('\n[CommandBuilder] 🔄 [txt2img] 启用循环填充（Circular Padding）:');
      console.log('========================================\n');
      this.addArg('--circular');
    }

    if (params.circularX) {
      console.log('\n[CommandBuilder] 🔄 [txt2img] 启用 X轴循环RoPE包裹:');
      console.log('========================================\n');
      this.addArg('--circularx');
    }

    if (params.circularY) {
      console.log('\n[CommandBuilder] 🔄 [txt2img] 启用 Y轴循环RoPE包裹:');
      console.log('========================================\n');
      this.addArg('--circulary');
    }

    // 输出序列控制
    if (params.outputBeginIdx !== undefined) {
      console.log('\n[CommandBuilder] 🔢 [txt2img] 设置输出序列起始索引:');
      console.log('  outputBeginIdx:', params.outputBeginIdx);
      console.log('========================================\n');
      this.addArg('--output-begin-idx', String(params.outputBeginIdx));
    }

    // Tensor 类型规则
    if (params.tensorTypeRules) {
      console.log('\n[CommandBuilder] 🔤 [txt2img] 设置 Tensor 类型规则:');
      console.log('  tensorTypeRules:', params.tensorTypeRules);
      console.log('========================================\n');
      this.addArg('--tensor-type-rules', params.tensorTypeRules);
    }

    if (params.weightType) {
      console.log('\n[CommandBuilder] 🔤 [txt2img] 设置全局权重类型:');
      console.log('  weightType:', params.weightType);
      console.log('========================================\n');
      this.addArg('--type', params.weightType);
    }

    // RNG 配置
    if (params.rng) {
      console.log('\n[CommandBuilder] 🎲 [txt2img] 设置主RNG:');
      console.log('  rng:', params.rng);
      console.log('========================================\n');
      this.addArg('--rng', params.rng);
    }

    if (params.samplerRng) {
      console.log('\n[CommandBuilder] 🎲 [txt2img] 设置采样器RNG:');
      console.log('  samplerRng:', params.samplerRng);
      console.log('========================================\n');
      this.addArg('--sampler-rng', params.samplerRng);
    }

    // Prediction Type Override
    if (params.predictionType) {
      console.log('\n[CommandBuilder] 🎯 [txt2img] 设置预测类型:');
      console.log('  predictionType:', params.predictionType);
      console.log('========================================\n');
      this.addArg('--prediction', params.predictionType);
    }

    // 预览增强选项
    if (params.taesdPreviewOnly) {
      console.log('\n[CommandBuilder] 🖼️ [txt2img] 启用 TAESD Preview Only:');
      console.log('========================================\n');
      this.addArg('--taesd-preview-only');
    }

    if (params.previewNoisy) {
      console.log('\n[CommandBuilder] 🖼️ [txt2img] 启用 Preview Noisy:');
      console.log('========================================\n');
      this.addArg('--preview-noisy');
    }

    // Flash Attention 变体
    if (params.diffusionFa) {
      console.log('\n[CommandBuilder] ⚡ [txt2img] 启用 Diffusion Flash Attention:');
      console.log('========================================\n');
      this.addArg('--diffusion-fa');
    }

    if (params.diffusionConvDirect) {
      console.log('\n[CommandBuilder] ⚡ [txt2img] 启用 Diffusion Conv Direct:');
      console.log('========================================\n');
      this.addArg('--diffusion-conv-direct');
    }

    if (params.vaeConvDirect) {
      console.log('\n[CommandBuilder] ⚡ [txt2img] 启用 VAE Conv Direct:');
      console.log('========================================\n');
      this.addArg('--vae-conv-direct');
    }

    // Chroma/Qwen 模型专用参数
    if (params.chromaT5MaskPad !== undefined) {
      console.log('\n[CommandBuilder] 🧬 [txt2img] 设置 Chroma T5 Mask Pad:');
      console.log('  chromaT5MaskPad:', params.chromaT5MaskPad);
      console.log('========================================\n');
      this.addArg('--chroma-t5-mask-pad', String(params.chromaT5MaskPad));
    }

    if (params.chromaDisableDitMask) {
      console.log('\n[CommandBuilder] 🧬 [txt2img] 禁用 Chroma DiT Mask:');
      console.log('========================================\n');
      this.addArg('--chroma-disable-dit-mask');
    }

    if (params.chromaEnableT5Mask) {
      console.log('\n[CommandBuilder] 🧬 [txt2img] 启用 Chroma T5 Mask:');
      console.log('========================================\n');
      this.addArg('--chroma-enable-t5-mask');
    }

    if (params.qwenImageZeroCondT) {
      console.log('\n[CommandBuilder] 🧬 [txt2img] 启用 Qwen Image Zero Cond T:');
      console.log('========================================\n');
      this.addArg('--qwen-image-zero-cond-t');
    }

    // LoRA 应用模式
    if (params.loraApplyMode && params.loraApplyMode !== 'auto') {
      console.log('\n[CommandBuilder] 🔧 [txt2img] 设置 LoRA 应用模式:');
      console.log('  loraApplyMode:', params.loraApplyMode);
      console.log('========================================\n');
      this.addArg('--lora-apply-mode', params.loraApplyMode);
    }

    // SDXL VAE 选项
    if (params.forceSdxlVaeConvScale) {
      console.log('\n[CommandBuilder] 🔧 [txt2img] 强制 SDXL VAE Conv Scale:');
      console.log('========================================\n');
      this.addArg('--force-sdxl-vae-conv-scale');
    }

    // 调试和日志参数
    if (params.color) {
      console.log('\n[CommandBuilder] 🎨 [txt2img] 启用彩色日志:');
      console.log('========================================\n');
      this.addArg('--color');
    }

    if (params.convertName) {
      console.log(`\n[CommandBuilder] 🔄 [txt2img] 设置转换名称: ${params.convertName}`);
      console.log('========================================\n');
      this.addArg('--convert-name', params.convertName);
    }

    return [this.executable, ...this.args];
  }

  /**
   * 构建 img2img 命令
   */
  buildImg2Img(
    params: Txt2ImgParams & {
      inputImagePath: string;
      denoisingStrength?: number;
      maskImagePath?: string; // 图像修复时使用
      taskId: string;
    },
  ): string[] {
    this.args = [];

    // 启用详细输出
    this.addArg('-v');

    // 输入图像（img2img 模式）
    if (!params.inputImagePath) {
      throw new Error('inputImagePath 是必需参数');
    }
    this.addArg('-i', params.inputImagePath); // input image

    // 蒙版图像（如果有）
    if (params.maskImagePath) {
      console.log('\n[CommandBuilder] 🎨 [img2img] 添加蒙版参数:');
      console.log('  maskImagePath:', params.maskImagePath);
      console.log('========================================\n');
      this.addArg('--mask', params.maskImagePath);
    }

    // 模型路径处理：检测是否是分离架构（img2img）
    console.log('\n[CommandBuilder] 🔍 [img2img] 检查分离架构参数:');
    console.log('  params.separatedArchitecture:', params.separatedArchitecture);
    console.log('  typeof params.separatedArchitecture:', typeof params.separatedArchitecture);
    console.log(
      '  params.separatedArchitecture !== false:',
      params.separatedArchitecture !== false,
    );

    const isSeparated = params.separatedArchitecture !== false; // 默认 true
    console.log('  ✅ isSeparated 计算结果:', isSeparated);
    console.log('========================================\n');

    if (isSeparated) {
      // 分离架构需要独立的组件
      if (!params.llmPath) {
        const errorMsg = `分离架构模型需要指定 LLM/Text Encoder 路径\n\n请在设置页面配置：\n1. 打开设置页面\n2. 找到 "LLM/Text Encoder 路径" 配置项\n3. 填写 Qwen3-4B-Instruct-2507-Q4_K_M.gguf 或其他兼容的 LLM 模型路径\n\n当前 modelPath: ${params.modelPath}`;
        console.error(`\n[CommandBuilder] ❌ ${errorMsg}\n`);
        throw new Error(errorMsg);
      }

      // 优先使用 TAE，如果没有则使用 VAE
      const decoderPath = params.taePath || params.vaePath;
      if (!decoderPath) {
        const errorMsg = `分离架构模型需要指定 TAE 或 VAE 路径\n\n请在设置页面配置：\n1. 打开设置页面\n2. 找到 "TAE 模型路径" 或 "VAE 模型路径" 配置项\n3. 填写 ae.safetensors、tae.safetensors 或 ae.sft 文件路径\n\n当前 modelPath: ${params.modelPath}`;
        console.error(`\n[CommandBuilder] ❌ ${errorMsg}\n`);
        throw new Error(errorMsg);
      }

      this.addArg('--diffusion-model', params.modelPath);
      this.addArg('--llm', params.llmPath);

      // 根据使用的是 TAE 还是 VAE 添加对应参数
      if (params.taePath) {
        this.addArg('--tae', params.taePath);
      } else if (params.vaePath) {
        this.addArg('--vae', params.vaePath);
      }
    } else {
      // 传统完整模型
      if (!params.modelPath) {
        throw new Error('modelPath 是必需参数');
      }
      this.addArg('--model', params.modelPath);
    }

    // 提示词（加双引号）
    if (!params.prompt) {
      throw new Error('prompt 是必需参数');
    }
    this.addArg('--prompt', `${params.prompt}`);

    // 负向提示词（加双引号）
    if (params.negativePrompt) {
      this.addArg('--negative-prompt', `"${params.negativePrompt}"`);
    }

    // 输出文件路径（包含 taskId）
    // SD-CPP 在 batch 模式下会覆盖同一个文件，需要使用占位符
    const outputFileName = `${params.taskId}_img2img_%d.png`;
    const outputPath = path.join(params.outputDir, outputFileName);
    this.addArg('-o', outputPath);

    // 去噪强度（默认 0.75）
    const strength = params.denoisingStrength ?? 0.75;
    if (strength < 0 || strength > 1) {
      throw new Error('denoisingStrength 必须在 0-1 之间');
    }
    this.addArg('--strength', String(strength));

    // 其他参数与 txt2img 相同
    this.addArg('--steps', String(params.steps ?? 20));
    this.addArg('--cfg-scale', String(params.cfgScale ?? 7.0));
    this.addArg('--seed', String(params.seed ?? -1));
    this.addArg('-W', String(params.width ?? 512));
    this.addArg('-H', String(params.height ?? 512));

    if (params.sampler) {
      // 前端使用 dpm++_2m 格式，sd-cli 需要 dpm++2m 格式
      const samplerMap: Record<string, string> = {
        'dpm++_2m': 'dpm++2m',
        'dpm++_2s_a': 'dpm++2s_a',
        'dpm++_2m_sde': 'dpm++2m_sde',
        'dpm++_sde': 'dpm++sde',
      };
      const mappedSampler = samplerMap[params.sampler] || params.sampler;
      this.addArg('--sampling-method', mappedSampler);
    }

    // ControlNet
    if (params.controlNet) {
      this.addArg('--control-image', params.controlNet.imagePath);
      this.addArg('--control-strength', String(params.controlNet.strength));
      if (params.controlNet.canny) {
        this.addArg('--canny');
      }
    }

    // 实时预览功能
    if (params.enablePreview) {
      console.log('\n[CommandBuilder] 🖼️ [img2img] 启用实时预览:');
      console.log('  previewMethod:', params.previewMethod || 'proj');
      console.log('  previewInterval:', params.previewInterval || 1);
      console.log('========================================\n');

      const previewMethod = params.previewMethod || 'proj';
      this.addArg('--preview', previewMethod);

      const previewPath =
        params.previewPath || path.join(params.outputDir, `${params.taskId}_preview.png`);
      this.addArg('--preview-path', previewPath);

      const interval = params.previewInterval || 1;
      if (interval >= 1 && interval <= 100) {
        this.addArg('--preview-interval', String(interval));
      }
    }

    // Cache 缓存优化参数
    if (params.cacheMode && params.cacheMode !== 'disabled') {
      console.log('\n[CommandBuilder] 💾 [img2img] 启用缓存优化:');
      console.log('  cacheMode:', params.cacheMode);
      if (params.cacheOption) {
        console.log('  cacheOption:', params.cacheOption);
      }
      if (params.scmMask) {
        console.log('  scmMask:', params.scmMask);
      }
      if (params.scmPolicy) {
        console.log('  scmPolicy:', params.scmPolicy);
      }
      console.log('========================================\n');

      this.addArg('--cache-mode', params.cacheMode);

      if (params.cacheOption) {
        this.addArg('--cache-option', params.cacheOption);
      }

      if (params.scmMask) {
        this.addArg('--scm-mask', params.scmMask);
      }

      if (params.scmPolicy) {
        this.addArg('--scm-policy', params.scmPolicy);
      }
    }

    return [this.executable, ...this.args];
  }

  /**
   * 构建 inpaint 命令
   */
  buildInpaint(params: InpaintParams & { taskId: string }): string[] {
    this.args = [];

    // 启用详细输出
    this.addArg('-v');

    // 输入图像（inpaint 模式）
    if (!params.inputImagePath) {
      throw new Error('inputImagePath 是必需参数');
    }
    this.addArg('-i', params.inputImagePath); // input image

    // 蒙版图像（如果有）
    if (params.maskImagePath) {
      console.log('\n[CommandBuilder] 🎨 [img2img] 添加蒙版参数:');
      console.log('  maskImagePath:', params.maskImagePath);
      console.log('========================================\n');
      this.addArg('--mask', params.maskImagePath);
    }

    // 模型路径处理：检测是否是分离架构（inpaint）
    console.log('\n[CommandBuilder] 🔍 [inpaint] 检查分离架构参数:');
    console.log('  params.separatedArchitecture:', params.separatedArchitecture);
    console.log('  typeof params.separatedArchitecture:', typeof params.separatedArchitecture);
    console.log(
      '  params.separatedArchitecture !== false:',
      params.separatedArchitecture !== false,
    );

    const isSeparated = params.separatedArchitecture !== false; // 默认 true
    console.log('  ✅ isSeparated 计算结果:', isSeparated);
    console.log('========================================\n');

    if (isSeparated) {
      // 分离架构需要独立的组件
      if (!params.llmPath) {
        const errorMsg = `分离架构模型需要指定 LLM/Text Encoder 路径\n\n请在设置页面配置：\n1. 打开设置页面\n2. 找到 "LLM/Text Encoder 路径" 配置项\n3. 填写 Qwen3-4B-Instruct-2507-Q4_K_M.gguf 或其他兼容的 LLM 模型路径\n\n当前 modelPath: ${params.modelPath}`;
        console.error(`\n[CommandBuilder] ❌ ${errorMsg}\n`);
        throw new Error(errorMsg);
      }

      // 优先使用 TAE，如果没有则使用 VAE
      const decoderPath = params.taePath || params.vaePath;
      if (!decoderPath) {
        const errorMsg = `分离架构模型需要指定 TAE 或 VAE 路径\n\n请在设置页面配置：\n1. 打开设置页面\n2. 找到 "TAE 模型路径" 或 "VAE 模型路径" 配置项\n3. 填写 ae.safetensors、tae.safetensors 或 ae.sft 文件路径\n\n当前 modelPath: ${params.modelPath}`;
        console.error(`\n[CommandBuilder] ❌ ${errorMsg}\n`);
        throw new Error(errorMsg);
      }

      this.addArg('--diffusion-model', params.modelPath);
      this.addArg('--llm', params.llmPath);

      // 根据使用的是 TAE 还是 VAE 添加对应参数
      if (params.taePath) {
        this.addArg('--tae', params.taePath);
      } else if (params.vaePath) {
        this.addArg('--vae', params.vaePath);
      }
    } else {
      // 传统完整模型
      if (!params.modelPath) {
        throw new Error('modelPath 是必需参数');
      }
      this.addArg('--model', params.modelPath);
    }

    // 提示词（加双引号）
    if (!params.prompt) {
      throw new Error('prompt 是必需参数');
    }
    this.addArg('--prompt', `${params.prompt}`);

    // 负向提示词（加双引号）
    if (params.negativePrompt) {
      this.addArg('--negative-prompt', `"${params.negativePrompt}"`);
    }

    // 输出文件路径（包含 taskId）
    // SD-CPP 在 batch 模式下会覆盖同一个文件，需要使用占位符
    const outputFileName = `${params.taskId}_inpaint_%d.png`;
    const outputPath = path.join(params.outputDir, outputFileName);
    this.addArg('-o', outputPath);

    // 去噪强度（默认 0.75）
    const strength = params.denoisingStrength ?? 0.75;
    if (strength < 0 || strength > 1) {
      throw new Error('denoisingStrength 必须在 0-1 之间');
    }
    this.addArg('--strength', String(strength));

    // 其他参数与 txt2img 相同
    this.addArg('--steps', String(params.steps ?? 20));
    this.addArg('--cfg-scale', String(params.cfgScale ?? 7.0));
    this.addArg('--seed', String(params.seed ?? -1));
    this.addArg('-W', String(params.width ?? 512));
    this.addArg('-H', String(params.height ?? 512));

    if (params.sampler) {
      // 前端使用 dpm++_2m 格式，sd-cli 需要 dpm++2m 格式
      const samplerMap: Record<string, string> = {
        'dpm++_2m': 'dpm++2m',
        'dpm++_2s_a': 'dpm++2s_a',
        'dpm++_2m_sde': 'dpm++2m_sde',
        'dpm++_sde': 'dpm++sde',
      };
      const mappedSampler = samplerMap[params.sampler] || params.sampler;
      this.addArg('--sampling-method', mappedSampler);
    }

    // ControlNet
    if (params.controlNet) {
      this.addArg('--control-image', params.controlNet.imagePath);
      this.addArg('--control-strength', String(params.controlNet.strength));
      if (params.controlNet.canny) {
        this.addArg('--canny');
      }
    }

    // 实时预览功能
    if (params.enablePreview) {
      console.log('\n[CommandBuilder] 🖼️ [inpaint] 启用实时预览:');
      console.log('  previewMethod:', params.previewMethod || 'proj');
      console.log('  previewInterval:', params.previewInterval || 1);
      console.log('========================================\n');

      const previewMethod = params.previewMethod || 'proj';
      this.addArg('--preview', previewMethod);

      const previewPath =
        params.previewPath || path.join(params.outputDir, `${params.taskId}_preview.png`);
      this.addArg('--preview-path', previewPath);

      const interval = params.previewInterval || 1;
      if (interval >= 1 && interval <= 100) {
        this.addArg('--preview-interval', String(interval));
      }
    }

    // Cache 缓存优化参数
    if (params.cacheMode && params.cacheMode !== 'disabled') {
      console.log('\n[CommandBuilder] 💾 [inpaint] 启用缓存优化:');
      console.log('  cacheMode:', params.cacheMode);
      if (params.cacheOption) {
        console.log('  cacheOption:', params.cacheOption);
      }
      if (params.scmMask) {
        console.log('  scmMask:', params.scmMask);
      }
      if (params.scmPolicy) {
        console.log('  scmPolicy:', params.scmPolicy);
      }
      console.log('========================================\n');

      this.addArg('--cache-mode', params.cacheMode);

      if (params.cacheOption) {
        this.addArg('--cache-option', params.cacheOption);
      }

      if (params.scmMask) {
        this.addArg('--scm-mask', params.scmMask);
      }

      if (params.scmPolicy) {
        this.addArg('--scm-policy', params.scmPolicy);
      }
    }

    return [this.executable, ...this.args];
  }

  /**
   * 构建视频生成命令
   */
  buildVideoGen(params: VideoGenParams & { taskId: string }): string[] {
    this.args = [];

    // 启用详细输出
    this.addArg('-v');

    // 模式：vid_gen
    this.addArg('-M', 'vid_gen');

    // 分离架构支持
    const isSeparated = params.separatedArchitecture !== false;
    if (isSeparated) {
      if (!params.llmPath || !params.vaePath) {
        throw new Error(
          '分离架构模型需要指定 LLM/Text Encoder 和 VAE 路径\n' +
            '请在设置页面配置：\n' +
            '1. 打开设置页面\n' +
            '2. 找到 "LLM/Text Encoder 路径" 和 "VAE 模型目录" 配置项\n' +
            '3. 填写相应的模型路径',
        );
      }
      this.addArg('--diffusion-model', params.modelPath);
      this.addArg('--clip-l', params.llmPath);
      this.addArg('--vae', params.vaePath);
    } else {
      this.addArg('-m', params.modelPath);
    }

    // 提示词
    this.addArg('--prompt', params.prompt);
    if (params.negativePrompt) {
      this.addArg('--negative-prompt', params.negativePrompt);
    }

    // 视频参数
    if (params.videoFrames) {
      this.addArg('--video-frames', String(params.videoFrames));
    }
    if (params.fps) {
      this.addArg('--fps', String(params.fps));
    }
    if (params.endImagePath) {
      this.addArg('--end-img', params.endImagePath);
    }
    if (params.controlVideoPath) {
      this.addArg('--control-video', params.controlVideoPath);
    }

    // 输出目录
    this.addArg('-o', path.join(params.outputDir, `video_${params.taskId}_frame_`));

    // 采样步数
    if (params.steps) {
      this.addArg('--steps', String(params.steps));
    }

    // CFG Scale
    if (params.cfgScale) {
      this.addArg('--cfg-scale', String(params.cfgScale));
    }

    // 种子
    if (params.seed && params.seed !== -1) {
      this.addArg('--seed', String(params.seed));
    }

    // 图像尺寸
    if (params.width) {
      this.addArg('-W', String(params.width));
    }
    if (params.height) {
      this.addArg('-H', String(params.height));
    }

    // 采样器
    if (params.sampler) {
      this.addArg('--sample-method', params.sampler);
    }

    // 视频生成专用参数
    if (params.moeBoundary !== undefined) {
      console.log(`[CommandBuilder] 🎬 [video] 设置 MoE Boundary: ${params.moeBoundary}`);
      this.addArg('--moe-boundary', String(params.moeBoundary));
    }
    if (params.vaceStrength !== undefined) {
      console.log(`[CommandBuilder] 🎬 [video] 设置 VACE Strength: ${params.vaceStrength}`);
      this.addArg('--vace-strength', String(params.vaceStrength));
    }

    return [this.executable, ...this.args];
  }

  /**
   * 构建 upscale 命令
   */
  async buildUpscale(params: UpscaleParams & { taskId: string }): Promise<string[]> {
    this.args = [];

    // 启用详细输出
    this.addArg('-v');

    // 超分辨率模式（使用 -M upscale 而非 --upscale）
    this.addArg('-M', 'upscale');

    // 输入图像
    if (!params.inputImagePath) {
      throw new Error('inputImagePath 是必需参数');
    }
    this.addArg('-i', params.inputImagePath);

    // 获取输入图片的真实尺寸
    const dimensions = await getImageDimensions(params.inputImagePath);
    const imageWidth = dimensions.width;
    const imageHeight = dimensions.height;
    console.log(`[CommandBuilder] 📐 输入图片尺寸: ${imageWidth}x${imageHeight}`);

    // 获取放大因子（用于日志显示）
    const factor = params.upscaleFactor ?? 4;

    // 添加 -W 和 -H 参数（使用原始尺寸，程序内部会自动根据放大因子计算）
    this.addArg('-W', String(imageWidth));
    this.addArg('-H', String(imageHeight));
    console.log(`[CommandBuilder] 📏 使用原始尺寸: ${imageWidth}x${imageHeight} (放大 ${factor}x)`);

    // 输出文件路径（包含 taskId）
    const outputFileName = `${params.taskId}_upscaled_%d.png`;
    const outputPath = path.join(params.outputDir, outputFileName);
    this.addArg('-o', outputPath);

    // 超分模型路径（如果提供）
    if (params.upscaleModelPath) {
      console.log(`[CommandBuilder] 🎯 使用超分模型: ${params.upscaleModelPath}`);
      this.addArg('--upscale-model', params.upscaleModelPath);
    } else {
      console.warn('[CommandBuilder] ⚠️ 未指定超分模型路径，使用默认模型');
    }

    // ✅ 新增：upscale-repeats 参数
    const repeats = params.upscaleRepeats ?? 1;
    if (repeats !== 1) {
      console.log(`[CommandBuilder] 🔁 设置重复次数: ${repeats}`);
      this.addArg('--upscale-repeats', String(repeats));
    }

    // ✅ 新增：upscale-tile-size 参数
    const tileSize = params.upscaleTileSize ?? 128;
    if (tileSize !== 128) {
      console.log(`[CommandBuilder] 📦 设置 tile 大小: ${tileSize}`);
      this.addArg('--upscale-tile-size', String(tileSize));
    }

    // 禁用自动调整参考图像大小
    this.addArg('--disable-auto-resize-ref-image');

    // 实时预览功能（虽然 upscale 通常不需要，但为了完整性保留）
    if (params.enablePreview) {
      console.log('\n[CommandBuilder] 🖼️ [upscale] 启用实时预览:');
      console.log('  previewMethod:', params.previewMethod || 'proj');
      console.log('  previewInterval:', params.previewInterval || 1);
      console.log('========================================\n');

      const previewMethod = params.previewMethod || 'proj';
      this.addArg('--preview', previewMethod);

      const previewPath =
        params.previewPath || path.join(params.outputDir, `${params.taskId}_preview.png`);
      this.addArg('--preview-path', previewPath);

      const interval = params.previewInterval || 1;
      if (interval >= 1 && interval <= 100) {
        this.addArg('--preview-interval', String(interval));
      }
    }

    return [this.executable, ...this.args];
  }

  /**
   * 获取最后构建的命令
   */
  getLastCommand(): string[] {
    return [...this.args];
  }

  /**
   * 将命令格式化为字符串（用于日志）
   */
  static formatCommand(args: string[]): string {
    return args
      .map((arg) => {
        // 如果参数包含空格，用引号包围
        if (arg.includes(' ') || arg.includes('"')) {
          return `"${arg.replace(/"/g, '\\"')}"`;
        }
        return arg;
      })
      .join(' ');
  }

  /**
   * 添加参数（辅助方法）
   */
  private addArg(...args: string[]): void {
    for (const arg of args) {
      this.args.push(arg);
    }
  }

  /**
   * 更新参数值（辅助方法）
   */
  private updateArg(flag: string, value: string): void {
    const index = this.args.indexOf(flag);
    if (index !== -1 && index + 1 < this.args.length) {
      this.args[index + 1] = value;
    } else {
      this.addArg(flag, value);
    }
  }

  /**
   * 构建 convert 命令
   */
  buildConvert(params: ConvertParams): string[] {
    this.args = [];

    // 启用详细输出
    this.addArg('-v');

    // 设置模式为 convert
    this.addArg('-M', 'convert');

    // 输入模型路径
    this.addArg('-m', params.modelPath);

    // 权重类型
    if (params.weightType) {
      console.log(`\n[CommandBuilder] 🎨 [convert] 设置权重类型: ${params.weightType}`);
      console.log('========================================\n');
      this.addArg('--type', params.weightType);
    }

    // Tensor 类型规则
    if (params.tensorTypeRules) {
      console.log(`\n[CommandBuilder] 🎨 [convert] 设置 Tensor 规则: ${params.tensorTypeRules}`);
      console.log('========================================\n');
      this.addArg('--tensor-type-rules', params.tensorTypeRules);
    }

    // 转换名称过滤
    if (params.convertName) {
      console.log(`\n[CommandBuilder] 🔄 [convert] 设置转换名称: ${params.convertName}`);
      console.log('========================================\n');
      this.addArg('--convert-name', params.convertName);
    }

    // 输出路径
    const outputPath = params.outputFileName
      ? path.join(params.outputDir, params.outputFileName)
      : params.modelPath.replace(/\.gguf$/i, '_quantized.gguf');
    
    console.log(`\n[CommandBuilder] 💾 [convert] 输出路径: ${outputPath}`);
    console.log('========================================\n');
    this.addArg('-o', outputPath);

    return [this.executable, ...this.args];
  }

  /**
   * 验证参数
   */
  static validateParams(params: Partial<Txt2ImgParams>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!params.modelPath) {
      errors.push('缺少 modelPath');
    }

    if (!params.prompt) {
      errors.push('缺少 prompt');
    }

    if (params.steps !== undefined && (params.steps < 1 || params.steps > 150)) {
      errors.push('steps 必须在 1-150 之间');
    }

    if (params.cfgScale !== undefined && (params.cfgScale < 0 || params.cfgScale > 30)) {
      errors.push('cfgScale 必须在 0-30 之间');
    }

    if (params.width !== undefined && (params.width < 64 || params.width > 2048)) {
      errors.push('width 必须在 64-2048 之间');
    }

    if (params.height !== undefined && (params.height < 64 || params.height > 2048)) {
      errors.push('height 必须在 64-2048 之间');
    }

    if (params.batchCount !== undefined && params.batchCount < 1) {
      errors.push('batchCount 必须大于 0');
    }

    if (params.batchSize !== undefined && params.batchSize < 1) {
      errors.push('batchSize 必须大于 0');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

export default CommandBuilder;
