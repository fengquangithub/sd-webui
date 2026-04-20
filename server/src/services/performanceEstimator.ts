import { db } from '../db/database';
import { queueTasks, models, loraModels, controlNetModels, photoMakerModels } from '../db/schema';
import { eq, desc, and, gte } from 'drizzle-orm';
import * as nodeOs from 'os';

/**
 * 性能预估结果接口
 */
export interface PerformanceEstimate {
  // 时间预估(秒)
  estimatedTime: {
    min: number; // 最小值
    max: number; // 最大值
    average: number; // 平均值
    confidence: 'low' | 'medium' | 'high'; // 置信度
  };
  
  // 内存预估(GB)
  estimatedMemory: {
    required: number; // 需要的内存
    available: number; // 系统可用内存
    total: number; // 系统总内存
    usagePercent: number; // 预估使用后占总内存的百分比
    status: 'safe' | 'warning' | 'danger'; // 状态
  };
  
  // 优化建议
  suggestions: string[];
}

/**
 * 预估请求参数
 */
export interface EstimateRequest {
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video';
  modelPath?: string;
  steps?: number;          // 扩散模型步数（超分模式不需要）
  width?: number;          // 输出宽度（超分模式使用 inputWidth）
  height?: number;         // 输出高度（超分模式使用 inputHeight）
  batchSize?: number;
  batchCount?: number;
  denoisingStrength?: number; // img2img/inpaint
  sampler?: string; // 采样器名称
  cfgScale?: number; // CFG Scale
  
  // 视频生成专属参数
  videoFrames?: number; // 视频帧数
  fps?: number; // 帧率
  
  // LoRA 配置
  loraConfig?: Array<{
    modelPath: string;
    weight?: number;
    fileSize?: number; // 字节
  }>;
  
  // ControlNet 配置
  controlNet?: {
    modelPath: string;
    strength: number;
    canny?: boolean;
    fileSize?: number; // 字节
  };
  
  // PhotoMaker 配置
  photoMaker?: {
    modelPath: string;
    idImagesDir: string;
    styleStrength?: number;
    fileSize?: number; // 字节
  };
  
  // 分离架构模型路径
  vaePath?: string;
  llmPath?: string;
  separatedArchitecture?: boolean;
  
  // 性能优化参数
  performanceOptimization?: {
    offloadToCpu?: boolean;      // CPU Offload - 会降低速度
    fa?: boolean;                // Flash Attention - 加速
    diffusionFa?: boolean;       // Diffusion Flash Attention - 加速
    diffusionConvDirect?: boolean; // Diffusion 直接卷积 - 加速
    vaeConvDirect?: boolean;     // VAE 直接卷积 - 加速
    clipOnCpu?: boolean;         // CLIP 保持在 CPU - 会降低速度
    vaeOnCpu?: boolean;          // VAE 保持在 CPU - 会降低速度
    controlNetCpu?: boolean;     // ControlNet 保持在 CPU - 会降低速度
    cacheMode?: string;          // 缓存模式 - 加速
  };
  
  // === 超分辨率专用参数 ===
  inputWidth?: number;       // 输入图像宽度
  inputHeight?: number;      // 输入图像高度
  scaleFactor?: number;      // 放大倍数 (2 或 4)
  upscaleRepeats?: number;   // ESRGAN 上采样重复次数
  upscaleTileSize?: number;  // Tile 大小（用于分块处理）
  modelFileSize?: number;    // 模型文件大小（字节），优先于 modelPath 查询
}

/**
 * 模型复杂度系数
 */
const MODEL_COMPLEXITY: Record<string, number> = {
  'sd1': 1.0,
  'sd2': 1.2,
  'sdxl': 1.8,
  'flux': 2.5,
  'wan': 3.0,
  'default': 1.5,
};

/**
 * 性能预估服务
 */
export class PerformanceEstimator {
  /**
   * 估算任务执行时间和内存占用
   */
  async estimate(request: EstimateRequest): Promise<PerformanceEstimate> {
    try {
      // 并行获取历史数据和系统信息
      // 超分模式使用自己的历史数据，其他模式使用 txt2img 的历史数据作为基准
      const historicalMode = request.mode === 'upscale' ? 'upscale' : 'txt2img';
      
      const [historicalData, systemInfo, modelInfo] = await Promise.all([
        this.getHistoricalData(historicalMode, request.modelPath),
        this.getSystemInfo(),
        this.getModelInfo(request.modelPath, request.modelFileSize),
      ]);

      // 计算时间预估
      const timeEstimate = await this.calculateTimeEstimate(request, historicalData, modelInfo);
      
      // 计算内存预估 (现在是异步的)
      const memoryEstimate = await this.calculateMemoryEstimate(request, systemInfo, modelInfo);
      
      // 生成优化建议
      const suggestions = this.generateSuggestions(request, timeEstimate, memoryEstimate);

      return {
        estimatedTime: timeEstimate,
        estimatedMemory: memoryEstimate,
        suggestions,
      };
    } catch (error) {
      console.error('[PerformanceEstimator] 预估失败:', error);
      // 返回保守估计
      return this.getConservativeEstimate(request);
    }
  }

  /**
   * 获取历史任务数据
   * 返回归一化的"每步时间"数据，避免不同步数导致的预估偏差
   */
  private async getHistoricalData(mode: string, modelPath?: string) {
    try {
      // 查询最近100个已完成的任务
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const conditions = [
        eq(queueTasks.status, 'completed'),
        gte(queueTasks.completedAt, thirtyDaysAgo.toISOString()),
      ];

      if (mode) {
        conditions.push(eq(queueTasks.mode, mode as any));
      }

      const tasks = await db.query.queueTasks.findMany({
        where: and(...conditions),
        orderBy: [desc(queueTasks.completedAt)],
        limit: 100,
      });

      // 过滤出有生成时间的任务，并解析步数
      const validTasks = tasks.filter((t) => t.generationTime && t.generationTime > 0);

      // 按模型分组统计，计算"每步时间"
      const byModel: Record<string, number[]> = {};
      const allTimesPerStep: number[] = [];

      validTasks.forEach((task) => {
        if (!task.generationTime) return;

        // 从 parameters JSON 字段解析步数
        let steps = 20; // 默认 20 步
        try {
          if (task.parameters) {
            const params = JSON.parse(task.parameters);
            steps = params.steps || 20;
          }
        } catch (e) {
          // 解析失败，使用默认值
        }

        // 计算每步时间（毫秒/步）
        const timePerStep = task.generationTime / steps;
        allTimesPerStep.push(timePerStep);

        if (task.modelPath) {
          if (!byModel[task.modelPath]) {
            byModel[task.modelPath] = [];
          }
          byModel[task.modelPath]!.push(timePerStep);
        }
      });

      console.log(`[PerformanceEstimator] 📊 历史数据统计 (${mode}):`);
      console.log(`  - 有效任务数: ${validTasks.length}`);
      if (allTimesPerStep.length > 0) {
        const avgPerStep = allTimesPerStep.reduce((a, b) => a + b, 0) / allTimesPerStep.length;
        console.log(`  - 平均每步时间: ${(avgPerStep / 1000).toFixed(2)}s`);
      }

      return {
        allTimesPerStep,
        byModel,
        count: validTasks.length,
      };
    } catch (error) {
      console.error('[PerformanceEstimator] 获取历史数据失败:', error);
      return { allTimesPerStep: [], byModel: {}, count: 0 };
    }
  }

