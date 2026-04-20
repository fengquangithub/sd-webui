import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * 性能预估结果接口
 */
export interface PerformanceEstimate {
  estimatedTime: {
    min: number;
    max: number;
    average: number;
    confidence: 'low' | 'medium' | 'high';
  };
  estimatedMemory: {
    required: number;
    available: number;
    total: number;
    usagePercent: number;
    status: 'safe' | 'warning' | 'danger';
  };
  suggestions: string[];
}

/**
 * 预估请求参数
 */
export interface EstimateParams {
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video';
  modelPath?: string;
  steps?: number;          // 扩散模型步数（超分模式不需要）
  width?: number;          // 输出宽度（超分模式使用 inputWidth）
  height?: number;         // 输出高度（超分模式使用 inputHeight）
  batchSize?: number;
  batchCount?: number;
  denoisingStrength?: number;

  // 视频生成专属参数
  videoFrames?: number;
  fps?: number;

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
    offloadToCpu?: boolean;
    fa?: boolean;
    diffusionFa?: boolean;
    diffusionConvDirect?: boolean;
    vaeConvDirect?: boolean;
    clipOnCpu?: boolean;
    vaeOnCpu?: boolean;
    controlNetCpu?: boolean;
    cacheMode?: string;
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
 * Hook 返回类型
 */
interface UsePerformanceEstimateReturn {
  estimate: PerformanceEstimate | null;
  loading: boolean;
  error: string | null;
  refreshEstimate: () => Promise<void>;
  /** 是否首次加载，用于控制 loading UI 显示 */
  initialLoading: boolean;
}

/**
 * 性能预估 Hook
 * @param params - 预估参数
 * @param enabled - 是否启用预估(默认true)
 * @param debounceMs - 防抖延迟(毫秒,默认500ms)
 */
export function usePerformanceEstimate(
  params: EstimateParams | null,
  enabled: boolean = true,
  debounceMs: number = 500
): UsePerformanceEstimateReturn {
  const [estimate, setEstimate] = useState<PerformanceEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 标记是否是首次加载
  const isFirstLoadRef = useRef(true);

  // 使用 ref 存储定时器,避免重复触发
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 缓存上次请求的参数,避免相同参数重复请求
  const lastParamsRef = useRef<string>('');

  /**
   * 执行预估
   * @param forceRefresh - 是否强制刷新(忽略参数缓存)
   */
  const performEstimate = useCallback(async (estimateParams: EstimateParams, forceRefresh = false) => {
    // 检查参数是否变化(除非强制刷新)
    const paramsKey = JSON.stringify(estimateParams);
    if (!forceRefresh && paramsKey === lastParamsRef.current) {
      return; // 参数未变化,跳过
    }
    lastParamsRef.current = paramsKey;

    try {
      // 只在首次加载时显示 loading，后续更新静默进行
      if (isFirstLoadRef.current) {
        setLoading(true);
      }
      setError(null);

      const response = await fetch('/api/v1/estimate/performance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(estimateParams),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '预估失败');
      }

      setEstimate(data.data);
      isFirstLoadRef.current = false; // 首次加载完成
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '预估失败';
      console.error('[usePerformanceEstimate] 预估错误:', errorMessage);
      setError(errorMessage);
      setEstimate(null);
      isFirstLoadRef.current = false;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * 刷新预估 - 强制重新请求
   */
  const refreshEstimate = useCallback(async () => {
    if (params && enabled) {
      // 清除之前的定时器
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      // 刷新时显示 loading
      setLoading(true);
      isFirstLoadRef.current = true; // 标记为首加载以显示 loading
      await performEstimate(params, true);
    }
  }, [params, enabled, performEstimate]);

  /**
   * 监听参数变化,带防抖
   */
  useEffect(() => {
    if (!params || !enabled) {
      setEstimate(null);
      isFirstLoadRef.current = true;
      return;
    }

    // 清除之前的定时器
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    // 设置新的防抖定时器
    timerRef.current = setTimeout(() => {
      performEstimate(params);
    }, debounceMs);

    // 清理函数
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [params, enabled, debounceMs, performEstimate]);

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return {
    estimate,
    loading,
    error,
    refreshEstimate,
    initialLoading: isFirstLoadRef.current,
  };
}
