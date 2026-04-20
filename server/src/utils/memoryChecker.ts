import * as os from 'os';

/**
 * 内存检查结果
 */
export interface MemoryCheckResult {
  hasEnoughMemory: boolean;
  totalMemory: number; // GB
  usedMemory: number; // GB
  freeMemory: number; // GB
  memoryUsagePercent: number; // 百分比
  estimatedRequiredMemory: number; // 估算需要的内存 GB
  recommendation: string; // 建议信息
}

/**
 * 不同任务的预估内存需求（GB）
 */
const MEMORY_REQUIREMENTS = {
  txt2img: 6,    // 文生图
  img2img: 7,    // 图生图
  inpaint: 8,    // 局部重绘
  upscale: 10,   // 超分
  video: 12,     // 视频生成
  quantize: 2,   // 模型量化（只需要加载模型并转换，不需要推理）
};

/**
 * 安全内存阈值（保留的最小空闲内存 GB）
 */
const SAFE_MEMORY_THRESHOLD = 4;

/**
 * 检查是否有足够内存执行任务
 * @param mode 任务模式
 * @returns 内存检查结果
 */
export function checkMemoryAvailability(mode: string): MemoryCheckResult {
  const totalMemory = os.totalmem() / (1024 * 1024 * 1024); // 转换为 GB
  const freeMemory = os.freemem() / (1024 * 1024 * 1024); // 转换为 GB
  const usedMemory = totalMemory - freeMemory;
  const memoryUsagePercent = (usedMemory / totalMemory) * 100;
  
  // 估算任务所需内存
  const estimatedRequiredMemory = MEMORY_REQUIREMENTS[mode as keyof typeof MEMORY_REQUIREMENTS] || 6;
  
  // 判断是否有足够内存（需要满足：可用内存 > 任务需求 + 安全阈值）
  const hasEnoughMemory = freeMemory >= (estimatedRequiredMemory + SAFE_MEMORY_THRESHOLD);
  
  let recommendation = '';
  if (hasEnoughMemory) {
    recommendation = `内存充足，可以启动任务`;
  } else {
    const requiredTotal = estimatedRequiredMemory + SAFE_MEMORY_THRESHOLD;
    recommendation = `内存不足：需要 ${requiredTotal.toFixed(1)}GB，当前可用 ${freeMemory.toFixed(1)}GB，建议等待其他任务完成`;
  }
  
  return {
    hasEnoughMemory,
    totalMemory: Math.round(totalMemory * 100) / 100,
    usedMemory: Math.round(usedMemory * 100) / 100,
    freeMemory: Math.round(freeMemory * 100) / 100,
    memoryUsagePercent: Math.round(memoryUsagePercent * 100) / 100,
    estimatedRequiredMemory,
    recommendation,
  };
}

/**
 * 获取详细的内存信息（macOS 专用）
 */
export async function getDetailedMemoryInfo(): Promise<any> {
  if (process.platform !== 'darwin') {
    return null;
  }
  
  try {
    // 使用 memory_pressure 命令获取详细信息
    const result = Bun.spawnSync(['memory_pressure']);
    if (result.exitCode === 0) {
      const output = new TextDecoder().decode(result.stdout);
      return output;
    }
  } catch (error) {
    console.error('获取详细内存信息失败:', error);
  }
  
  return null;
}