  /**
   * 获取系统信息
   */
  private async getSystemInfo() {
    try {
      const totalMem = nodeOs.totalmem();
      const freeMem = nodeOs.freemem();
      const usedMem = totalMem - freeMem;

      // macOS 特有:获取更准确的可用内存
      let availableMem = freeMem;
      try {
        const result = nodeOs.platform() === 'darwin' 
          ? await this.getMacOSAvailableMemory()
          : freeMem;
        availableMem = result;
      } catch (e) {
        // 降级使用 freeMem
      }

      return {
        total: totalMem / (1024 * 1024 * 1024), // GB
        used: usedMem / (1024 * 1024 * 1024),
        free: freeMem / (1024 * 1024 * 1024),
        available: availableMem / (1024 * 1024 * 1024),
        usage: (usedMem / totalMem) * 100,
      };
    } catch (error) {
      console.error('[PerformanceEstimator] 获取系统信息失败:', error);
      return {
        total: 16,
        used: 8,
        free: 8,
        available: 8,
        usage: 50,
      };
    }
  }

  /**
   * 获取 macOS 可用内存(更准确)
   * 使用 vm_stat 获取真实的可用内存（包括可回收的文件缓存）
   */
  private async getMacOSAvailableMemory(): Promise<number> {
    try {
      // 获取页面大小
      const pageSizeResult = Bun.spawnSync(['vm_stat']);
      if (pageSizeResult.exitCode !== 0) {
        return nodeOs.freemem();
      }
      
      const vmStatOutput = new TextDecoder().decode(pageSizeResult.stdout);
      
      // 解析页面大小（Apple Silicon 通常是 16384 字节）
      const pageSizeMatch = vmStatOutput.match(/page size of\s+(\d+)\s+bytes/i);
      const pageSize = pageSizeMatch && pageSizeMatch[1] ? parseInt(pageSizeMatch[1]) : 16384;
      
      // 解析各种页面计数（数字后面有句点）
      const parsePages = (regex: RegExp): number => {
        const match = vmStatOutput.match(regex);
        if (match && match[1]) {
          // 移除数字中的逗号和句点
          const numStr = match[1].replace(/[,.]/g, '');
          return parseInt(numStr) || 0;
        }
        return 0;
      };
      
      const freePages = parsePages(/Pages free:\s+([\d,]+)\./);
      const activePages = parsePages(/Pages active:\s+([\d,]+)\./);
      const inactivePages = parsePages(/Pages inactive:\s+([\d,]+)\./);
      const speculativePages = parsePages(/Pages speculative:\s+([\d,]+)\./);
      const wiredPages = parsePages(/Pages wired down:\s+([\d,]+)\./);
      const compressorPages = parsePages(/Pages occupied by compressor:\s+([\d,]+)\./);
      const fileBackedPages = parsePages(/File-backed pages:\s+([\d,]+)\./);
      
      // macOS 可用内存计算：总内存 - App正在使用（Active）- 系统锁定（Wired）
      // 这样包含了所有可回收的内存（Inactive、Compressor、File-backed等）
      const totalMemResult = Bun.spawnSync(['sysctl', 'hw.memsize']);
      let totalMemBytes = 16 * 1024 * 1024 * 1024; // 默认 16GB
      if (totalMemResult.exitCode === 0) {
        const totalMemStr = new TextDecoder().decode(totalMemResult.stdout);
        const totalMemMatch = totalMemStr.match(/:\s*(\d+)/);
        if (totalMemMatch && totalMemMatch[1]) {
          totalMemBytes = parseInt(totalMemMatch[1]);
        }
      }
      
      const totalMemPages = totalMemBytes / pageSize;
      const usedPages = activePages + wiredPages; // App + 系统锁定
      const availablePages = Math.max(0, totalMemPages - usedPages);
      const availableBytes = availablePages * pageSize;
      
      // 如果解析失败，降级使用 freemem
      if (availableBytes === 0 || availablePages === 0) {
        return nodeOs.freemem();
      }
      
      console.log(`[PerformanceEstimator] macOS内存计算: 总${(totalMemBytes/1024/1024/1024).toFixed(2)}GB, 已用${(usedPages*pageSize/1024/1024/1024).toFixed(2)}GB, 可用${(availableBytes/1024/1024/1024).toFixed(2)}GB`);
      
      return availableBytes;
    } catch (error) {
      console.error('[PerformanceEstimator] macOS内存计算失败:', error);
      return nodeOs.freemem();
    }
  }

