import { useState, useCallback, useEffect } from 'react';

import { useSettingsStore } from '@/shared/stores/settingsStore';
import { useTaskStore } from '@/shared/stores/taskStore';

import { useTaskStatus } from './useTaskStatus';

import type { GenerationParams } from '../components/ParameterPanel/index';

export interface GeneratedImage {
  id: string;
  url: string;
  path: string;
  width: number;
  height: number;
  seed: number;
  createdAt: Date;
}

export interface UseGenerateOptions {
  /** 生成完成回调 */
  onComplete?: (images: GeneratedImage[]) => void;
  /** 生成错误回调 */
  onError?: (error: string) => void;
  /** 进度变化回调 */
  onProgress?: (progress: number) => void;
}

export interface UseGenerateReturn {
  /** 是否正在生成 */
  isGenerating: boolean;
  /** 当前进度 (0-100) */
  progress: number;
  /** 当前阶段 */
  phase?:
    | 'initializing'
    | 'loading_model'
    | 'processing_prompt'
    | 'sampling'
    | 'sampling_complete'
    | 'latent_complete'
    | 'decoding'
    | 'decode_complete'
    | 'saving'
    | 'completed';
  /** 阶段描述 */
  phaseMessage?: string;
  /** 时间统计信息 */
  timingInfo?: {
    modelLoadTime?: number; // 模型加载时间（秒）
    promptProcessTime?: number; // 提示词处理时间（秒）
    samplingTime?: number; // 采样时间（秒）
    decodingTime?: number; // 解码时间（秒）
    savingTime?: number; // 保存时间（秒）
    totalTime?: number; // 总时间（秒）
  };
  /** 错误消息 */
  error: string | null;
  /** 生成的图像列表 */
  images: GeneratedImage[];
  /** 当前任务 ID */
  taskId: string | null;
  /** SSE连接状态 */
  isConnected: boolean;
  /** 开始生成 */
  generate: (
    params: GenerationParams & {
      prompt: string;
      negativePrompt?: string;
      modelPath: string;
      vaePath?: string;
      llmPath?: string;
      separatedArchitecture?: boolean;
      enablePreview?: boolean;
      previewInterval?: number;
      previewMethod?: string;
    },
  ) => Promise<void>;
  /** 中止生成 */
  abort: () => Promise<void>;
  /** 清除错误 */
  clearError: () => void;
  /** 清除结果 */
  clearResults: () => void;
}

/**
 * 文生图 Hook - 管理生成状态和 API 调用
 */
