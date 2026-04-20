import { Hono } from 'hono';
import { ImageMetadataService, type ImageMetadata } from '../../services/imageMetadataService';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

const metadataRouter = new Hono();

// 初始化服务(从配置读取 sd-cli 路径)
let metadataService: ImageMetadataService;

async function getMetadataService(): Promise<ImageMetadataService> {
  if (!metadataService) {
    const { db } = await import('../../db/database');
    const { settings } = await import('../../db/schema');
    const { eq } = await import('drizzle-orm');

    const setting = await db.query.settings.findFirst({
      where: eq(settings.key, 'paths.sdCppPath'),
    });

    const sdCliPath = setting?.value || 'stable-diffusion';
    metadataService = new ImageMetadataService(sdCliPath);
  }
  return metadataService;
}

/**
 * POST /api/v1/metadata/extract - 从上传的图像提取元数据
 */
metadataRouter.post('/extract', async (c) => {
  try {
    // 手动处理文件上传(不使用 multer)
    const formData = await c.req.formData();
    const file = formData.get('image') as File | null;

    if (!file) {
      return c.json({ success: false, error: '未提供图像文件' }, 400);
    }

    // 保存临时文件
    const tempDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const tempPath = path.join(tempDir, `${randomUUID()}_${file.name}`);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(tempPath, buffer);

    const service = await getMetadataService();
    const metadata = await service.extractMetadata(tempPath, {
      format: 'json',
      all: true,
    });

    // 清理临时文件
    fs.unlinkSync(tempPath);

    return c.json({
      success: true,
      data: metadata,
    });
  } catch (error: any) {
    console.error('[MetadataAPI] 提取失败:', error);
    return c.json({ success: false, error: error.message }, 500);
  }
});

/**
 * GET /api/v1/metadata/history/:taskId - 获取历史任务的图像元数据
 */
metadataRouter.get('/history/:taskId', async (c) => {
  try {
    const taskId = c.req.param('taskId');

    // 从数据库获取任务信息
    const { db } = await import('../../db/database');
    const { generationHistory } = await import('../../db/schema');
    const { eq } = await import('drizzle-orm');

    const task = await db.query.generationHistory.findFirst({
      where: eq(generationHistory.taskId, taskId),
    });

    if (!task) {
      return c.json({ success: false, error: '任务不存在' }, 404);
    }

    // 获取图片路径：优先使用 outputPath，其次从 imageUrl 推导
    let imagePath: string | null = task.outputPath || null;
    
    if (!imagePath && task.imageUrl) {
      // 从 imageUrl 中提取文件名（如：/api/v1/files/output/task_xxx_txt2img_0.png -> task_xxx_txt2img_0.png）
      const fileName = task.imageUrl.split('/').pop();
      if (fileName) {
        const outputsDir = path.join(process.cwd(), 'outputs');
        imagePath = path.join(outputsDir, fileName);
      }
    }

    if (!imagePath || !fs.existsSync(imagePath)) {
      return c.json({ success: false, error: '任务无输出图像或文件不存在' }, 404);
    }

    const service = await getMetadataService();
    const rawMetadata = await service.extractMetadata(imagePath, {
      format: 'json',
      all: true,
    });

    // 解析 sd.cpp 返回的 chunk 格式数据
    const metadata = parseSdCppMetadata(rawMetadata);

    return c.json({
      success: true,
      data: metadata,
    });
  } catch (error: any) {
    console.error('[MetadataAPI] 获取历史元数据失败:', error);
    return c.json({ success: false, error: error.message }, 500);
  }
});

/**
 * POST /api/v1/metadata/batch-scan - 批量扫描目录
 */
metadataRouter.post('/batch-scan', async (c) => {
  try {
    const { directory } = await c.req.json();

    if (!directory || !fs.existsSync(directory)) {
      return c.json({ success: false, error: '目录不存在' }, 400);
    }

    const service = await getMetadataService();
    const results = await service.batchExtract(directory);

    return c.json({
      success: true,
      data: results,
      count: results.length,
    });
  } catch (error: any) {
    console.error('[MetadataAPI] 批量扫描失败:', error);
    return c.json({ success: false, error: error.message }, 500);
  }
});