  /**
   * 获取模型信息
   */
  private async getModelInfo(modelPath?: string, modelFileSize?: number) {
    // 优先使用前端传来的 modelFileSize
    if (modelFileSize) {
      return {
        fileSize: modelFileSize,
        type: 'upscale',
        complexityFactor: 1.0,
      };
    }

    if (!modelPath) {
      return {
        fileSize: 2 * 1024 * 1024 * 1024, // 默认 2GB
        type: 'default',
        complexityFactor: 1.5,
      };
    }

    try {
      const modelList = await db.query.models.findMany({
        where: eq(models.path, modelPath),
      });

      if (modelList.length > 0) {
        const model = modelList[0];
        const fileSize = model?.fileSize || 2 * 1024 * 1024 * 1024;
        
        // 根据模型名称判断类型
        const modelName = model?.name?.toLowerCase() || '';
        let type = 'default';
        let complexityFactor = 1.5;

        if (modelName.includes('qwen')) {
          type = 'qwen';
          complexityFactor = 4.5; // Qwen 系列是 LLM 图像编辑模型，非常耗时
        } else if (modelName.includes('flux')) {
          type = 'flux';
          complexityFactor = 2.5;
        } else if (modelName.includes('xl') || modelName.includes('sdxl')) {
          type = 'sdxl';
          complexityFactor = 1.8;
        } else if (modelName.includes('wan')) {
          type = 'wan';
          complexityFactor = 3.0;
        } else if (modelName.includes('sd2') || modelName.includes('stable-diffusion-2')) {
          type = 'sd2';
          complexityFactor = 1.2;
        } else if (modelName.includes('sd1') || modelName.includes('stable-diffusion')) {
          type = 'sd1';
          complexityFactor = 1.0;
        }

        return {
          fileSize,
          type,
          complexityFactor,
        };
      }
    } catch (error) {
      console.error('[PerformanceEstimator] 获取模型信息失败:', error);
    }

    // 默认值
    return {
      fileSize: 2 * 1024 * 1024 * 1024,
      type: 'default',
      complexityFactor: 1.5,
    };
  }

