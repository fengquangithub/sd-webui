/**
 * 预览图解析器
 * 从 sd-cpp 输出中提取中间预览图
 */

import { EventEmitter } from 'events';
import { promises as fs } from 'fs';
import path from 'path';

export interface PreviewImage {
  taskId: string;
  step: number;
  progress: number;
  imageData: string; // base64
  timestamp: number;
}

export interface PreviewParserOptions {
  enabled: boolean;
  frequency: number; // 每 N 步解析一次
  quality: 'low' | 'medium' | 'high';
  maxSize: number;
}

/**
 * 预览图解析器
 */
export class PreviewParser extends EventEmitter {
  private options: PreviewParserOptions;
  private lastPreviewStep: Map<string, number>; // 每个任务上次发送预览的步数

  constructor(options?: Partial<PreviewParserOptions>) {
    super();
    this.options = {
      enabled: true,
      frequency: 2,
      quality: 'medium',
      maxSize: 512,
      ...options,
    };
    this.lastPreviewStep = new Map();
  }

  /**
   * 更新配置
   */
  updateOptions(options: Partial<PreviewParserOptions>) {
    this.options = { ...this.options, ...options };
  }

  /**
   * 处理输出行，检测是否包含预览图信息
   */
  processOutputLine(taskId: string, line: string): void {
    if (!this.options.enabled) return;

    // 解析进度信息
    const progressMatch = line.match(/Step\s+(\d+)\s*\/\s*(\d+)\s*\((\d+)%\)/i);
    if (progressMatch) {
      const step = parseInt(progressMatch[1]);
      const totalSteps = parseInt(progressMatch[2]);
      const progress = parseInt(progressMatch[3]);

      // 检查是否应该发送预览
      if (this.shouldSendPreview(step)) {
        this.emit('preview_needed', {
          taskId,
          step,
          progress,
          totalSteps,
        });
      }
    }
  }

  /**
   * 判断是否应该发送预览
   */
  private shouldSendPreview(currentStep: number): boolean {
    return currentStep % this.options.frequency === 0;
  }

  /**
   * 从临时文件读取并转换预览图
   */
  async loadPreviewFromFile(
    taskId: string,
    filePath: string,
    step: number,
    progress: number,
  ): Promise<PreviewImage | null> {
    try {
      // 读取图片文件
      const imageBuffer = await fs.readFile(filePath);

      // 转换为 base64
      const base64 = imageBuffer.toString('base64');

      // 如果需要调整尺寸或质量，这里可以集成 sharp
      // const resized = await sharp(imageBuffer)
      //   .resize(this.options.maxSize, this.options.maxSize, { fit: 'inside' })
      //   .jpeg({ quality: this.getQualityValue() })
      //   .toBuffer();

      const preview: PreviewImage = {
        taskId,
        step,
        progress,
        imageData: `data:image/jpeg;base64,${base64}`,
        timestamp: Date.now(),
      };

      this.lastPreviewStep.set(taskId, step);
      this.emit('preview_ready', preview);

      return preview;
    } catch (error) {
      console.error(`Failed to load preview from ${filePath}:`, error);
      return null;
    }
  }

  /**
   * 获取质量对应的 JPEG 压缩值
   */
  private getQualityValue(): number {
    switch (this.options.quality) {
      case 'low':
        return 50;
      case 'medium':
        return 75;
      case 'high':
        return 90;
      default:
        return 75;
    }
  }

  /**
   * 重置任务状态
   */
  resetTask(taskId: string) {
    this.lastPreviewStep.delete(taskId);
  }

  /**
   * 启用/禁用预览
   */
  setEnabled(enabled: boolean) {
    this.options.enabled = enabled;
  }

  /**
   * 设置预览频率
   */
  setFrequency(frequency: number) {
    this.options.frequency = Math.max(1, Math.floor(frequency));
  }
}

export default PreviewParser;