export const useGenerate = (options: UseGenerateOptions = {}): UseGenerateReturn => {
  const { onComplete, onError, onProgress } = options;

  // ✅ 使用全局任务 Store
  const { setCurrentTask, clearCurrentTask } = useTaskStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<UseGenerateReturn['phase']>();
  const [phaseMessage, setPhaseMessage] = useState<string>();
  const [timingInfo, setTimingInfo] = useState<UseGenerateReturn['timingInfo']>();
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [taskId, setTaskId] = useState<string | null>(null);

  // ✅ 初始化时从 Store 恢复 taskId
  const { currentTaskId: restoredTaskId, currentMode: restoredMode, isGenerating: storeIsGenerating } = useTaskStore();

  useEffect(() => {
    if (restoredTaskId && !taskId && restoredMode === 'txt2img') {
      console.log('[useGenerate] 🔄 从全局 Store 恢复 taskId:', restoredTaskId);
      setTaskId(restoredTaskId);
      setIsGenerating(storeIsGenerating || true);
    }
  }, [restoredTaskId, restoredMode, taskId, storeIsGenerating]);

  // ✅ 使用 SSE 监听任务状态
  const { isConnected } = useTaskStatus({
    enabled: isGenerating && !!taskId,
    taskId,
    onStatusUpdate: (data) => {
      console.log('[useGenerate] 📊 收到状态更新:', data.status, data.progress);

      // 更新进度
      setProgress(data.progress || 0);
      onProgress?.(data.progress || 0);

      // 更新阶段信息
      if (data.phase) {
        setPhase(data.phase as any);
        setPhaseMessage(data.phaseMessage);
      }

      // 更新时间统计信息
      if (data.metadata) {
        console.log('[useGenerate] ⏱️ 收到时间统计信息:', data.metadata);
        setTimingInfo(data.metadata);
      }
    },
    onComplete: (data) => {
      console.log('[useGenerate] ✅ 任务完成');
      console.log('[useGenerate] 📦 outputImages 数据:', data.outputImages);

      // 兼容两种格式：字符串数组 或 对象数组
      let imagePath = '';
      if (data.outputImages && data.outputImages.length > 0) {
        const firstImage = data.outputImages[0];
        // 如果是对象，取 path 属性；如果是字符串，直接使用
        imagePath = typeof firstImage === 'string' ? firstImage : firstImage?.path || '';
      }

      console.log('[useGenerate] 🖼️ 图片路径:', imagePath);
      handleComplete(imagePath);
    },
    onError: (errorMessage) => {
      console.error('[useGenerate] ❌ 任务失败:', errorMessage);
      handleError(errorMessage);
    },
  });

  /**
   * 开始生成
   */
  const generate = useCallback(
    async (
      params: GenerationParams & {
        prompt: string;
        negativePrompt?: string;
        modelPath: string;
        vaePath?: string;
        llmPath?: string;
        separatedArchitecture?: boolean;
        enablePreview?: boolean;
        previewInterval?: number;
        previewMethod?: string;
      },
    ) => {
      // 防止重复提交
      if (isGenerating) {
        console.warn('[useGenerate] 正在生成中，忽略重复请求');
        return;
      }

      try {
        setIsGenerating(true);
        setProgress(0);
        setError(null);
        setImages([]);

        // ✅ 从全局 Zustand Store 获取 LoRA 模型目录（始终添加）
        let finalParams = params;
        const loraDir = useSettingsStore.getState().getSetting('paths.loraDir');

        if (loraDir) {
          finalParams = {
            ...params,
            loraModelDir: loraDir,
          };
          console.log('[useGenerate] 📂 从全局 Store 获取 LoRA 模型目录:', loraDir);
        }

        console.log('\n========================================');
        console.log('[useGenerate] 🚀 发送生成请求:');
        console.log('========================================');
        console.log('完整参数:', JSON.stringify(finalParams, null, 2));
        console.log('LoRA 配置:', JSON.stringify(finalParams.loraConfig, null, 2));
        console.log('LoRA 模型目录:', finalParams.loraModelDir);
        console.log('========================================\n');

        // 调用生成 API
        const response = await fetch('/api/v1/generate/txt2img', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(finalParams),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || '生成失败');
        }

        // 保存任务 ID
        const { taskId: newTaskId } = data.data;
        setTaskId(newTaskId);
        setCurrentTask(newTaskId, 'txt2img'); // ✅ 保存到全局 Store

        console.log('[useGenerate] 任务已创建:', newTaskId);
        // ✅ SSE 连接会自动建立，无需手动轮询
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : '生成失败';
        console.error('[useGenerate] 生成错误:', errorMessage);
        setError(errorMessage);
        onError?.(errorMessage);
        setIsGenerating(false);
      }
    },
    [onError, isGenerating],
  );

  /**
   * 处理完成
   */
  const handleComplete = (outputPath: string) => {
    console.log('[useGenerate] 生成完成:', outputPath);

    // 兼容两种格式：完整路径 或 仅文件名
    let fileName: string;
    if (outputPath && outputPath.includes('/')) {
      // 如果是完整路径，提取文件名
      fileName = outputPath.split('/').pop() || '';
    } else {
      // 如果已经是文件名，直接使用
      fileName = outputPath || '';
    }

    console.log('[useGenerate] 🖼️ 构建的图片 URL:', `/api/v1/files/output/${fileName}`);

    // 创建图像对象
    const newImage: GeneratedImage = {
      id: `img_${Date.now()}`,
      url: `/api/v1/files/output/${fileName}`,
      path: outputPath,
      width: 512, // TODO: 从实际图像读取
      height: 512,
      seed: Math.floor(Math.random() * 1000000000), // TODO: 从元数据读取
      createdAt: new Date(),
    };

    setImages([newImage]);
    setIsGenerating(false);
    setProgress(100);
    clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
    onComplete?.([newImage]);
  };;

  /**
   * 处理错误
   */
  const handleError = (errorMessage: string) => {
    console.error('[useGenerate] 错误:', errorMessage);
    setError(errorMessage);
    setIsGenerating(false);
    clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
    onError?.(errorMessage);
  };

  /**
   * 中止生成
   */
  const abort = useCallback(async () => {
    if (!taskId) {
      return;
    }

    try {
      const response = await fetch(`/api/v1/generate/abort/${taskId}`, {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '中止失败');
      }

      console.log('[useGenerate] 任务已中止:', taskId);
      clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
      setIsGenerating(false);
      setTaskId(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '中止失败';
      console.error('[useGenerate] 中止错误:', errorMessage);
      setError(errorMessage);
    }
  }, [taskId]);

  /**
   * 清除错误
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * 清除结果
   */
  const clearResults = useCallback(() => {
    setImages([]);
    setProgress(0);
    setTaskId(null);
    setError(null);
  }, []);

  return {
    isGenerating,
    progress,
    phase,
    phaseMessage,
    timingInfo,
    error,
    images,
    taskId,
    isConnected, // ✅ 返回 SSE 连接状态
    generate,
    abort,
    clearError,
    clearResults,
  };
};;

export default useGenerate;