  /**
   * 计算时间预估
   */
  private async calculateTimeEstimate(
    request: EstimateRequest,
    historicalData: { allTimesPerStep: number[]; byModel: Record<string, number[]>; count: number },
    modelInfo: { fileSize: number; type: string; complexityFactor: number }
  ) {
    // === 超分辨率模式专用计算 ===
    if (request.mode === 'upscale') {
      return this.calculateUpscaleTimeEstimate(request, historicalData, modelInfo);
    }

    const baseSteps = 20;
    const baseResolution = 512 * 512;
    const currentResolution = (request.width || 512) * (request.height || 512);

    // 基础时间:从历史数据获取（现在是“每步时间”，单位毫秒/步）
    let baseTimePerStepMs = 0;
    let useHistoricalData = false;
    
    if (request.modelPath && historicalData.byModel[request.modelPath]) {
      // 使用该模型的历史平均每步时间
      const times = historicalData.byModel[request.modelPath];
      if (times && times.length > 0) {
        baseTimePerStepMs = times.reduce((sum, t) => sum + t, 0) / times.length;
        useHistoricalData = true;
      }
    } else if (historicalData.allTimesPerStep.length > 0) {
      // 使用所有任务的平均每步时间
      baseTimePerStepMs = historicalData.allTimesPerStep.reduce((sum, t) => sum + t, 0) / historicalData.allTimesPerStep.length;
      useHistoricalData = true;
    }

    // 如果没有历史数据,使用保守估计
    if (!useHistoricalData) {
      // 基于模型类型给出合理默认值（秒）- 基于20步的基准
      const defaultTimes: Record<string, number> = {
        'sd1': 15,
        'sd2': 18,
        'sdxl': 40,
        'flux': 60,
        'wan': 90,
        'default': 30,
      };
      // 转换为每步时间（毫秒）
      const defaultTotalSeconds = defaultTimes[modelInfo.type] || 30;
      baseTimePerStepMs = (defaultTotalSeconds / baseSteps) * 1000;
    }

    // 计算调整因子
    // 分辨率因子：使用平方根关系更准确（受内存带宽限制）
    const resolutionFactor = Math.sqrt(currentResolution / baseResolution);
    
    // Batch 影响
    const batchFactor = (request.batchCount || 1) * (request.batchSize || 1);

    // 模型加载时间（首次加载需要额外时间，基于文件大小估算）
    const modelLoadTimeSeconds = (modelInfo.fileSize / (1024 * 1024 * 1024)) * 15; // 每GB约15秒

    // === 模式差异化计算 ===
    // 核心思想：图生图和文生图的扩散采样过程完全相同，唯一区别是图生图需要额外编码输入图
    
    // === 采样器速度系数 ===
    // 不同采样器的计算复杂度差异很大
    const samplerCoefficient: Record<string, number> = {
      // 一阶采样器 - 最快
      'euler': 1.0,
      'euler_ancestral': 1.05, // 5% 额外开销
      'heun': 1.8, // 二阶采样器，约慢 80%
      'dpm2': 1.8,
      'dpm2_ancestral': 1.85,
      
      // 多步采样器 - 中等速度
      'lms': 1.1,
      'dpm_fast': 1.15,
      'dpm_adaptive': 1.2,
      
      // DPM++ 系列 - 较高质量，稍慢
      'dpmpp_2s_ancestral': 1.4, // 二阶采样器
      'dpmpp_2m': 1.2,
      'dpmpp_2m_sde': 1.35,
      'dpmpp_sde': 1.45,
      'dpmpp_3m_sde': 1.3,
      
      // 其他采样器
      'ddim': 1.15,
      'plms': 1.1,
      'unipc': 0.95, // UniPC 优化过，稍快
      'unipc_bh1': 0.95,
      'unipc_bh2': 0.95,
      
      // 默认值
      'default': 1.0,
    };
    
    // 获取采样器系数（不区分大小写）
    const samplerKey = (request.sampler || 'default').toLowerCase().replace(/\s+/g, '_');
    const samplerCoeff: number = samplerCoefficient[samplerKey] ?? 1.0;
    
    if (request.sampler) {
      console.log(`[PerformanceEstimator] 🎨 采样器: ${request.sampler}, 速度系数: x${samplerCoeff.toFixed(2)}`);
    }

    // === CFG Scale 系数 ===
    // CFG 越高，条件引导越强，每次迭代计算量越大，因此更慢
    // CFG 越低，计算越快
    // 推荐范围 7-9 是质量与速度的平衡点
    let cfgCoefficient = 1.0;
    if (request.cfgScale) {
      if (request.cfgScale <= 2) {
        cfgCoefficient = 0.70; // 极低 CFG，快 30%
      } else if (request.cfgScale <= 4) {
        cfgCoefficient = 0.80; // 低 CFG，快 20%
      } else if (request.cfgScale <= 6) {
        cfgCoefficient = 0.90; // 中低 CFG，快 10%
      } else if (request.cfgScale <= 8) {
        cfgCoefficient = 1.0; // 正常范围（推荐 7-8），基准
      } else if (request.cfgScale <= 10) {
        cfgCoefficient = 1.10; // 中高 CFG，慢 10%
      } else if (request.cfgScale <= 12) {
        cfgCoefficient = 1.20; // 高 CFG，慢 20%
      } else if (request.cfgScale <= 15) {
        cfgCoefficient = 1.35; // 非常高 CFG，慢 35%
      } else if (request.cfgScale <= 20) {
        cfgCoefficient = 1.50; // 极端高 CFG，慢 50%
      } else {
        cfgCoefficient = 1.70; // 非常高 CFG（20+），慢 70%
      }
      console.log(`[PerformanceEstimator] ⚖️ CFG Scale: ${request.cfgScale}, 系数: x${cfgCoefficient.toFixed(2)}`);
    }

    // 估算推理时间 = 每步时间 × 步数 × 分辨率因子 × batch因子 × 采样器系数 × CFG系数
    const baseTimePerStepSeconds = baseTimePerStepMs / 1000;
    let inferenceTime = baseTimePerStepSeconds 
      * (request.steps || 20) 
      * resolutionFactor 
      * batchFactor
      * samplerCoeff
      * cfgCoefficient;

    // 图生图/局部重绘的额外处理时间
    let extraProcessTime = 0;
    if (request.mode === 'img2img' || request.mode === 'inpaint') {
      // VAE 编码输入图：1-3 秒（取决于图像大小）
      const vaeEncodeTime = 2;
      // 去噪强度对时间有轻微影响：低去噪强度时，噪声添加量少，可能略快 5-10%
      const denoisingStrength = request.denoisingStrength || 0.75;
      const denoisingFactor = 0.95 + (denoisingStrength * 0.05); // 0.75→0.9875, 1.0→1.0
      
      extraProcessTime = (vaeEncodeTime) * denoisingFactor;
      
      console.log(`[PerformanceEstimator] 🎨 图生图模式:`);
      console.log(`  - 去噪强度: ${denoisingStrength}`);
      console.log(`  - 去噪时间系数: ${denoisingFactor.toFixed(3)}`);
      console.log(`  - VAE 编码时间: ${vaeEncodeTime}s`);
      console.log(`  - 额外处理时间: ${extraProcessTime.toFixed(1)}s`);
    }
    
    inferenceTime += extraProcessTime;

    console.log(`[PerformanceEstimator] 📊 时间预估详情:`);
    console.log(`  - 每步基础时间: ${baseTimePerStepSeconds.toFixed(3)}s`);
    console.log(`  - 步数: ${request.steps}`);
    console.log(`  - 分辨率因子: ${resolutionFactor.toFixed(2)}`);
    console.log(`  - Batch因子: ${batchFactor}`);
    console.log(`  - 采样器系数: ${samplerCoeff.toFixed(2)}`);
    console.log(`  - CFG系数: ${cfgCoefficient.toFixed(2)}`);
    console.log(`  - 额外处理时间: ${extraProcessTime.toFixed(1)}s`);
    console.log(`  - 推理时间: ${inferenceTime.toFixed(1)}s`);

    // 总时间 = 推理时间 + 模型加载时间
    let estimatedTime = inferenceTime + modelLoadTimeSeconds;

    // === 额外模型的时间影响 ===
    
    // 1. LoRA 模型 - 增加加载时间和少量推理时间
    if (request.loraConfig && request.loraConfig.length > 0) {
      // 每个 LoRA 增加约 1-2 秒的加载时间
      const loraLoadTime = request.loraConfig.length * 1.5;
      // 每个 LoRA 增加约 2-5% 的推理时间
      const loraInferenceMultiplier = 1 + (request.loraConfig.length * 0.03);
      
      estimatedTime = (estimatedTime - modelLoadTimeSeconds) * loraInferenceMultiplier + modelLoadTimeSeconds + loraLoadTime;
      console.log(`[PerformanceEstimator] 🎨 LoRA x${request.loraConfig.length}: +${loraLoadTime.toFixed(1)}s 加载, x${loraInferenceMultiplier.toFixed(2)} 推理`);
    }

    // 2. ControlNet - 增加加载时间和显著推理时间（需要处理控制图）
    if (request.controlNet) {
      // ControlNet 增加约 3-5 秒的加载时间
      const cnLoadTime = 4;
      // ControlNet 增加约 20-30% 的推理时间（控制图编码+融合）
      const cnInferenceMultiplier = 1.25;
      
      estimatedTime = (estimatedTime - modelLoadTimeSeconds) * cnInferenceMultiplier + modelLoadTimeSeconds + cnLoadTime;
      console.log(`[PerformanceEstimator] 🎯 ControlNet: +${cnLoadTime}s 加载, x${cnInferenceMultiplier.toFixed(2)} 推理`);
    }

    // 3. PhotoMaker - 增加加载时间和中等推理时间（需要编码ID图像）
    if (request.photoMaker) {
      // PhotoMaker 增加约 2-3 秒的加载时间
      const pmLoadTime = 2.5;
      // PhotoMaker 增加约 10-15% 的推理时间
      const pmInferenceMultiplier = 1.12;
      
      estimatedTime = (estimatedTime - modelLoadTimeSeconds) * pmInferenceMultiplier + modelLoadTimeSeconds + pmLoadTime;
      console.log(`[PerformanceEstimator] 📸 PhotoMaker: +${pmLoadTime.toFixed(1)}s 加载, x${pmInferenceMultiplier.toFixed(2)} 推理`);
    }

    // === 性能优化参数的时间影响 ===
    const perfOpt = request.performanceOptimization || {};
    let perfMultiplier = 1.0;
    
    // 加速优化（乘法因子 < 1.0）
    if (perfOpt.fa) {
      // Flash Attention: 加速 20-30%
      perfMultiplier *= 0.75;
      console.log(`[PerformanceEstimator] ⚡ Flash Attention: x0.75 推理时间`);
    }
    
    if (perfOpt.diffusionFa) {
      // Diffusion Flash Attention: 加速 10-15%
      perfMultiplier *= 0.88;
      console.log(`[PerformanceEstimator] ⚡ Diffusion Flash Attention: x0.88 推理时间`);
    }
    
    if (perfOpt.diffusionConvDirect) {
      // Diffusion 直接卷积: 加速 5-10%
      perfMultiplier *= 0.93;
      console.log(`[PerformanceEstimator] ⚡ Diffusion Conv Direct: x0.93 推理时间`);
    }
    
    if (perfOpt.vaeConvDirect) {
      // VAE 直接卷积: 加速 5-10%
      perfMultiplier *= 0.93;
      console.log(`[PerformanceEstimator] ⚡ VAE Conv Direct: x0.93 推理时间`);
    }
    
    if (perfOpt.cacheMode && perfOpt.cacheMode !== 'disabled') {
      // 缓存模式: 加速 10-20%
      perfMultiplier *= 0.85;
      console.log(`[PerformanceEstimator] 💾 Cache Mode (${perfOpt.cacheMode}): x0.85 推理时间`);
    }
    
    // 减速优化（乘法因子 > 1.0）
    if (perfOpt.offloadToCpu) {
      // CPU Offload: 减速 20-40%
      perfMultiplier *= 1.35;
      console.log(`[PerformanceEstimator]  CPU Offload: x1.35 推理时间`);
    }
    
    if (perfOpt.clipOnCpu) {
      // CLIP on CPU: 减速 10-20%
      perfMultiplier *= 1.15;
      console.log(`[PerformanceEstimator] 🐌 CLIP on CPU: x1.15 推理时间`);
    }
    
    if (perfOpt.vaeOnCpu) {
      // VAE on CPU: 减速 10-20%
      perfMultiplier *= 1.15;
      console.log(`[PerformanceEstimator] 🐌 VAE on CPU: x1.15 推理时间`);
    }
    
    if (perfOpt.controlNetCpu) {
      // ControlNet on CPU: 减速 20-30%
      perfMultiplier *= 1.25;
      console.log(`[PerformanceEstimator] 🐌 ControlNet on CPU: x1.25 推理时间`);
    }
    
    // 应用性能优化乘数（只影响推理时间，不影响加载时间）
    if (perfMultiplier !== 1.0) {
      estimatedTime = (estimatedTime - modelLoadTimeSeconds) * perfMultiplier + modelLoadTimeSeconds;
      console.log(`[PerformanceEstimator] 🎯 性能优化综合系数: x${perfMultiplier.toFixed(2)}`);
    }

    // === 视频生成特殊处理 ===
    if (request.mode === 'video') {
      const videoFrames = request.videoFrames || 24;
      const fps = request.fps || 24;
      
      // 视频生成需要为每一帧执行一次推理
      // 总时间 = 单帧时间 × 帧数 × 额外开销系数（因为连续帧之间有缓存优化）
      const frameCacheFactor = 0.7; // 假设每帧可以利用前一帧的缓存，减少30%时间
      const videoInferenceTime = estimatedTime * videoFrames * frameCacheFactor;
      
      // 添加视频编码时间（约每帧0.5秒）
      const videoEncodingTime = videoFrames * 0.5;
      
      estimatedTime = videoInferenceTime + videoEncodingTime;
      
      console.log(`[PerformanceEstimator] 🎬 视频生成: ${videoFrames}帧 @ ${fps}fps`);
      console.log(`[PerformanceEstimator]   - 单帧预估: ${Math.round(estimatedTime / (videoFrames * frameCacheFactor))}s`);
      console.log(`[PerformanceEstimator]   - 总推理时间: ${Math.round(videoInferenceTime)}s`);
      console.log(`[PerformanceEstimator]   - 编码时间: ${Math.round(videoEncodingTime)}s`);
      console.log(`[PerformanceEstimator]   - 总预估时间: ${Math.round(estimatedTime)}s`);
    }

    // 添加变化范围 (-20% / +80%)，实际波动往往向上更多
    const min = Math.max(estimatedTime * 0.8, 10);
    const max = estimatedTime * 1.8;
    const average = estimatedTime;

    // 置信度:基于历史数据量
    let confidence: 'low' | 'medium' | 'high' = 'low';
    if (historicalData.count >= 50) {
      confidence = 'high';
    } else if (historicalData.count >= 10) {
      confidence = 'medium';
    } else if (useHistoricalData && historicalData.count > 0) {
      confidence = 'medium';
    }

    return {
      min: Math.round(min),
      max: Math.round(max),
      average: Math.round(average),
      confidence,
    };
  }

