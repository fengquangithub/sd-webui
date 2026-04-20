import { Hono } from 'hono';
import { writeFile, mkdir, readdir, stat, unlink } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export const filesRouter = new Hono();

// 允许的文件类型
const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
];

// 最大文件大小（50MB）
const MAX_FILE_SIZE = 50 * 1024 * 1024;

/**
 * POST /api/v1/files/upload
 * 上传文件
 */
filesRouter.post('/upload', async (c) => {
  try {
    const body = await c.req.parseBody();
    const file = body['file'] as File | undefined;

    if (!file || !(file instanceof File)) {
      return c.json(
        { success: false, error: '未找到文件，请使用 multipart/form-data 格式上传' },
        400,
      );
    }

    // 验证文件类型
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return c.json(
        {
          success: false,
          error: `不支持的文件格式：${file.type}，支持的格式：${ALLOWED_MIME_TYPES.join(', ')}`,
        },
        400,
      );
    }

    // 验证文件大小
    if (file.size > MAX_FILE_SIZE) {
      return c.json(
        {
          success: false,
          error: `文件大小超过限制（${(file.size / 1024 / 1024).toFixed(2)}MB > 50MB）`,
        },
        400,
      );
    }

    // 生成唯一文件名
    const ext = file.name.split('.').pop() || 'png';
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 15);
    const filename = `${timestamp}_${randomStr}.${ext}`;

    // 确保上传目录存在
    const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
    await mkdir(uploadDir, { recursive: true });

    // 保存文件
    const filePath = path.join(uploadDir, filename);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await writeFile(filePath, buffer);

    // 返回文件信息
    const fileUrl = `/api/v1/files/image/${filename}`;

    console.log(`[FileUpload] 文件上传成功：${filename}, 大小：${file.size} bytes`);
    console.log(`[FileUpload] 文件路径：${filePath}`);

    return c.json({
      success: true,
      data: {
        filename,
        originalName: file.name,
        size: file.size,
        type: file.type,
        url: fileUrl,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('[FileUpload] 上传失败:', error);
    const message = error instanceof Error ? error.message : '上传失败';
    return c.json({ success: false, error: message }, 500);
  }
});

/**
 * GET /api/v1/files/image/:filename
 * 获取图片文件
 */
filesRouter.get('/image/:filename', async (c) => {
  try {
    const { filename } = c.req.param();

    // 防止路径遍历攻击
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return c.json({ success: false, error: '无效的文件名' }, 400);
    }

    const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
    const filePath = path.join(uploadDir, filename);

    // 检查文件是否存在
    if (!existsSync(filePath)) {
      return c.json({ success: false, error: '文件不存在' }, 404);
    }

    // 读取文件
    const file = await Bun.file(filePath).arrayBuffer();

    // 根据扩展名确定 Content-Type
    const ext = path.extname(filename).toLowerCase();
    const contentTypeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
    };
    const contentType = contentTypeMap[ext] || 'application/octet-stream';

    return c.body(file, 200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
  } catch (error) {
    console.error('[FileUpload] 获取文件失败:', error);
    const message = error instanceof Error ? error.message : '获取文件失败';
    return c.json({ success: false, error: message }, 500);
  }
});

/**
 * GET /api/v1/files/list
 * 获取上传文件列表
 */
filesRouter.get('/list', async (c) => {
  try {
    const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');

    if (!existsSync(uploadDir)) {
      return c.json({
        success: true,
        data: { files: [], total: 0 },
      });
    }

    const files = await readdir(uploadDir);
    const fileList: Array<{
      filename: string;
      size: number;
      uploadedAt: string;
      url: string;
    }> = [];

    for (const filename of files) {
      const filePath = path.join(uploadDir, filename);
      const stats = await stat(filePath);

      if (stats.isFile()) {
        fileList.push({
          filename,
          size: stats.size,
          uploadedAt: stats.mtime.toISOString(),
          url: `/api/v1/files/image/${filename}`,
        });
      }
    }

    // 按修改时间倒序排序
    fileList.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

    return c.json({
      success: true,
      data: {
        files: fileList,
        total: fileList.length,
      },
    });
  } catch (error) {
    console.error('[FileUpload] 获取文件列表失败:', error);
    const message = error instanceof Error ? error.message : '获取文件列表失败';
    return c.json({ success: false, error: message }, 500);
  }
});

/**
 * DELETE /api/v1/files/:filename
 * 删除文件
 */
filesRouter.delete('/:filename', async (c) => {
  try {
    const { filename } = c.req.param();

    // 防止路径遍历攻击
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return c.json({ success: false, error: '无效的文件名' }, 400);
    }

    const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
    const filePath = path.join(uploadDir, filename);

    if (!existsSync(filePath)) {
      return c.json({ success: false, error: '文件不存在' }, 404);
    }

    await unlink(filePath);
    console.log(`[FileUpload] 文件已删除：${filename}`);

    return c.json({
      success: true,
      message: '文件已删除',
    });
  } catch (error) {
    console.error('[FileUpload] 删除文件失败:', error);
    const message = error instanceof Error ? error.message : '删除文件失败';
    return c.json({ success: false, error: message }, 500);
  }
});

/**
 * GET /api/v1/files/output/:filename
 * 获取输出文件（预览图片、生成结果等）
 */
filesRouter.get('/output/:filename', async (c) => {
  try {
    const { filename } = c.req.param();

    // 防止路径遍历攻击
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return c.json({ success: false, error: '无效的文件名' }, 400);
    }

    const outputsDir = path.join(process.cwd(), 'outputs');
    const filePath = path.join(outputsDir, filename);

    // 检查文件是否存在
    if (!existsSync(filePath)) {
      return c.json({ success: false, error: '文件不存在' }, 404);
    }

    // 读取文件
    const file = await Bun.file(filePath).arrayBuffer();

    // 根据扩展名确定 Content-Type
    const ext = path.extname(filename).toLowerCase();
    const contentTypeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
    };
    const contentType = contentTypeMap[ext] || 'application/octet-stream';

    return c.body(file, 200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
  } catch (error) {
    console.error('[FileOutput] 获取文件失败:', error);
    const message = error instanceof Error ? error.message : '获取文件失败';
    return c.json({ success: false, error: message }, 500);
  }
});

export default filesRouter;