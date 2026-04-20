import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);

export interface ImageMetadata {
  prompt?: string;
  negativePrompt?: string;
  steps?: number;
  cfgScale?: number;
  guidance?: number;
  eta?: number | string; // 可能是 inf
  seed?: number;
  width?: number;
  height?: number;
  sampler?: string;
  modelHash?: string;
  modelName?: string;
  rng?: string;
  textEncoder?: string;
  unetModel?: string;
  vaeModel?: string;
  vaeHash?: string;
  clipSkip?: number;
  version?: string;
  loraHashes?: Record<string, string>;
  loraWeights?: Record<string, number>;
  createdAt?: string;
  raw?: any; // 原始数据
}

export class ImageMetadataService {
  private sdCliPath: string;

  constructor(sdCliPath: string) {
    this.sdCliPath = sdCliPath;
  }

  /**
   * 从图像文件中提取元数据
   */
  async extractMetadata(
    imagePath: string,
    options?: {
      format?: 'json' | 'text';
      raw?: boolean;
      all?: boolean;
    },
  ): Promise<ImageMetadata> {
    const { format = 'json', raw = false, all = false } = options || {};

    // 构建命令
    let command = `${this.sdCliPath} -M metadata --image "${imagePath}"`;

    if (format === 'json') {
      command += ' --metadata-format json';
    }

    if (raw) {
      command += ' --metadata-raw';
    }

    if (all) {
      command += ' --metadata-all';
    }

    console.log('[ImageMetadata] 执行命令:', command);

    try {
      const { stdout, stderr } = await execAsync(command, { timeout: 30000 }); // 30秒超时

      if (stderr) {
        console.warn('[ImageMetadata] 警告:', stderr);
      }

      // 解析 JSON 输出
      if (format === 'json') {
        const metadata = JSON.parse(stdout);
        return metadata;
      }

      // 文本格式返回原始字符串
      return { raw: stdout };
    } catch (error: any) {
      console.error('[ImageMetadata] 提取失败:', error);
      throw new Error(`Failed to extract metadata: ${error.message}`);
    }
  }

  /**
   * 批量提取目录下所有图像的元数据
   */
  async batchExtract(
    directory: string,
  ): Promise<Array<{ imagePath: string; metadata: ImageMetadata }>> {
    const fs = await import('fs');
    const files = fs
      .readdirSync(directory)
      .filter((f) => f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg'))
      .map((f) => path.join(directory, f));

    const results = [];
    for (const file of files) {
      try {
        const metadata = await this.extractMetadata(file);
        results.push({ imagePath: file, metadata });
      } catch (error) {
        console.warn(`[ImageMetadata] 跳过文件 ${file}:`, error);
      }
    }

    return results;
  }
}