  /**
   * 超分辨率模式专用时间预估
   */
  private async calculateUpscaleTimeEstimate(
    request: EstimateRequest,
    historicalData: { allTimesPerStep: number[]; byModel: Record<string, number[]>; count: number },
    modelInfo: { fileSize: number; type: string; complexityFactor: number }
  ) {
    // 获取超分参数
    const inputWidth = request.inputWidth || 512;
    const inputHeight = request.inputHeight || 512;
    const scaleFactor = request.scaleFactor || 2; // 2x 或 4x
    const repeats = request.upscaleRepeats || 1;
    const tileSize = request.upscaleTileSize || 128;

    // 计算输入像素数
    const inputPixels = inputWidth * inputHeight;
    const basePixels = 512 * 512;
    
    // === 从历史数据获取基础时间 ===
    // 超分任务不需要步数概念，直接使用总时间
    let baseTimeSeconds = 0;
    let useHistoricalData = false;

    if (historicalData.allTimesPerStep.length > 0) {
      // 使用历史超分任务的平均时间
      baseTimeSeconds = historicalData.allTimesPerStep.reduce((sum, t) => sum + t, 0) / historicalData.allTimesPerStep.length / 1000;
      useHistoricalData = true;
      console.log(`[PerformanceEstimator] ️ 超分历史数据: ${historicalData.count} 个任务, 平均 ${(baseTimeSeconds).toFixed(2)}s`);
    }

    // 如果没有历史数据,使用保守估计
    if (!useHistoricalData) {
      // 默认值：512x512 图像, 2x 放大, repeats=1 约需 25 秒
      // 实际用户反馈：1-2 分钟（60-120秒），调整基础时间
      baseTimeSeconds = 25.0;
      console.log('[PerformanceEstimator] ⏱️ 超分模式: 无历史数据,使用默认值 25s');
    }

    // === 计算调整因子 ===
    
    // 1. 输入尺寸因子: 使用平方根关系
    const sizeFactor = Math.sqrt(inputPixels / basePixels);
    
    // 2. 放大倍数因子: 4x 比 2x 计算量大很多(非线性)
    const scaleFactors: Record<number, number> = {
      2: 1.0,   // 2x 基准
      4: 3.0,   // 4x 计算量约是 2x 的 3 倍
    };
    const scaleFactorMultiplier = scaleFactors[scaleFactor] || 1.5;
    
    // 3. Repeats 因子: 线性关系
    const repeatsFactor = repeats;
    
    // 4. Tile 大小优化因子
    // Tile 越小,分块越多,内存越省但时间越长(overhead)
    // Tile 越大,单次处理越大,速度越快但内存占用高
    let tileFactor = 1.0;
    if (tileSize < inputWidth && tileSize < inputHeight) {
      // 需要分块处理
      if (tileSize <= 128) {
        tileFactor = 1.3; // 小 tile,overhead 较大
      } else if (tileSize <= 256) {
        tileFactor = 1.15; // 中等 tile
      } else {
        tileFactor = 1.05; // 大 tile,接近无分块
      }
    } else {
      // 不需要分块,最快
      tileFactor = 1.0;
    }

    // 5. 模型加载时间（超分模型加载较慢，但只在首次运行或切换模型时发生）
    // 如果模型已在内存中，加载时间会大幅减少
    // 使用动态系数：首次加载用 15s/GB，缓存后约 5s/GB
    const modelLoadTimeSeconds = (modelInfo.fileSize / (1024 * 1024 * 1024)) * 10;

    // === 计算总时间 ===
    const coreProcessTime = baseTimeSeconds * sizeFactor * scaleFactorMultiplier * repeatsFactor * tileFactor;
    const estimatedTime = coreProcessTime + modelLoadTimeSeconds;

    console.log('[PerformanceEstimator] ⏱️ 超分时间预估详情:');
    console.log(`  - 输入尺寸: ${inputWidth}x${inputHeight}`);
    console.log(`  - 尺寸因子: ${sizeFactor.toFixed(2)}`);
    console.log(`  - 放大倍数: ${scaleFactor}x (因子: ${scaleFactorMultiplier})`);
    console.log(`  - Repeats: ${repeats} (因子: ${repeatsFactor})`);
    console.log(`  - Tile Size: ${tileSize} (因子: ${tileFactor.toFixed(2)})`);
    console.log(`  - 基础时间: ${baseTimeSeconds.toFixed(2)}s`);
    console.log(`  - 核心处理时间: ${coreProcessTime.toFixed(2)}s`);
    console.log(`  - 模型加载时间: ${modelLoadTimeSeconds.toFixed(2)}s`);
    console.log(`  - 总预估时间: ${estimatedTime.toFixed(2)}s`);

    // 添加变化范围 (-15% / +50%)
    const min = Math.max(estimatedTime * 0.85, 2);
    const max = estimatedTime * 1.5;
    const average = estimatedTime;

    // 置信度
    let confidence: 'low' | 'medium' | 'high' = 'low';
    if (historicalData.count >= 50) {
      confidence = 'high';
    } else if (historicalData.count >= 10) {
      confidence = 'medium';
    } else if (useHistoricalData && historicalData.count > 0) {
      confidence = 'medium';
    }

    return {
      min: Math.round(min),
      max: Math.round(max),
      average: Math.round(average),
      confidence,
    };
  }

