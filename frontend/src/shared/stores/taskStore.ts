import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface TaskState {
  currentTaskId: string | null;
  currentMode: string | null; // 记录任务所属的页面模式
  isGenerating: boolean;
  setCurrentTask: (taskId: string, mode: string) => void;
  clearCurrentTask: () => void;
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set) => ({
      currentTaskId: null,
      currentMode: null,
      isGenerating: false,
      setCurrentTask: (taskId, mode) => set({ currentTaskId: taskId, currentMode: mode, isGenerating: true }),
      clearCurrentTask: () => set({ currentTaskId: null, currentMode: null, isGenerating: false }),
    }),
    {
      name: 'sd-webui-task-storage', // localStorage key
    }
  )
);
