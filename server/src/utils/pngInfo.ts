/**
 * PNG Info 工具 - 处理 PNG 元数据嵌入和读取
 *
 * 功能:
 * - 将生成参数嵌入 PNG tEXt chunk
 * - 从 PNG 读取元数据
 * - 支持 A1111 格式兼容
 */

export interface PngMetadata {
  /** 正向提示词 */
  prompt?: string;
  /** 负向提示词 */
  negativePrompt?: string;
  /** 采样步数 */
  steps?: number;
  /** CFG Scale */
  cfgScale?: number;
  /** 种子 */
  seed?: number;
  /** 图像宽度 */
  width?: number;
  /** 图像高度 */
  height?: number;
  /** 采样器 */
  sampler?: string;
  /** 模型哈希 */
  modelHash?: string;
  /** 模型名称 */
  modelName?: string;
  /** 生成时间 */
  generatedAt?: string;
  /** 原始 A1111 格式参数 */
  rawParams?: string;
}

/**
 * 将参数转换为 A1111 格式字符串
 */
export function formatA1111Params(metadata: PngMetadata): string {
  const parts: string[] = [];

  // 正向提示词
  if (metadata.prompt) {
    parts.push(metadata.prompt);
  }

  // 负向提示词和其他参数
  const negativeParts: string[] = [];

  if (metadata.negativePrompt) {
    negativeParts.push(`Negative prompt: ${metadata.negativePrompt}`);
  }

  // 构建参数字符串
  const paramParts: string[] = [];
  if (metadata.steps !== undefined) paramParts.push(`Steps: ${metadata.steps}`);
  if (metadata.sampler) paramParts.push(`Sampler: ${metadata.sampler}`);
  if (metadata.cfgScale !== undefined) paramParts.push(`CFG scale: ${metadata.cfgScale}`);
  if (metadata.seed !== undefined) paramParts.push(`Seed: ${metadata.seed}`);
  if (metadata.width && metadata.height) {
    paramParts.push(`Size: ${metadata.width}x${metadata.height}`);
  }
  if (metadata.modelName) paramParts.push(`Model: ${metadata.modelName}`);
  if (metadata.modelHash) paramParts.push(`Model hash: ${metadata.modelHash}`);
  if (metadata.generatedAt) paramParts.push(`Generated at: ${metadata.generatedAt}`);

  if (paramParts.length > 0) {
    negativeParts.push(paramParts.join(', '));
  }

  return parts.concat(negativeParts).join('\n');
}

/**
 * 解析 A1111 格式字符串
 */
export function parseA1111Params(text: string): PngMetadata {
  const metadata: PngMetadata = {};
  const lines = text.split('\n');

  if (lines.length === 0) return metadata;

  // 第一行是正向提示词
  metadata.prompt = lines[0].trim();

  // 解析后续行
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();

    if (!line) continue;

    // 负向提示词
    if (line.startsWith('Negative prompt:')) {
      metadata.negativePrompt = line.substring(16).trim();
      continue;
    }

    // 参数字段
    const params = line.split(',').map((p) => p.trim());
    for (const param of params) {
      parseParameter(param, metadata);
    }
  }

  // 保存原始参数
  metadata.rawParams = text;

  return metadata;
}

/**
 * 解析单个参数
 */
function parseParameter(param: string, metadata: PngMetadata): void {
  const colonIndex = param.indexOf(':');
  if (colonIndex === -1) return;

  const key = param.substring(0, colonIndex).trim();
  const value = param.substring(colonIndex + 1).trim();

  switch (key.toLowerCase()) {
    case 'steps':
      metadata.steps = parseInt(value, 10);
      break;
    case 'sampler':
      metadata.sampler = value;
      break;
    case 'cfg scale':
      metadata.cfgScale = parseFloat(value);
      break;
    case 'seed':
      metadata.seed = parseInt(value, 10);
      break;
    case 'size':
      const [width, height] = value.split('x').map((v) => parseInt(v.trim(), 10));
      metadata.width = width;
      metadata.height = height;
      break;
    case 'model':
      metadata.modelName = value;
      break;
    case 'model hash':
      metadata.modelHash = value;
      break;
    case 'generated at':
      metadata.generatedAt = value;
      break;
  }
}

/**
 * 将元数据写入 PNG (Node.js/Bun 环境)
 */
