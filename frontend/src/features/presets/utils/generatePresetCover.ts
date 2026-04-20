/**
 * 预设封面图片生成工具
 * 使用 Canvas API 自动生成带文字和渐变背景的卡片图片
 */

export interface GenerateCoverOptions {
  name: string;
  description?: string;
  category?: string;
  parameters?: {
    sampler: string;
    steps: number;
    width: number;
    height: number;
  };
}

// 配色方案（按分类）
const COLOR_SCHEMES: Record<string, [string, string]> = {
  style: ['#667eea', '#764ba2'], // 蓝紫渐变
  subject: ['#11998e', '#38ef7d'], // 青绿渐变
  custom: ['#f093fb', '#f5576c'], // 橙红渐变
};

// 默认配色（如果分类不在上述列表中）
const DEFAULT_COLORS: [string, string] = ['#667eea', '#764ba2'];

/**
 * 生成预设封面图片
 * @param options 生成选项
 * @returns base64 格式的 Data URL
 */
export function generatePresetCover(options: GenerateCoverOptions): string {
  const { name, description, category = 'style', parameters } = options;

  // 创建 canvas
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('无法创建 Canvas 上下文');
  }

  // 设置画布尺寸
  const width = 400;
  const height = 300;
  canvas.width = width;
  canvas.height = height;

  // 获取配色方案
  const colors = COLOR_SCHEMES[category] || DEFAULT_COLORS;

  // 绘制渐变背景
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // 添加装饰圆（半透明）
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(width * 0.8, height * 0.2, 80, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(width * 0.2, height * 0.8, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // 绘制分类标签（右上角）
  const categoryLabels: Record<string, string> = {
    style: '风格',
    subject: '主题',
    custom: '自定义',
  };
  const categoryLabel = categoryLabels[category] || category;

  ctx.font = 'bold 14px sans-serif';
  const labelWidth = ctx.measureText(categoryLabel).width + 16;
  const labelX = width - labelWidth - 10;
  const labelY = 10;

  // 标签背景
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.roundRect(labelX, labelY, labelWidth, 24, 4);
  ctx.fill();

  // 标签文字
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(categoryLabel, labelX + labelWidth / 2, labelY + 12);

  // 绘制预设名称（居中，大字）
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 文字换行处理
  const maxWidth = width - 40;
  const lines = wrapText(ctx, name, maxWidth);
  const lineHeight = 32;
  const totalHeight = lines.length * lineHeight;
  const startY = (height - totalHeight) / 2 - 20;

  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, startY + index * lineHeight);
  });

  // 绘制参数摘要（底部小字）
  if (parameters) {
    const paramText = `${parameters.sampler} · ${parameters.steps}步 · ${parameters.width}x${parameters.height}`;
    ctx.font = '12px sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(paramText, width / 2, height - 20);
  }

  // 返回 base64 图片
  return canvas.toDataURL('image/png');
}

/**
 * 文本换行处理
 * @param ctx Canvas 上下文
 * @param text 原始文本
 * @param maxWidth 最大宽度
 * @returns 换行后的文本数组
 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split('');
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const testLine = currentLine + words[i];
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && currentLine !== '') {
      lines.push(currentLine);
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }

  if (currentLine !== '') {
    lines.push(currentLine);
  }

  // 最多显示2行
  return lines.slice(0, 2);
}