  /**
   * 超分辨率模式专用内存预估
   */
  private async calculateUpscaleMemoryEstimate(
    request: EstimateRequest,
    systemInfo: { total: number; used: number; free: number; available: number; usage: number },
    modelInfo: { fileSize: number; type: string; complexityFactor: number }
  ) {
    const inputWidth = request.inputWidth || 512;
    const inputHeight = request.inputHeight || 512;
    const tileSize = request.upscaleTileSize || 128;

    // 1. 模型内存: 使用真实的模型文件大小
    const modelFileSizeGB = modelInfo.fileSize / (1024 * 1024 * 1024);
    const modelMemoryGB = modelFileSizeGB * 1.1; // PyTorch 模型膨胀系数 1.1

    // 2. 运行时内存: 输入图像双缓冲 + Tile 处理缓冲
    // Tile 模式只需要 tile_size 大小的缓冲,而非全图
    const effectiveWidth = Math.min(inputWidth, tileSize);
    const effectiveHeight = Math.min(inputHeight, tileSize);
    const pixels = effectiveWidth * effectiveHeight;
    const bytesPerPixel = 4; // RGBA
    const tileBufferCount = 4; // 需要多个 tile 缓冲(输入/输出/中间计算)
    const runtimeMemoryGB = (pixels * bytesPerPixel * tileBufferCount) / (1024 * 1024 * 1024);

    // 3. 基础开销: ESRGAN 推理引擎、缓冲区等
    const baseOverheadGB = 0.5;

    // 4. Tile 重叠区域额外内存
    // Tile 处理需要在边界处保留重叠区域(通常 8-16 像素)
    const overlapPixels = 16 * (effectiveWidth + effectiveHeight); // 简化计算
    const overlapMemoryGB = (overlapPixels * bytesPerPixel * 2) / (1024 * 1024 * 1024);

    const requiredMemory = modelMemoryGB + runtimeMemoryGB + baseOverheadGB + overlapMemoryGB;

    const availableMemory = systemInfo.available;
    const usagePercent = ((systemInfo.used + requiredMemory) / systemInfo.total) * 100;

    let status: 'safe' | 'warning' | 'danger' = 'safe';
    if (requiredMemory > availableMemory * 0.9) {
      status = 'danger';
    } else if (requiredMemory > availableMemory * 0.7) {
      status = 'warning';
    }

    console.log('[PerformanceEstimator] 💾 超分内存预估总结:');
    console.log(`  - 输入尺寸: ${inputWidth}x${inputHeight}`);
    console.log(`  - Tile Size: ${tileSize}x${tileSize}`);
    console.log(`  - 模型内存: ${modelMemoryGB.toFixed(2)}GB (${modelFileSizeGB.toFixed(2)}GB × 1.1)`);
    console.log(`  - 运行时缓冲: ${runtimeMemoryGB.toFixed(2)}GB`);
    console.log(`  - Tile 重叠缓冲: ${overlapMemoryGB.toFixed(3)}GB`);
    console.log(`  - 基础开销: ${baseOverheadGB.toFixed(2)}GB`);
    console.log(`  → 总计: ${requiredMemory.toFixed(2)}GB / 可用: ${availableMemory.toFixed(2)}GB`);

    return {
      required: Math.round(requiredMemory * 10) / 10,
      available: Math.round(availableMemory * 10) / 10,
      total: Math.round(systemInfo.total * 10) / 10,
      usagePercent: Math.round(usagePercent * 10) / 10,
      status,
    };
  }