export async function writePngMetadata(imagePath: string, metadata: PngMetadata): Promise<void> {
  try {
    // 在 Bun 环境中使用内置的 fs 模块
    const fs = await import('fs');
    const pngChunks = await createPngChunks(metadata);

    // 读取原始 PNG
    const buffer = fs.readFileSync(imagePath);

    // 插入 tEXt chunks 在 IHDR 之后
    const ihdrEnd = buffer.indexOf(Buffer.from('IHDR')) + 4;
    const ihdrChunkEnd = ihdrEnd + readUint32BE(buffer, ihdrEnd) + 4; // +4 for CRC

    // 构建新文件
    const newBuffer = Buffer.concat([
      buffer.slice(0, ihdrChunkEnd),
      pngChunks,
      buffer.slice(ihdrChunkEnd),
    ]);

    // 写回文件
    fs.writeFileSync(imagePath, newBuffer);

    console.log('[PNG Info] 元数据已写入:', imagePath);
  } catch (error) {
    console.error('[PNG Info] 写入元数据失败:', error);
    throw error;
  }
}

/**
 * 从 PNG 读取元数据 (Node.js/Bun 环境)
 */
export async function readPngMetadata(imagePath: string): Promise<PngMetadata | null> {
  try {
    const fs = await import('fs');
    const buffer = fs.readFileSync(imagePath);

    // 查找 tEXt chunks
    const texts = extractTextChunks(buffer);

    if (texts.length === 0) {
      return null;
    }

    // 合并所有文本 chunk
    const fullText = texts.join('\n');

    // 解析参数
    return parseA1111Params(fullText);
  } catch (error) {
    console.error('[PNG Info] 读取元数据失败:', error);
    return null;
  }
}

/**
 * 创建 PNG tEXt chunks
 */
function createPngChunks(metadata: PngMetadata): Buffer {
  const textData = formatA1111Params(metadata);
  const chunks: Buffer[] = [];

  // 可以分成多个 chunk 以避免过大
  const maxChunkSize = 65535; // PNG chunk 最大大小

  let offset = 0;
  let chunkIndex = 0;

  while (offset < textData.length) {
    const chunkSize = Math.min(maxChunkSize, textData.length - offset);
    const chunkData = textData.substring(offset, offset + chunkSize);

    const keyword = chunkIndex === 0 ? 'parameters' : `parameters${chunkIndex}`;
    const chunk = createTextChunk(keyword, chunkData);
    chunks.push(chunk);

    offset += chunkSize;
    chunkIndex++;
  }

  return Buffer.concat(chunks);
}

/**
 * 创建单个 tEXt chunk
 */
function createTextChunk(keyword: string, text: string): Buffer {
  const keywordBuffer = Buffer.from(keyword, 'utf-8');
  const textBuffer = Buffer.from(text, 'utf-8');

  // tEXt chunk 格式：keyword + null separator + text
  const dataLength = keywordBuffer.length + 1 + textBuffer.length;
  const dataBuffer = Buffer.alloc(dataLength);

  keywordBuffer.copy(dataBuffer);
  dataBuffer.writeUInt8(0, keywordBuffer.length); // null separator
  textBuffer.copy(dataBuffer, keywordBuffer.length + 1);

  return createChunk('tEXt', dataBuffer);
}

/**
 * 创建 PNG chunk
 */
function createChunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, 'ascii');
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(data.length, 0);

  // 计算 CRC (type + data)
  const crcData = Buffer.concat([typeBuffer, data]);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(crcData), 0);

  return Buffer.concat([lengthBuffer, typeBuffer, data, crcBuffer]);
}

/**
 * 从 PNG 提取 tEXt chunks
 */
function extractTextChunks(buffer: Buffer): string[] {
  const texts: string[] = [];
  let offset = 8; // Skip PNG signature

  while (offset < buffer.length) {
    const length = readUint32BE(buffer, offset);
    const type = buffer.slice(offset + 4, offset + 8).toString('ascii');
    const data = buffer.slice(offset + 8, offset + 8 + length);

    if (type === 'tEXt') {
      const text = parseTextChunk(data);
      if (text) {
        texts.push(text);
      }
    }

    // Skip CRC
    offset += 12 + length;
  }

  return texts;
}

/**
 * 解析 tEXt chunk 数据
 */
function parseTextChunk(data: Buffer): string {
  // 查找 null separator
  let separatorIndex = -1;
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 0) {
      separatorIndex = i;
      break;
    }
  }

  if (separatorIndex === -1) return '';

  // keyword 在 null 之前，text 在 null 之后
  const text = data.slice(separatorIndex + 1).toString('utf-8');
  return text;
}

/**
 * 读取 Uint32 BE
 */
function readUint32BE(buffer: Buffer, offset: number): number {
  return buffer.readUInt32BE(offset);
}

/**
 * CRC32 计算
 */
function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  const table = getCrc32Table();

  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * 获取 CRC32 表
 */
const crc32TableCache: number[] | null = null;

function getCrc32Table(): number[] {
  if (crc32TableCache) return crc32TableCache;

  const table = new Array(256);

  for (let i = 0; i < 256; i++) {
    let crc = i;
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }

  return table;
}

// 初始化 CRC 表
getCrc32Table();

export default {
  formatA1111Params,
  parseA1111Params,
  writePngMetadata,
  readPngMetadata,
};
