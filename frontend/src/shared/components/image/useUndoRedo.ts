import { useCallback, useRef, useState } from 'react';

import { BrushEngine, type Stroke } from './brushEngine';

export interface UseUndoRedoOptions {
  /** 最大历史记录数 */
  maxHistory?: number;
  /** 初始画布 */
  canvas?: HTMLCanvasElement | null;
}

export interface UseUndoRedoReturn {
  /** 是否可以撤销 */
  canUndo: boolean;
  /** 是否可以重做 */
  canRedo: boolean;
  /** 撤销操作 */
  undo: () => void;
  /** 重做操作 */
  redo: () => void;
  /** 清空历史 */
  clearHistory: () => void;
  /** 获取历史记录数量 */
  historyCount: number;
  /** 获取重做栈数量 */
  redoCount: number;
}

/**
 * 撤销/重做 Hook
 *
 * 管理画笔笔画的历史记录
 *
 * @example
 * ```tsx
 * const { canUndo, canRedo, undo, redo } = useUndoRedo({
 *   maxHistory: 50,
 *   canvas: canvasRef.current,
 * });
 * ```
 */
export function useUndoRedo(options: UseUndoRedoOptions = {}): UseUndoRedoReturn {
  const { maxHistory = 50, canvas } = options;

  // 使用自定义的 BrushEngine 来管理状态
  const engineRef = useRef<BrushEngine | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  // 初始化引擎
  const getEngine = useCallback(() => {
    if (!engineRef.current && canvas) {
      engineRef.current = new BrushEngine(canvas);
    }
    return engineRef.current;
  }, [canvas]);

  /**
   * 撤销
   */
  const undo = useCallback(() => {
    const engine = getEngine();
    if (engine?.canUndo()) {
      engine.undo();
      setHistoryVersion((prev) => prev - 1);
    }
  }, [getEngine]);

  /**
   * 重做
   */
  const redo = useCallback(() => {
    const engine = getEngine();
    if (engine?.canRedo()) {
      engine.redo();
      setHistoryVersion((prev) => prev + 1);
    }
  }, [getEngine]);

  /**
   * 清空历史
   */
  const clearHistory = useCallback(() => {
    const engine = getEngine();
    engine?.clear();
    setHistoryVersion(0);
  }, [getEngine]);

  // 获取状态
  const engine = getEngine();
  const canUndoValue = engine?.canUndo() ?? false;
  const canRedoValue = engine?.canRedo() ?? false;
  const historyCountValue = engine?.getStrokeHistory().length ?? 0;
  const redoCountValue = Math.max(0, historyVersion - historyCountValue);

  return {
    canUndo: canUndoValue,
    canRedo: canRedoValue,
    undo,
    redo,
    clearHistory,
    historyCount: historyCountValue,
    redoCount: redoCountValue,
  };
}

/**
 * 键盘快捷键 Hook
 *
 * 绑定 Ctrl+Z/Ctrl+Y 到撤销/重做操作
 *
 * @example
 * ```tsx
 * useKeyboardShortcuts({
 *   onUndo: () => console.log('撤销'),
 *   onRedo: () => console.log('重做'),
 * });
 * ```
 */
export function useKeyboardShortcuts(callbacks: { onUndo: () => void; onRedo: () => void }): void {
  const { onUndo, onRedo } = callbacks;

  useCallback(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 检查是否按下 Ctrl/Cmd 键
      const isModifierPressed = e.ctrlKey || e.metaKey;

      if (!isModifierPressed) {return;}

      // Ctrl/Cmd + Z = 撤销
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        onUndo();
      }

      // Ctrl/Cmd + Y = 重做
      if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        onRedo();
      }

      // Ctrl/Cmd + Shift + Z = 重做（Mac 风格）
      if ((e.key === 'z' || e.key === 'Z') && e.shiftKey) {
        e.preventDefault();
        onRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onUndo, onRedo]);
}

/**
 * 历史记录管理器
 *
 * 用于持久化和恢复蒙版编辑历史
 */
export class HistoryManager {
  private strokes: Stroke[] = [];
  private redoStack: Stroke[] = [];
  private readonly maxSize: number;

  constructor(maxSize: number = 50) {
    this.maxSize = maxSize;
  }

  /**
   * 添加笔画到历史
   */
  add(stroke: Stroke): void {
    this.strokes.push(stroke);
    this.redoStack = []; // 清空重做栈

    // 限制历史记录大小
    if (this.strokes.length > this.maxSize) {
      this.strokes.shift();
    }
  }

  /**
   * 撤销
   */
  undo(): Stroke | null {
    if (this.strokes.length === 0) {return null;}

    const lastStroke = this.strokes.pop();
    if (lastStroke) {
      this.redoStack.push(lastStroke);
    }
    return lastStroke ?? null;
  }

  /**
   * 重做
   */
  redo(): Stroke | null {
    if (this.redoStack.length === 0) {return null;}

    const stroke = this.redoStack.pop();
    if (stroke) {
      this.strokes.push(stroke);
    }
    return stroke ?? null;
  }

  /**
   * 清空历史
   */
  clear(): void {
    this.strokes = [];
    this.redoStack = [];
  }

  /**
   * 获取所有历史笔画
   */
  getAll(): Stroke[] {
    return [...this.strokes];
  }

  /**
   * 设置历史笔画（用于加载）
   */
  setAll(strokes: Stroke[]): void {
    this.strokes = strokes.slice(0, this.maxSize);
    this.redoStack = [];
  }

  /**
   * 序列化历史
   */
  serialize(): string {
    return JSON.stringify({
      strokes: this.strokes,
      timestamp: Date.now(),
    });
  }

  /**
   * 反序列化历史
   */
  static deserialize(data: string): HistoryManager {
    const parsed = JSON.parse(data);
    const manager = new HistoryManager();
    manager.setAll(parsed.strokes || []);
    return manager;
  }

  /**
   * 保存到本地存储
   */
  saveToStorage(key: string): void {
    try {
      localStorage.setItem(key, this.serialize());
    } catch (error) {
      console.warn('Failed to save history to storage:', error);
    }
  }

  /**
   * 从本地存储加载
   */
  static loadFromStorage(key: string): HistoryManager | null {
    try {
      const data = localStorage.getItem(key);
      if (!data) {return null;}
      return HistoryManager.deserialize(data);
    } catch (error) {
      console.warn('Failed to load history from storage:', error);
      return null;
    }
  }

  /**
   * 是否可以撤销
   */
  canUndo(): boolean {
    return this.strokes.length > 0;
  }

  /**
   * 是否可以重做
   */
  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /**
   * 获取历史记录数量
   */
  count(): number {
    return this.strokes.length;
  }

  /**
   * 获取重做栈数量
   */
  redoCount(): number {
    return this.redoStack.length;
  }
}
