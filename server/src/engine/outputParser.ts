/**
 * 输出解析器 - 解析 stable-diffusion.cpp 的命令行输出
 *
 * 功能:
 * - 解析进度百分比
 * - 检测错误信息
 * - 提取生成参数
 * - 识别完成状态
 */

export interface ParseResult {
  /** 当前进度 (0-100) */
  progress?: number;
  /** 是否检测到错误 */
  hasError: boolean;
  /** 错误消息 */
  errorMessage?: string;
  /** 是否完成 */
  isComplete: boolean;
  /** 生成的文件路径 */
  outputPath?: string;
  /** 额外信息 */
  metadata?: Record<string, any>;
  /** 阶段时间（秒） */
  stageTime?: number;
  /** 总时间（秒） */
  totalTime?: number;
}

export class OutputParser {
  private progressPatterns = [
    // "Sampling: 45%|████▌     | 20/50 [00:15<00:22]"
    /Sampling:\s+(\d+)%/,
    // "Progress: 60%"
    /Progress:\s*(\d+)%/,
    // "|██████      | 30/50"
    /\|.*?\|\s*(\d+)\/(\d+)/,
  ];

  private errorPatterns = [
    // OOM 错误
    /out of memory/i,
    /OOM/i,
    /cannot allocate memory/i,
    // CUDA 错误
    /CUDA error/i,
    /cudaError/i,
    // 一般错误
    /error:/i,
    /failed to/i,
    /exception/i,
    /fatal/i,
  ];

  private completionPatterns = [
    // 正常完成
    /completed in\s+[\d.]+s/i,
    /generation complete/i,
    /saved to:/i,
    /output:/i,
    // 文件写入
    /writing image.*?\.png/i,
    // 采样完成
    /sampling completed/i,
    // 生成完成
    /generating \d+ latent images completed/i,
    // 解码完成
    /decode_first_stage completed/i,
    // 图像保存
    /save result image.*?success/i,
    /images saved/i,
    // 视频生成完成
    /video generation completed/i,
    /video saved/i,
  ];

  private outputPathPatterns = [
    // 优先匹配 upscaled 路径
    /(\/[\w./-]*upscaled[\w./-]*\.png)/i,
    // "saved to: output/image_001.png"
    /saved to:\s*(.+\.png)/i,
    // "output: ./outputs/xxx.png"
    /output:\s*(.+\.png)/i,
    // "writing image to: xxx.png"
    /writing image.*?to:\s*(.+\.png)/i,
    // 直接的文件路径（兜底）
    /(\/[\w./-]+\.png)/i,
  ];

  /**
   * 解析单行输出
   */
  parseLine(line: string): ParseResult {
    const result: ParseResult = {
      hasError: false,
      isComplete: false,
    };

    // 检查错误
    const errorMatch = this.checkErrors(line);
    if (errorMatch) {
      result.hasError = true;
      result.errorMessage = errorMatch;
      return result;
    }

    // 检查进度
    const progress = this.extractProgress(line);
    if (progress !== null) {
      result.progress = progress;
    }

    // 提取时间信息
    const stageTime = this.extractStageTime(line);
    if (stageTime !== null) {
      result.stageTime = stageTime;
    }

    const totalTime = this.extractTotalTime(line);
    if (totalTime !== null) {
      result.totalTime = totalTime;
    }

    // 检查完成状态
    if (this.checkCompletion(line)) {
      result.isComplete = true;
    }

    // 提取输出路径
    const outputPath = this.extractOutputPath(line);
    if (outputPath) {
      result.outputPath = outputPath;
      result.isComplete = true;
    }

    return result;
  }

  /**
   * 解析多行输出
   */
  parseOutput(lines: string[]): ParseResult {
    const combinedResult: ParseResult = {
      hasError: false,
      isComplete: false,
      metadata: {},
    };

    let lastProgress = 0;
    const errors: string[] = [];

    for (const line of lines) {
      const result = this.parseLine(line);

      if (result.hasError && result.errorMessage) {
        errors.push(result.errorMessage);
      }

      if (result.progress !== undefined) {
        lastProgress = Math.max(lastProgress, result.progress);
      }

      if (result.isComplete) {
        combinedResult.isComplete = true;
      }

      if (result.outputPath) {
        combinedResult.outputPath = result.outputPath;
      }
    }

    // 合并结果
    if (errors.length > 0) {
      combinedResult.hasError = true;
      combinedResult.errorMessage = errors.join('; ');
    }

    if (lastProgress > 0) {
      combinedResult.progress = lastProgress;
    }

    return combinedResult;
  }

