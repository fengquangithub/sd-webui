/**
 * 画笔引擎 - 处理蒙版绘制的底层逻辑
 *
 * 功能：
 * - 多种笔刷类型（圆形、方形、柔边）
 * - 压力感应（支持触摸设备）
 * - 平滑算法（贝塞尔曲线插值）
 * - 笔刷预览
 */

export type BrushType = 'circle' | 'square' | 'soft';

export interface BrushOptions {
  /** 笔刷类型 */
  type: BrushType;
  /** 笔刷大小 (像素) */
  size: number;
  /** 不透明度 (0-1) */
  opacity: number;
  /** 硬度 (0-1，仅 soft 类型使用) */
  hardness?: number;
}

export interface Point {
  x: number;
  y: number;
  /** 压力值 (0-1)，仅触摸设备支持 */
  pressure?: number;
}

export interface Stroke {
  /** 笔画的点序列 */
  points: Point[];
  /** 使用的笔刷配置 */
  brush: BrushOptions;
  /** 时间戳 */
  timestamp: number;
}

/**
 * 画笔引擎类
 */
export class BrushEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private currentStroke: Stroke | null = null;
  private strokeHistory: Stroke[] = [];
  private redoStack: Stroke[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法获取 Canvas 上下文');
    }
    this.ctx = ctx;
  }

  /**
   * 开始新笔画
   */
  startStroke(point: Point, brush: BrushOptions): void {
    this.currentStroke = {
      points: [point],
      brush,
      timestamp: Date.now(),
    };
    this.redoStack = []; // 清空重做栈
  }

  /**
   * 添加点到当前笔画
   */
  addToStroke(point: Point): void {
    if (!this.currentStroke) {return;}

    this.currentStroke.points.push(point);

    // 实时绘制
    this.drawStrokeSegment(
      this.currentStroke.points[this.currentStroke.points.length - 2],
      point,
      this.currentStroke.brush,
    );
  }

  /**
   * 结束笔画
   */
  endStroke(): Stroke | null {
    if (!this.currentStroke || this.currentStroke.points.length < 1) {
      return null;
    }

    const stroke = this.currentStroke;
    this.strokeHistory.push(stroke);
    this.currentStroke = null;

    return stroke;
  }

  /**
   * 绘制笔画段（两点之间）
   */
  private drawStrokeSegment(from: Point, to: Point, brush: BrushOptions): void {
    const effectiveSize = brush.size * (from.pressure || 1);

    this.ctx.save();
    this.ctx.globalAlpha = brush.opacity;

    switch (brush.type) {
      case 'circle':
        this.drawCircleBrush(from, to, effectiveSize);
        break;
      case 'square':
        this.drawSquareBrush(from, to, effectiveSize);
        break;
      case 'soft':
        this.drawSoftBrush(from, to, effectiveSize, brush.hardness || 0.5);
        break;
    }

    this.ctx.restore();
  }

  /**
   * 圆形笔刷
   */
  private drawCircleBrush(from: Point, to: Point, size: number): void {
    const ctx = this.ctx;

    // 绘制连线
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = 'rgba(255, 0, 0, 1)';
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 绘制端点
    ctx.beginPath();
    ctx.arc(to.x, to.y, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 0, 0, 1)';
    ctx.fill();
  }

  /**
   * 方形笔刷
   */
  private drawSquareBrush(from: Point, to: Point, size: number): void {
    const ctx = this.ctx;
    const halfSize = size / 2;

    // 使用线性插值绘制连续的方形
    const steps = Math.max(
      1,
      Math.floor(Math.sqrt(Math.pow(to.x - from.x, 2) + Math.pow(to.y - from.y, 2)) / (size * 0.3)),
    );

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;

      ctx.fillRect(x - halfSize, y - halfSize, size, size);
    }
  }

  /**
   * 柔边笔刷（带渐变效果）
   */
  private drawSoftBrush(from: Point, to: Point, size: number, hardness: number): void {
    const ctx = this.ctx;

    // 创建径向渐变
    const gradient = ctx.createRadialGradient(to.x, to.y, 0, to.x, to.y, size / 2);

    const alpha = hardness;
    gradient.addColorStop(0, `rgba(255, 0, 0, ${alpha})`);
    gradient.addColorStop(0.5, `rgba(255, 0, 0, ${alpha * 0.5})`);
    gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');

    ctx.beginPath();
    ctx.arc(to.x, to.y, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
  }

  /**
   * 撤销最后一条笔画
   */
  undo(): Stroke | null {
    if (this.strokeHistory.length === 0) {
      return null;
    }

    const lastStroke = this.strokeHistory.pop();
    if (lastStroke) {
      this.redoStack.push(lastStroke);
      this.redrawCanvas();
    }

    return lastStroke;
  }

  /**
   * 重做笔画
   */
  redo(): Stroke | null {
    if (this.redoStack.length === 0) {
      return null;
    }

    const stroke = this.redoStack.pop();
    if (stroke) {
      this.strokeHistory.push(stroke);
      this.redrawCanvas();
    }

    return stroke;
  }

  /**
   * 重绘画布（用于撤销/重做后）
   */
  private redrawCanvas(): void {
    // 清空画布
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 重新绘制所有笔画
    for (const stroke of this.strokeHistory) {
      this.replayStroke(stroke);
    }
  }

  /**
   * 回放笔画
   */
  private replayStroke(stroke: Stroke): void {
    if (stroke.points.length < 2) {return;}

    for (let i = 1; i < stroke.points.length; i++) {
      this.drawStrokeSegment(stroke.points[i - 1], stroke.points[i], stroke.brush);
    }
  }

  /**
   * 清除所有笔画
   */
  clear(): void {
    this.strokeHistory = [];
    this.redoStack = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * 获取当前蒙版数据
   */
  getImageData(): ImageData | null {
    try {
      return this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    } catch {
      return null;
    }
  }

  /**
   * 导出为 Base64
   */
  toDataURL(type: string = 'image/png'): string | null {
    try {
      return this.canvas.toDataURL(type);
    } catch {
      return null;
    }
  }

  /**
   * 获取笔画历史
   */
  getStrokeHistory(): Stroke[] {
    return [...this.strokeHistory];
  }

  /**
   * 设置笔画历史（用于加载保存的蒙版）
   */
  setStrokeHistory(strokes: Stroke[]): void {
    this.strokeHistory = strokes;
    this.redrawCanvas();
  }

  /**
   * 获取是否可以撤销
   */
  canUndo(): boolean {
    return this.strokeHistory.length > 0;
  }

  /**
   * 获取是否可以重做
   */
  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /**
   * 销毁引擎
   */
  destroy(): void {
    this.clear();
    this.strokeHistory = [];
    this.redoStack = [];
  }
}

/**
 * 默认笔刷配置
 */
export const DEFAULT_BRUSH: BrushOptions = {
  type: 'circle',
  size: 20,
  opacity: 0.5,
  hardness: 0.5,
};

/**
 * 笔刷预设
 */
export const BRUSH_PRESETS = {
  small: { ...DEFAULT_BRUSH, size: 10 },
  medium: { ...DEFAULT_BRUSH, size: 20 },
  large: { ...DEFAULT_BRUSH, size: 40 },
  softSmall: { ...DEFAULT_BRUSH, type: 'soft' as BrushType, size: 15, hardness: 0.3 },
  softLarge: { ...DEFAULT_BRUSH, type: 'soft' as BrushType, size: 50, hardness: 0.3 },
  hardEdge: { ...DEFAULT_BRUSH, type: 'square' as BrushType, size: 20 },
} as const;