  /**
   * 计算内存预估
   */
  private async calculateMemoryEstimate(
    request: EstimateRequest,
    systemInfo: { total: number; used: number; free: number; available: number; usage: number },
    modelInfo: { fileSize: number; type: string; complexityFactor: number }
  ) {
    // === 超分辨率模式专用内存计算 ===
    if (request.mode === 'upscale') {
      return this.calculateUpscaleMemoryEstimate(request, systemInfo, modelInfo);
    }

    // 模型文件大小(GB)
    const modelFileSizeGB = modelInfo.fileSize / (1024 * 1024 * 1024);

    // sd.cpp 是 C++ 实现，内存管理高效
    // 量化模型（Q4_K 等）膨胀系数约 1.05，非量化模型约 1.1
    // 判断依据：类型包含量化标识，或文件大小小于 5GB
    const isQuantized = modelInfo.type?.includes('Q4') || modelInfo.type?.includes('Q5') || modelInfo.type?.includes('Q8') || modelFileSizeGB < 5;
    const modelMemoryGB = modelFileSizeGB * (isQuantized ? 1.05 : 1.1);

    // 运行时内存: 宽×高×4字节×批次×2(双缓冲)
    const pixels = (request.width || 512) * (request.height || 512);
    const bytesPerPixel = 4; // RGBA
    const batchMultiplier = (request.batchSize || 1) * 2; // 双缓冲
    const runtimeMemoryGB = (pixels * bytesPerPixel * batchMultiplier) / (1024 * 1024 * 1024);

    // 基础开销: VAE 解码、缓冲区等
    // 量化模型基础开销更小（约 0.3GB）
    let baseOverheadGB = isQuantized ? 0.3 : 0.5;

    // 总需求内存
    let requiredMemory = modelMemoryGB + runtimeMemoryGB + baseOverheadGB;

    // === 动态计算额外模型的内存占用 ===
    
    // 1. 分离架构模型: LLM/Text Encoder + VAE - 并行查询数据库
    if (request.separatedArchitecture) {
      console.log('[PerformanceEstimator] 📦 检测到分离架构模型，添加 LLM 和 VAE 内存');
      
      // 并行查询 LLM 和 VAE 的文件大小
      const [llmFileSize, vaeFileSize] = await Promise.all([
        request.llmPath ? this.getModelFileSize(request.llmPath) : Promise.resolve(null),
        request.vaePath ? this.getModelFileSize(request.vaePath) : Promise.resolve(null),
      ]);
      
      // LLM/Text Encoder
      if (llmFileSize) {
        const llmMemoryGB = (llmFileSize / (1024 * 1024 * 1024)) * 1.1;
        requiredMemory += llmMemoryGB;
        console.log(`[PerformanceEstimator]   - LLM 文件: ${(llmFileSize / 1024 / 1024 / 1024).toFixed(2)}GB, 内存: ${llmMemoryGB.toFixed(2)}GB`);
      } else if (request.llmPath) {
        // 默认估算: 假设是 4B 模型
        requiredMemory += 2.5;
        console.log('[PerformanceEstimator]   - LLM 文件: 未找到，使用默认估算 2.5GB');
      }
      
      // VAE
      if (vaeFileSize) {
        const vaeMemoryGB = (vaeFileSize / (1024 * 1024 * 1024)) * 1.1;
        requiredMemory += vaeMemoryGB;
        console.log(`[PerformanceEstimator]   - VAE 文件: ${(vaeFileSize / 1024 / 1024 / 1024).toFixed(2)}GB, 内存: ${vaeMemoryGB.toFixed(2)}GB`);
      } else if (request.vaePath) {
        requiredMemory += 0.4;
        console.log('[PerformanceEstimator]   - VAE 文件: 未找到，使用默认估算 0.4GB');
      }
    }

    // 2. LoRA 模型内存 - 直接使用前端传来的 fileSize
    if (request.loraConfig && request.loraConfig.length > 0) {
      console.log(`[PerformanceEstimator] 🎨 检测到 ${request.loraConfig.length} 个 LoRA 模型`);
      
      let totalLoraMemoryGB = 0;
      request.loraConfig.forEach((lora, index) => {
        const loraFileSize = lora.fileSize;
        
        if (loraFileSize) {
          // LoRA 膨胀系数约 1.2-1.3
          const loraMemoryGB = (loraFileSize / (1024 * 1024 * 1024)) * 1.3;
          totalLoraMemoryGB += loraMemoryGB;
          console.log(`[PerformanceEstimator]   - LoRA #${index + 1}: ${(loraFileSize / 1024 / 1024).toFixed(0)}MB, 内存: ${loraMemoryGB.toFixed(2)}GB`);
        } else {
          // 默认估算: 假设每个 LoRA 100MB
          totalLoraMemoryGB += 0.13; // 100MB * 1.3
          console.log(`[PerformanceEstimator]   - LoRA #${index + 1}: 未提供文件大小，使用默认估算 0.13GB`);
        }
      });
      
      requiredMemory += totalLoraMemoryGB;
      console.log(`[PerformanceEstimator]   → LoRA 总计: ${totalLoraMemoryGB.toFixed(2)}GB`);
    }

    // 3. ControlNet 模型内存 - 直接使用前端传来的 fileSize
    if (request.controlNet) {
      console.log('[PerformanceEstimator] 🎯 检测到 ControlNet 模型');
      
      const cnFileSize = request.controlNet.fileSize;
      
      if (cnFileSize) {
        // ControlNet 膨胀系数约 1.5 (需要额外的控制图处理缓冲)
        const cnMemoryGB = (cnFileSize / (1024 * 1024 * 1024)) * 1.5;
        requiredMemory += cnMemoryGB;
        console.log(`[PerformanceEstimator]   - ControlNet 文件: ${(cnFileSize / 1024 / 1024 / 1024).toFixed(2)}GB, 内存: ${cnMemoryGB.toFixed(2)}GB`);
      } else {
        // 默认估算: 假设 ControlNet 1.5GB
        requiredMemory += 2.25; // 1.5GB * 1.5
        console.log('[PerformanceEstimator]   - ControlNet 文件: 未提供文件大小，使用默认估算 2.25GB');
      }
    }

    // 4. PhotoMaker 模型内存 - 直接使用前端传来的 fileSize
    if (request.photoMaker) {
      console.log('[PerformanceEstimator] 📸 检测到 PhotoMaker 模型');
      
      const pmFileSize = request.photoMaker.fileSize;
      
      if (pmFileSize) {
        // PhotoMaker 膨胀系数约 1.2 (需要 ID 图像编码和嵌入计算)
        const pmMemoryGB = (pmFileSize / (1024 * 1024 * 1024)) * 1.2;
        requiredMemory += pmMemoryGB;
        console.log(`[PerformanceEstimator]   - PhotoMaker 文件: ${(pmFileSize / 1024 / 1024 / 1024).toFixed(2)}GB, 内存: ${pmMemoryGB.toFixed(2)}GB`);
      } else {
        // 默认估算: 假设 PhotoMaker 500MB
        requiredMemory += 0.6; // 500MB * 1.2
        console.log('[PerformanceEstimator]   - PhotoMaker 文件: 未提供文件大小，使用默认估算 0.6GB');
      }
    }

    // 不再额外乘以安全系数，因为已经保守估算了

    // 可用内存
    const availableMemory = systemInfo.available;

    // 使用后占总内存的百分比
    const usagePercent = ((systemInfo.used + requiredMemory) / systemInfo.total) * 100;

    // 状态判断
    let status: 'safe' | 'warning' | 'danger' = 'safe';
    if (requiredMemory > availableMemory * 0.9) {
      status = 'danger';
    } else if (requiredMemory > availableMemory * 0.7) {
      status = 'warning';
    }

    console.log(`[PerformanceEstimator] 💾 内存预估总结:`);
    console.log(`  - 主模型: ${modelMemoryGB.toFixed(2)}GB`);
    console.log(`  - 运行时缓冲: ${runtimeMemoryGB.toFixed(2)}GB`);
    console.log(`  - 基础开销: ${baseOverheadGB.toFixed(2)}GB`);
    console.log(`  - 总额外模型: ${(requiredMemory - modelMemoryGB - runtimeMemoryGB - baseOverheadGB).toFixed(2)}GB`);
    console.log(`  → 总计: ${requiredMemory.toFixed(2)}GB / 可用: ${availableMemory.toFixed(2)}GB`);

    return {
      required: Math.round(requiredMemory * 10) / 10,
      available: Math.round(availableMemory * 10) / 10,
      total: Math.round(systemInfo.total * 10) / 10,
      usagePercent: Math.round(usagePercent * 10) / 10,
      status,
    };
  }