  /**
   * 检查错误
   */
  private checkErrors(line: string): string | null {
    for (const pattern of this.errorPatterns) {
      const match = line.match(pattern);
      if (match) {
        // 提取完整的错误消息
        const errorLine = line.trim();
        console.error(`[OutputParser] 检测到错误：${errorLine}`);
        return errorLine;
      }
    }
    return null;
  }

  /**
   * 提取进度百分比
   */
  private extractProgress(line: string): number | null {
    for (const pattern of this.progressPatterns) {
      const match = line.match(pattern);
      if (match) {
        // 处理第一种格式：直接百分比
        if (match[1]) {
          const progress = parseInt(match[1], 10);
          if (!isNaN(progress) && progress >= 0 && progress <= 100) {
            return progress;
          }
        }

        // 处理第二种格式：分数形式
        if (match[2]) {
          const current = parseInt(match[1]!, 10);
          const total = parseInt(match[2], 10);
          if (!isNaN(current) && !isNaN(total) && total > 0) {
            return Math.round((current / total) * 100);
          }
        }
      }
    }
    return null;
  }

  /**
   * 检查是否完成
   */
  private checkCompletion(line: string): boolean {
    for (const pattern of this.completionPatterns) {
      if (pattern.test(line)) {
        console.log(`[OutputParser] 检测到完成状态：${line.trim()}`);
        return true;
      }
    }
    return false;
  }

  /**
   * 提取输出文件路径
   */
  extractOutputPath(line: string): string | null {
    // 匹配输出路径（按优先级）

    // 0. 视频文件：video_taskId.mp4
    const videoMatch = line.match(/(\/[\w./-]*video_[\d]+_[\w]+\.mp4)/i);
    if (videoMatch && videoMatch[1]) {
      const path = videoMatch[1].trim();
      console.log(`[OutputParser] 提取输出路径（视频）：${path}`);
      return path;
    }

    // 0.1 视频帧：video_taskId_frame_0.png
    const videoFrameMatch = line.match(/(\/[\w./-]*video_[\d]+_[\w]+_frame_\d+\.png)/i);
    if (videoFrameMatch && videoFrameMatch[1]) {
      const path = videoFrameMatch[1].trim();
      console.log(`[OutputParser] 提取输出路径（视频帧）：${path}`);
      return path;
    }

    // 1. 超分辨率：task_1775538626189_abc1234_upscaled_0.png
    const upscaleMatch = line.match(/(\/[\w./-]*task_[\d]+_[\w]+_upscaled_\d+\.png)/i);
    if (upscaleMatch && upscaleMatch[1]) {
      const path = upscaleMatch[1].trim();
      console.log(`[OutputParser] 提取输出路径（超分辨率）：${path}`);
      return path;
    }

    // 2. 文生图：task_1775538626189_abc1234_txt2img_0.png
    const txt2imgMatch = line.match(/(\/[\w./-]*task_[\d]+_[\w]+_txt2img_\d+\.png)/i);
    if (txt2imgMatch && txt2imgMatch[1]) {
      const path = txt2imgMatch[1].trim();
      console.log(`[OutputParser] 提取输出路径（文生图）：${path}`);
      return path;
    }

    // 3. 图生图：task_1775538626189_abc1234_img2img_0.png
    const img2imgMatch = line.match(/(\/[\w./-]*task_[\d]+_[\w]+_img2img_\d+\.png)/i);
    if (img2imgMatch && img2imgMatch[1]) {
      const path = img2imgMatch[1].trim();
      console.log(`[OutputParser] 提取输出路径（图生图）：${path}`);
      return path;
    }

    // 4. 图像修复：task_1775538626189_abc1234_inpaint_0.png
    const inpaintMatch = line.match(/(\/[\w./-]*task_[\d]+_[\w]+_inpaint_\d+\.png)/i);
    if (inpaintMatch && inpaintMatch[1]) {
      const path = inpaintMatch[1].trim();
      console.log(`[OutputParser] 提取输出路径（图像修复）：${path}`);
      return path;
    }

    // 5. 兜底：匹配 output:/saved to:/writing image to: 等格式
    const patterns = [
      /saved to:\s*(.+\.png)/i,
      /output:\s*(.+\.png)/i,
      /writing image.*?to:\s*(.+\.png)/i,
    ];

    for (const pattern of patterns) {
      const match = line.match(pattern);
      if (match && match[1]) {
        const path = match[1].trim();
        // 过滤掉 _preview 等非输出文件
        if (!path.includes('_preview')) {
          console.log(`[OutputParser] 提取输出路径（兜底）：${path}`);
          return path;
        }
      }
    }

    return null;
  }