/**
 * 解析 sd.cpp 返回的 chunk 格式 metadata 为结构化数据
 */
function parseSdCppMetadata(rawData: any): ImageMetadata {
  const metadata: ImageMetadata = {};

  if (!rawData?.entries) {
    return metadata;
  }

  // 查找 tEXt chunk 中的 parameters
  const textChunk = rawData.entries.find(
    (entry: any) => entry.name === 'tEXt' && entry.data?.keyword === 'parameters'
  );

  if (!textChunk?.data?.text) {
    return metadata;
  }

  const text = textChunk.data.text;

  // 解析 prompt（第一行）
  const lines = text.split('\n');
  if (lines.length > 0) {
    metadata.prompt = lines[0].trim();
  }

  // 解析第二行的参数
  if (lines.length > 1) {
    const paramsStr = lines.slice(1).join('\n');

    // 解析 Steps
    const stepsMatch = paramsStr.match(/Steps:\s*(\d+)/i);
    if (stepsMatch) {
      metadata.steps = parseInt(stepsMatch[1], 10);
    }

    // 解析 CFG scale
    const cfgMatch = paramsStr.match(/CFG scale:\s*([\d.]+)/i);
    if (cfgMatch) {
      metadata.cfgScale = parseFloat(cfgMatch[1]);
    }

    // 解析 Guidance
    const guidanceMatch = paramsStr.match(/Guidance:\s*([\d.e+-]+)/i);
    if (guidanceMatch && guidanceMatch[1] !== 'inf') {
      metadata.guidance = parseFloat(guidanceMatch[1]);
    }

    // 解析 Eta
    const etaMatch = paramsStr.match(/Eta:\s*([\d.e+-]+)/i);
    if (etaMatch) {
      metadata.eta = etaMatch[1];
    }

    // 解析 Seed
    const seedMatch = paramsStr.match(/Seed:\s*(\d+)/i);
    if (seedMatch) {
      metadata.seed = parseInt(seedMatch[1], 10);
    }

    // 解析 Size
    const sizeMatch = paramsStr.match(/Size:\s*(\d+)x(\d+)/i);
    if (sizeMatch) {
      metadata.width = parseInt(sizeMatch[1], 10);
      metadata.height = parseInt(sizeMatch[2], 10);
    }

    // 解析 Sampler
    const samplerMatch = paramsStr.match(/Sampler:\s*([^,]+)/i);
    if (samplerMatch) {
      metadata.sampler = samplerMatch[1].trim();
    }

    // 解析 Model
    const modelMatch = paramsStr.match(/Model:\s*([^,]*)/i);
    if (modelMatch) {
      metadata.modelName = modelMatch[1].trim() || '(empty)';
    }

    // 解析 RNG
    const rngMatch = paramsStr.match(/RNG:\s*([^,]+)/i);
    if (rngMatch) {
      metadata.rng = rngMatch[1].trim();
    }

    // 解析 TE (Text Encoder)
    const teMatch = paramsStr.match(/TE:\s*([^,]+)/i);
    if (teMatch) {
      metadata.textEncoder = teMatch[1].trim();
    }

    // 解析 Unet
    const unetMatch = paramsStr.match(/Unet:\s*([^,]+)/i);
    if (unetMatch) {
      metadata.unetModel = unetMatch[1].trim();
    }

    // 解析 VAE
    const vaeMatch = paramsStr.match(/VAE:\s*([^,]+)/i);
    if (vaeMatch) {
      metadata.vaeModel = vaeMatch[1].trim();
    }

    // 解析 Version
    const versionMatch = paramsStr.match(/Version:\s*(.+)/i);
    if (versionMatch) {
      metadata.version = versionMatch[1].trim();
    }
  }

  return metadata;
}

export { metadataRouter };