  /**
   * 生成优化建议
   */
  private generateSuggestions(
    request: EstimateRequest,
    timeEstimate: { min: number; max: number; average: number },
    memoryEstimate: { required: number; available: number; status: string }
  ): string[] {
    const suggestions: string[] = [];

    // 时间相关建议
    if (timeEstimate.average > 120) {
      suggestions.push('⏱️ 预计时间较长,可以考虑减少步数或降低分辨率');
    }
    
    if (request.steps && request.steps > 30) {
      suggestions.push(`📉 将步数从 ${request.steps} 降到 20 可节省约 ${Math.round((1 - 20 / request.steps) * 100)}% 时间`);
    }

    const resolution = (request.width || 512) * (request.height || 512);
    if (resolution > 1024 * 1024) {
      suggestions.push('🖼️ 高分辨率会显著增加时间和内存消耗');
    }

    // 内存相关建议
    if (memoryEstimate.status === 'danger') {
      suggestions.push('⚠️ 内存可能不足,建议关闭其他应用或降低批处理大小');
    } else if (memoryEstimate.status === 'warning') {
      suggestions.push('💡 内存使用较高,请注意监控系统资源');
    }

    if ((request.batchCount || 1) * (request.batchSize || 1) > 1) {
      suggestions.push('📦 批处理会增加内存占用,确保有足够可用内存');
    }

    return suggestions;
  }

  /**
   * 获取保守估计(当无法获取历史数据时)
   */
  private async getConservativeEstimate(request: EstimateRequest): Promise<PerformanceEstimate> {
    const systemInfo = {
      total: nodeOs.totalmem() / (1024 * 1024 * 1024),
      used: (nodeOs.totalmem() - nodeOs.freemem()) / (1024 * 1024 * 1024),
      free: nodeOs.freemem() / (1024 * 1024 * 1024),
      available: nodeOs.freemem() / (1024 * 1024 * 1024),
      usage: ((nodeOs.totalmem() - nodeOs.freemem()) / nodeOs.totalmem()) * 100,
    };

    const modelInfo = {
      fileSize: 2 * 1024 * 1024 * 1024,
      type: 'default',
      complexityFactor: 1.5,
    };

    return {
      estimatedTime: {
        min: 30,
        max: 90,
        average: 60,
        confidence: 'low',
      },
      estimatedMemory: await this.calculateMemoryEstimate(request, systemInfo, modelInfo),
      suggestions: ['📊 首次运行,预估值可能不够准确,后续会根据实际数据优化'],
    };
  }

  /**
   * 获取模型文件大小（通用）
   */
  private async getModelFileSize(modelPath: string): Promise<number | null> {
    try {
      const model = await db.query.models.findFirst({
        where: eq(models.path, modelPath),
      });
      return model?.fileSize || null;
    } catch (error) {
      console.error('[PerformanceEstimator] 获取模型文件大小失败:', error);
      return null;
    }
  }

  /**
   * 获取 LoRA 模型文件大小
   */
  private async getLoraModelFileSize(loraPath: string): Promise<number | null> {
    try {
      const lora = await db.query.loraModels.findFirst({
        where: eq(loraModels.path, loraPath),
      });
      return lora?.fileSize || null;
    } catch (error) {
      console.error('[PerformanceEstimator] 获取 LoRA 文件大小失败:', error);
      return null;
    }
  }

  /**
   * 获取 ControlNet 模型文件大小
   */
  private async getControlNetModelFileSize(cnPath: string): Promise<number | null> {
    try {
      const cn = await db.query.controlNetModels.findFirst({
        where: eq(controlNetModels.path, cnPath),
      });
      return cn?.fileSize || null;
    } catch (error) {
      console.error('[PerformanceEstimator] 获取 ControlNet 文件大小失败:', error);
      return null;
    }
  }

  /**
   * 获取 PhotoMaker 模型文件大小
   */
  private async getPhotoMakerModelFileSize(pmPath: string): Promise<number | null> {
    try {
      const pm = await db.query.photoMakerModels.findFirst({
        where: eq(photoMakerModels.path, pmPath),
      });
      return pm?.fileSize || null;
    } catch (error) {
      console.error('[PerformanceEstimator] 获取 PhotoMaker 文件大小失败:', error);
      return null;
    }
  }
}

// 导出单例
export const performanceEstimator = new PerformanceEstimator();