  /**
   * 提取阶段时间（秒）
   */
  private extractStageTime(line: string): number | null {
    // 匹配 "taking X.XXs" 格式
    const takingMatch = line.match(/taking\s+([\d.]+)\s*s/i);
    if (takingMatch && takingMatch[1]) {
      const time = parseFloat(takingMatch[1]);
      if (!isNaN(time)) {
        console.log(`[OutputParser] 提取阶段时间：${time}s`);
        return time;
      }
    }

    // 匹配 "loaded in X.XX sec" 格式
    const loadedMatch = line.match(/loaded in\s+([\d.]+)\s*sec/i);
    if (loadedMatch && loadedMatch[1]) {
      const time = parseFloat(loadedMatch[1]);
      if (!isNaN(time)) {
        console.log(`[OutputParser] 提取加载时间：${time}s`);
        return time;
      }
    }

    return null;
  }

  /**
   * 提取总时间（秒）
   */
  private extractTotalTime(line: string): number | null {
    // 匹配 "generate_image completed in X.XXs" 格式
    const completedInMatch = line.match(/completed in\s+([\d.]+)\s*s/i);
    if (completedInMatch && completedInMatch[1]) {
      const time = parseFloat(completedInMatch[1]);
      if (!isNaN(time)) {
        console.log(`[OutputParser] 提取总时间：${time}s`);
        return time;
      }
    }

    return null;
  }

  /**
   * 解析特定的稳定扩散参数
   */
  parseParameters(line: string): Record<string, any> | null {
    const params: Record<string, any> = {};

    // 解析步数
    const stepsMatch = line.match(/steps[:\s]+(\d+)/i);
    if (stepsMatch && stepsMatch[1]) {
      params.steps = parseInt(stepsMatch[1], 10);
    }

    // 解析 CFG scale
    const cfgMatch = line.match(/cfg(?:scale)?[:\s]+([\d.]+)/i);
    if (cfgMatch && cfgMatch[1]) {
      params.cfgScale = parseFloat(cfgMatch[1]);
    }

    // 解析种子
    const seedMatch = line.match(/seed[:\s]+(\d+)/i);
    if (seedMatch && seedMatch[1]) {
      params.seed = parseInt(seedMatch[1], 10);
    }

    // 解析采样器
    const samplerMatch = line.match(/sampler[:\s]+(\w+)/i);
    if (samplerMatch && samplerMatch[1]) {
      params.sampler = samplerMatch[1];
    }

    // 解析尺寸
    const sizeMatch = line.match(/(\d+)x(\d+)/i);
    if (sizeMatch && sizeMatch[1] && sizeMatch[2]) {
      params.width = parseInt(sizeMatch[1], 10);
      params.height = parseInt(sizeMatch[2], 10);
    }

    return Object.keys(params).length > 0 ? params : null;
  }

  /**
   * 清理 ANSI 转义码
   */
  static cleanAnsiCodes(text: string): string {
    // 移除 ANSI 颜色码和控制字符
    return text.replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '');
  }

  /**
   * 格式化输出用于显示
   */
  static formatOutput(line: string): string {
    const cleaned = this.cleanAnsiCodes(line);
    return cleaned.trim();
  }
}

export default OutputParser;
