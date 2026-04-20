import { useState, useEffect, useCallback } from 'react';

import { useTaskStore } from '@/shared/stores/taskStore';

import { usePreview } from './usePreview';
import { useTaskStatus } from './useTaskStatus';

interface UseTaskManagementOptions {
  mode: 'txt2img' | 'img2img' | 'inpaint' | 'upscale' | 'video';
  enablePreview?: boolean;
  onComplete?: (data: any) => void;
  onError?: (error: string) => void;
  onProgress?: (progress: number) => void;
}

export function useTaskManagement({
  mode,
  enablePreview = false,
  onComplete,
  onError,
  onProgress,
}: UseTaskManagementOptions) {
  // ✅ 使用全局任务 Store
  const { currentTaskId, currentMode, setCurrentTask, clearCurrentTask } = useTaskStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<string>();
  const [phaseMessage, setPhaseMessage] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);

  // ✅ 初始化时从 Store 恢复,但只恢复匹配 mode 的任务
  useEffect(() => {
    if (currentTaskId && !taskId && currentMode === mode) {
      console.log(`[useTaskManagement:${mode}] 🔄 恢复 taskId:`, currentTaskId);
      setTaskId(currentTaskId);
      setIsGenerating(true);
    } else if (currentTaskId && currentMode !== mode) {
      console.log(`[useTaskManagement:${mode}] ⚠️ 跳过不匹配的任务:`, currentTaskId, '(mode:', currentMode, ')');
    }
  }, [currentTaskId, currentMode, taskId, mode]);

  // ✅ 使用 SSE 监听任务状态
  const { isConnected: isStatusConnected } = useTaskStatus({
    enabled: isGenerating && !!taskId,
    taskId,
    onStatusUpdate: (data) => {
      setProgress(data.progress || 0);
      onProgress?.(data.progress || 0);

      if (data.phase) {
        setPhase(data.phase);
        setPhaseMessage(data.phaseMessage);
      }
    },
    onComplete: (data) => {
      console.log(`[useTaskManagement:${mode}] ✅ 任务完成`);
      clearCurrentTask();
      setIsGenerating(false);
      onComplete?.(data);
    },
    onError: (errorMessage) => {
      console.error(`[useTaskManagement:${mode}] ❌ 任务失败:`, errorMessage);
      setError(errorMessage);
      clearCurrentTask();
      setIsGenerating(false);
      onError?.(errorMessage);
    },
  });

  // ✅ 使用预览 SSE
  const { previewUrl, isConnected: isPreviewConnected } = usePreview({
    enabled: enablePreview && !!taskId,
    taskId,
  });

  // 开始任务
  const startTask = useCallback((newTaskId: string) => {
    console.log(`[useTaskManagement:${mode}] 🚀 开始任务:`, newTaskId);
    setTaskId(newTaskId);
    setCurrentTask(newTaskId, mode);
    setIsGenerating(true);
    setProgress(0);
    setError(null);
  }, [mode, setCurrentTask]);

  // 中止任务
  const abortTask = useCallback(async () => {
    if (!taskId) {
      return;
    }

    try {
      await fetch(`/api/v1/generate/abort/${taskId}`, { method: 'POST' });
      clearCurrentTask();
      setIsGenerating(false);
      console.log(`[useTaskManagement:${mode}] 🛑 任务已中止`);
    } catch (err) {
      console.error(`[useTaskManagement:${mode}] 中止任务失败:`, err);
    }
  }, [taskId, mode, clearCurrentTask]);

  return {
    taskId,
    isGenerating,
    progress,
    phase,
    phaseMessage,
    error,
    previewUrl,
    isConnected: isStatusConnected,
    isPreviewConnected,
    startTask,
    abortTask,
    clearError: () => setError(null),
  };
}
