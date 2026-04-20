import { useState, useCallback, useEffect } from 'react';

import { useTaskStore } from '@/shared/stores/taskStore';

import { useTaskStatus } from '../../generation/hooks/useTaskStatus';

import type { VideoGenParams, VideoOutput } from '../../../../../shared/src/types/video';

export interface UseVideoGenerateReturn {
  /** 是否正在生成 */
  isGenerating: boolean;
  /** 当前进度 (0-100) */
  progress: number;
  /** 当前阶段 */
  phase?: string;
  /** 阶段描述 */
  phaseMessage?: string;
  /** 错误消息 */
  error: string | null;
  /** 当前任务 ID */
  taskId: string | null;
  /** SSE连接状态 */
  isConnected: boolean;
  /** 视频输出 */
  videoOutput?: VideoOutput;
  /** 开始生成 */
  generate: (params: VideoGenParams) => Promise<void>;
  /** 中止生成 */
  abort: () => Promise<void>;
  /** 清除错误 */
  clearError: () => void;
}

/**
 * 视频生成 Hook - 管理视频生成状态和 API 调用
 */
export const useVideoGenerate = (): UseVideoGenerateReturn => {
  // ✅ 使用全局任务 Store
  const { setCurrentTask, clearCurrentTask } = useTaskStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<string>();
  const [phaseMessage, setPhaseMessage] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [videoOutput, setVideoOutput] = useState<VideoOutput>();

  // ✅ 初始化时从 Store 恢复 taskId
  const { currentTaskId: restoredTaskId, currentMode: restoredMode, isGenerating: storeIsGenerating } = useTaskStore();

  useEffect(() => {
    if (restoredTaskId && !taskId && restoredMode === 'video') {
      console.log('[useVideoGenerate] 🔄 从全局 Store 恢复 taskId:', restoredTaskId);
      setTaskId(restoredTaskId);
      setIsGenerating(storeIsGenerating || true);
    }
  }, [restoredTaskId, restoredMode, taskId, storeIsGenerating]);

  // 使用 SSE 监听任务状态
  const { isConnected } = useTaskStatus({
    enabled: isGenerating && !!taskId,
    taskId,
    onStatusUpdate: (data) => {
      console.log('[useVideoGenerate] 📊 收到状态更新:', data.status, data.progress);

      // 更新进度
      setProgress(data.progress || 0);

      // 更新阶段信息
      if (data.phase) {
        setPhase(data.phase);
        setPhaseMessage(data.phaseMessage);
      }
    },
    onComplete: (data) => {
      console.log('[useVideoGenerate] ✅ 任务完成');
      console.log('[useVideoGenerate] 📦 outputImages 数据:', data.outputImages);
      console.log('[useVideoGenerate] 🎬 outputVideoPath:', data.outputVideoPath);

      // 构建视频输出对象
      const output: VideoOutput = {
        taskId: taskId || '',
        status: 'completed',
        progress: 100,
        outputVideoPath: data.outputVideoPath,
        framePaths: data.outputImages?.map((img: any) =>
          typeof img === 'string' ? img : img?.path || '',
        ),
        generationTime: data.generationTime,
      };

      setVideoOutput(output);
      clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
      setIsGenerating(false);
      setProgress(100);
    },
    onError: (errorMessage) => {
      console.error('[useVideoGenerate] ❌ 任务失败:', errorMessage);
      handleError(errorMessage);
    },
  });

  /**
   * 开始生成
   */
  const generate = useCallback(async (params: VideoGenParams) => {
    // 防止重复提交
    if (isGenerating) {
      console.warn('[useVideoGenerate] 正在生成中，忽略重复请求');
      return;
    }

    try {
      setIsGenerating(true);
      setProgress(0);
      setError(null);
      setVideoOutput(undefined);

      console.log('\n========================================');
      console.log('[useVideoGenerate] 🚀 发送视频生成请求:');
      console.log('========================================');
      console.log('完整参数:', JSON.stringify(params, null, 2));
      console.log('========================================\n');

      // 调用视频生成 API
      const response = await fetch('/api/v1/generate/video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '视频生成失败');
      }

      // 保存任务 ID
      const { taskId: newTaskId } = data.data;
      setTaskId(newTaskId);
      setCurrentTask(newTaskId, 'video'); // ✅ 保存到全局 Store

      console.log('[useVideoGenerate] 视频任务已创建:', newTaskId);
      // SSE 连接会自动建立，无需手动轮询
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '视频生成失败';
      console.error('[useVideoGenerate] 生成错误:', errorMessage);
      setError(errorMessage);
      setIsGenerating(false);
    }
  }, [isGenerating]);

  /**
   * 处理错误
   */
  const handleError = (errorMessage: string) => {
    console.error('[useVideoGenerate] 错误:', errorMessage);
    setError(errorMessage);
    clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
    setIsGenerating(false);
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

      console.log('[useVideoGenerate] 任务已中止:', taskId);
      clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
      setIsGenerating(false);
      setTaskId(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '中止失败';
      console.error('[useVideoGenerate] 中止错误:', errorMessage);
      setError(errorMessage);
    }
  }, [taskId]);

  /**
   * 清除错误
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    isGenerating,
    progress,
    phase,
    phaseMessage,
    error,
    taskId,
    isConnected,
    videoOutput,
    generate,
    abort,
    clearError,
  };
};

export default useVideoGenerate;
