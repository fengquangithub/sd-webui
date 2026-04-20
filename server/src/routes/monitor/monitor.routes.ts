import { Hono } from 'hono';
import * as nodeOs from 'os';
import { getEventBus } from '../../websocket/eventBus';
import type { Context } from 'hono';

/**
 * 资源监控路由
 * 提供系统资源和引擎状态的实时监控
 */

export const monitorRouter = new Hono();

/**
 * 系统资源使用情况
 */
interface SystemResources {
  cpu: {
    usage: number; // CPU 使用率百分比
    cores: number; // CPU 核心数
    model: string; // CPU 型号
  };
  memory: {
    total: number; // 总内存 (GB)
    used: number; // 已使用内存 (GB)
    free: number; // 空闲内存 (GB)
    usage: number; // 内存使用率百分比
    // macOS 特有内存信息
    appMemory?: number; // App 内存 (GB)
    wiredMemory?: number; //  Wired 内存 (GB)
    compressedMemory?: number; // 压缩内存 (GB)
    cachedFiles?: number; // 缓存文件 (GB)
    swapUsed?: number; // 交换空间已用 (GB)
    memoryPressure?: 'Low' | 'Medium' | 'High'; // 内存压力
    // macOS 原始命令行数据
    rawCommandLine?: {
      vmStat?: string; // vm_stat 完整输出
      memoryPressure?: string; // memory_pressure 完整输出
      swapUsage?: string; // sysctl vm.swapusage 输出
      totalMemory?: string; // sysctl hw.memsize 输出
    };
  };
  gpu: {
    available: boolean; // GPU 是否可用
    model?: string; // GPU 型号
    vram?: number; // 显存 (MB)
    isUnifiedMemory?: boolean; // 是否是统一内存 (Apple Silicon)
    usage?: number; // GPU 使用率
  };
  disk: {
    total: number; // 总磁盘空间 (GB)
    used: number; // 已使用磁盘空间 (GB)
    free: number; // 空闲磁盘空间 (GB)
    usage: number; // 磁盘使用率百分比
  };
  timestamp: number; // 时间戳
}

/**
 * 引擎状态
 */
interface EngineStatus {
  running: boolean; // 是否在运行
  pid?: number; // 进程 ID
  uptime: number; // 运行时间 (秒)
  loadedModel?: string; // 当前加载的模型
  totalGenerations: number; // 总生成次数
  currentTask?: {
    id: string;
    type: string;
    progress: number;
  };
}

/**
 * 获取上次 CPU 使用时间
 */
let lastCpuTime = 0;
let lastCpuCheck = 0;

/**
 * 计算 CPU 使用率
 */
function getCpuUsage(): number {
  const cpus = nodeOs.cpus();
  let idle = 0;
  let total = 0;

  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle;
  }

  const prevIdle = lastCpuTime;
  const prevTotal = lastCpuCheck;
  const currIdle = idle;
  const currTotal = total;

  lastCpuTime = idle;
  lastCpuCheck = total;

  if (prevTotal === 0) {
    return 0;
  }

  const idleDelta = currIdle - prevIdle;
  const totalDelta = currTotal - prevTotal;

  if (totalDelta === 0) {
    return 0;
  }

  return Math.round((1 - idleDelta / totalDelta) * 100 * 100) / 100;
}

/**
 * 获取磁盘使用情况
 */
function getDiskUsage(): { total: number; used: number; free: number } {
  try {
    if (process.platform === 'darwin') {
      // macOS 使用 diskutil 获取 APFS 容器的总使用情况
      const result = Bun.spawnSync(['diskutil', 'apfs', 'list']);
      if (result.exitCode === 0) {
        const output = new TextDecoder().decode(result.stdout);

        // 解析 APFS 容器信息
        const sizeMatch = output.match(/Size \(Capacity Ceiling\):\s+(\d+) B/);
        const usedMatch = output.match(/Capacity In Use By Volumes:\s+(\d+) B/);
        const freeMatch = output.match(/Capacity Not Allocated:\s+(\d+) B/);

        if (sizeMatch && usedMatch && freeMatch && sizeMatch[1] && usedMatch[1] && freeMatch[1]) {
          // 使用 GB (10^9) 而不是 GiB (2^30) 以与系统显示保持一致
          const total = parseFloat((parseInt(sizeMatch[1]) / 1e9).toFixed(2)); // GB
          const used = parseFloat((parseInt(usedMatch[1]) / 1e9).toFixed(2)); // GB
          const free = parseFloat((parseInt(freeMatch[1]) / 1e9).toFixed(2)); // GB

          if (total > 0) {
            return { total, used, free };
          }
        }
      }
    } else {
      // 其他平台使用 df 命令
      const mountPoint = '/';
      const result = Bun.spawnSync(['df', '-k', mountPoint]);
      if (result.exitCode === 0) {
        const output = new TextDecoder().decode(result.stdout);
        const lines = output.trim().split('\n');
        if (lines.length >= 2 && lines[1]) {
          const parts = lines[1].split(/\s+/);
          // parts: [Filesystem, 1K-blocks, Used, Available, Capacity, Mounted]
          const total = parts[1] ? Math.round(parseInt(parts[1]) / 1024 / 1024) : 0; // GB
          const used = parts[2] ? Math.round(parseInt(parts[2]) / 1024 / 1024) : 0;
          const free = total - used;
          if (total > 0) {
            return { total, used, free };
          }
        }
      }
    }
  } catch (error) {
    console.error('Failed to get disk usage:', error);
  }

  // Fallback
  return { total: 0, used: 0, free: 0 };
}

/**
 * 获取 macOS 可用内存（与性能预估接口一致）
 * 可用内存 = 总内存 - Active - Wired
 */
function getMacOSAvailableMemory(): { available: number; used: number; total: number } {
  try {
    // 获取 vm_stat 数据
    const vmStatResult = Bun.spawnSync(['vm_stat']);
    if (vmStatResult.exitCode !== 0) {
      const totalMem = nodeOs.totalmem();
      const freeMem = nodeOs.freemem();
      return {
        available: freeMem / 1024 / 1024 / 1024,
        used: (totalMem - freeMem) / 1024 / 1024 / 1024,
        total: totalMem / 1024 / 1024 / 1024,
      };
    }

    const vmOutput = new TextDecoder().decode(vmStatResult.stdout);

    // 解析页面大小
    const pageSizeMatch = vmOutput.match(/page size of\s+(\d+)\s+bytes/i);
    const pageSize = pageSizeMatch && pageSizeMatch[1] ? parseInt(pageSizeMatch[1]) : 16384;

    // 解析页面计数
    const parsePages = (regex: RegExp): number => {
      const match = vmOutput.match(regex);
      if (match && match[1]) {
        const numStr = match[1].replace(/[,]/g, '');
        return parseInt(numStr) || 0;
      }
      return 0;
    };

    const activePages = parsePages(/Pages active:\s+([\d,]+)/);
    const wiredPages = parsePages(/Pages wired down:\s+([\d,]+)/);
    const inactivePages = parsePages(/Pages inactive:\s+([\d,]+)/);
    const speculativePages = parsePages(/Pages speculative:\s+([\d,]+)/);
    const fileBackedPages = parsePages(/File-backed pages:\s+([\d,]+)/);
    const compressorPages = parsePages(/Pages occupied by compressor:\s+([\d,]+)/);

    // 获取总内存
    const totalMemResult = Bun.spawnSync(['sysctl', 'hw.memsize']);
    let totalMemBytes = 16 * 1024 * 1024 * 1024; // 默认 16GB
    if (totalMemResult.exitCode === 0) {
      const totalMemStr = new TextDecoder().decode(totalMemResult.stdout);
      const totalMemMatch = totalMemStr.match(/:\s*(\d+)/);
      if (totalMemMatch && totalMemMatch[1]) {
        totalMemBytes = parseInt(totalMemMatch[1]);
      }
    }

    // 计算各项内存（GB）
    const pagesToGB = (pages: number) => (pages * pageSize) / 1024 / 1024 / 1024;
    const totalMemGB = totalMemBytes / 1024 / 1024 / 1024;
    const activeGB = pagesToGB(activePages);
    const inactiveGB = pagesToGB(inactivePages);
    const speculativeGB = pagesToGB(speculativePages);
    const fileBackedGB = pagesToGB(fileBackedPages);
    const wiredGB = pagesToGB(wiredPages);
    const compressedGB = pagesToGB(compressorPages);

    // macOS 统一内存：App 内存 = 活跃 + 不活跃 + 推测性 - 文件缓存
    const appMemory = Math.max(0, activeGB + inactiveGB + speculativeGB - fileBackedGB);
    // 已用内存（顶部进度条显示）= App 内存 + Wired 内存
    const usedGB = appMemory + wiredGB;
    const availableGB = Math.max(0, totalMemGB - usedGB);

    return {
      available: availableGB,
      used: usedGB,
      total: totalMemGB,
    };
  } catch (error) {
    console.error('[Monitor] macOS内存计算失败:', error);
    const totalMem = nodeOs.totalmem();
    const freeMem = nodeOs.freemem();
    return {
      available: freeMem / 1024 / 1024 / 1024,
      used: (totalMem - freeMem) / 1024 / 1024 / 1024,
      total: totalMem / 1024 / 1024 / 1024,
    };
  }
}

/**
 * 获取 macOS 详细内存信息
 */
function getMacOSMemoryInfo() {
  if (process.platform !== 'darwin') {
    return {};
  }

  try {
    // 使用 vm_stat 获取内存数据
    const vmStatResult = Bun.spawnSync(['vm_stat']);
    if (vmStatResult.exitCode !== 0) {
      return {};
    }

    const vmOutput = new TextDecoder().decode(vmStatResult.stdout);
    const vmStatRaw = vmOutput.trim();

    // 解析页面大小 (从第一行提取)
    const pageSizeMatch = vmOutput.match(/page size of (\d+) bytes/);
    const pageSize = pageSizeMatch && pageSizeMatch[1] ? parseInt(pageSizeMatch[1]) : 4096;

    // 提取各项页面数 (处理带小数点的数字)
    const getPageCount = (pattern: string): number => {
      const regex = new RegExp(pattern + ':\\s+([\\d.]+)', 'm');
      const match = vmOutput.match(regex);
      if (match && match[1]) {
        return parseFloat(match[1]);
      }
      return 0;
    };

    const pagesFree = getPageCount('Pages free');
    const pagesActive = getPageCount('Pages active');
    const pagesInactive = getPageCount('Pages inactive');
    const pagesSpeculative = getPageCount('Pages speculative');
    const pagesWired = getPageCount('Pages wired down');
    const pagesCompressor = getPageCount('Pages occupied by compressor'); // 压缩后实际占用的页数
    const fileBacked = getPageCount('File-backed pages');

    // 计算 GB 值
    const pagesToGB = (pages: number) => (pages * pageSize) / 1024 / 1024 / 1024;

    // 获取物理内存总量
    const totalMem = nodeOs.totalmem();
    const totalMemGB = totalMem / 1024 / 1024 / 1024;

    // 计算各项内存
    const wiredGB = pagesToGB(pagesWired);
    const compressedGB = pagesToGB(pagesCompressor);
    const inactiveGB = pagesToGB(pagesInactive);
    const activeGB = pagesToGB(pagesActive);
    const speculativeGB = pagesToGB(pagesSpeculative);
    const freeGB = pagesToGB(pagesFree);
    const fileBackedGB = pagesToGB(fileBacked);

    // App 内存 = 活跃 + 不活跃 + 推测性 - 文件缓存
    // 这样避免与 cachedFiles 重复计算
    const appMemory = Math.max(0, activeGB + inactiveGB + speculativeGB - fileBackedGB);

    // 使用 memory_pressure 命令获取内存压力
    let memoryPressure: 'Low' | 'Medium' | 'High' = 'Low';
    let memoryPressureRaw = '';
    try {
      const pressureResult = Bun.spawnSync(['memory_pressure']);
      if (pressureResult.exitCode === 0) {
        const pressureOutput = new TextDecoder().decode(pressureResult.stdout);
        memoryPressureRaw = pressureOutput.trim();
        const freePercentMatch = pressureOutput.match(
          /System-wide memory free percentage:\s+(\d+)%/,
        );
        if (freePercentMatch && freePercentMatch[1]) {
          const freePercent = parseInt(freePercentMatch[1]);
          // 根据空闲百分比判断压力级别
          if (freePercent <= 15) {
            memoryPressure = 'High';
          } else if (freePercent <= 30) {
            memoryPressure = 'Medium';
          } else {
            memoryPressure = 'Low';
          }
        }
      }
    } catch (error) {
      // memory_pressure 命令失败，使用备用计算方法
      const usagePercent = ((totalMemGB - freeGB) / totalMemGB) * 100;
      if (usagePercent >= 85) {
        memoryPressure = 'High';
      } else if (usagePercent >= 70) {
        memoryPressure = 'Medium';
      }
    }

    // 获取交换空间使用情况
    let swapUsedGB = 0;
    let swapUsageRaw = '';
    try {
      const swapResult = Bun.spawnSync(['sysctl', 'vm.swapusage']);
      if (swapResult.exitCode === 0) {
        const swapOutput = new TextDecoder().decode(swapResult.stdout);
        swapUsageRaw = swapOutput.trim();
        // macOS 格式: vm.swapusage: total = 2048.00M  used = 512.00M  free = 1536.00M  (encrypted)
        const usedMatch = swapOutput.match(/used\s*=\s*(\d+(?:\.\d+)?)([MGTB])/i);
        if (usedMatch && usedMatch[1] && usedMatch[2]) {
          const value = parseFloat(usedMatch[1]);
          const unit = usedMatch[2].toUpperCase();
          if (unit === 'M') {
            swapUsedGB = value / 1024;
          } else if (unit === 'G') {
            swapUsedGB = value;
          } else if (unit === 'T') {
            swapUsedGB = value * 1024;
          } else if (unit === 'B') {
            swapUsedGB = value / 1024 / 1024 / 1024;
          }
        }
      }
    } catch (error) {
      // 忽略交换空间获取错误
    }

    // 获取总内存
    let totalMemoryRaw = '';
    try {
      const totalMemResult = Bun.spawnSync(['sysctl', 'hw.memsize']);
      if (totalMemResult.exitCode === 0) {
        totalMemoryRaw = new TextDecoder().decode(totalMemResult.stdout).trim();
      }
    } catch (error) {
      // 忽略
    }

    return {
      appMemory: Math.round(appMemory * 100) / 100,
      wiredMemory: Math.round(wiredGB * 100) / 100,
      compressedMemory: Math.round(compressedGB * 100) / 100,
      cachedFiles: Math.round(fileBackedGB * 100) / 100,
      swapUsed: Math.round(swapUsedGB * 100) / 100,
      memoryPressure,
      rawCommandLine: {
        vmStat: vmStatRaw,
        memoryPressure: memoryPressureRaw,
        swapUsage: swapUsageRaw,
        totalMemory: totalMemoryRaw,
      },
    };
  } catch (error) {
    console.error('Failed to get macOS memory info:', error);
    return {};
  }
}

/**
 * 获取 GPU 信息 (macOS)
 */
async function getGpuInfo(): Promise<{
  available: boolean;
  model?: string;
  vram?: number;
  isUnifiedMemory?: boolean;
}> {
  try {
    const result = Bun.spawnSync(['system_profiler', 'SPDisplaysDataType']);
    if (result.exitCode === 0) {
      const output = new TextDecoder().decode(result.stdout);
      const lines = output.split('\n');

      let model: string | undefined;
      let vram: number | undefined;

      for (const line of lines) {
        if (line.includes('Chipset Model:') || line.includes('Device Name:')) {
          model = line.split(':')[1]?.trim();
        }
        // Apple Silicon GPU 不显示显存，因为使用统一内存架构
        // 只有独立 GPU 或集成 Intel GPU 才显示显存
        if (line.includes('VRAM (Total)') || line.includes('VRAM')) {
          const vramStr = line.split(':')[1]?.trim();
          if (vramStr) {
            // 解析如 "1536 MB" 或 "4 GB" 等格式
            const match = vramStr.match(/(\d+(?:\.\d+)?)\s*(MB|GB|TB)/i);
            if (match && match[1] && match[2]) {
              const value = parseFloat(match[1]);
              const unit = match[2].toUpperCase();
              if (unit === 'GB') {
                vram = value * 1024; // 转换为 MB
              } else if (unit === 'TB') {
                vram = value * 1024 * 1024; // 转换为 MB
              } else {
                vram = value; // MB
              }
            }
          }
        }
      }

      // 如果检测到 Apple Silicon，标记为统一内存，并返回系统内存大小
      if (
        model &&
        (model.includes('Apple M1') || model.includes('Apple M2') || model.includes('Apple M3'))
      ) {
        // 获取系统内存
        const totalMemory = nodeOs.totalmem();
        const vramMB = Math.round(totalMemory / 1024 / 1024); // 转换为 MB

        return {
          available: true,
          model: model || 'Unknown',
          vram: vramMB,
          isUnifiedMemory: true,
        };
      }

      return {
        available: true,
        model: model || 'Unknown',
        vram,
        isUnifiedMemory: false,
      };
    }
  } catch (error) {
    console.error('Failed to get GPU info:', error);
  }

  return { available: false };
}

/**
 * GET /api/v1/monitor/resources - 获取系统资源使用情况
 */
monitorRouter.get('/resources', async (c) => {
  try {
    const cpus = nodeOs.cpus();
    
    // macOS 使用准确的内存计算方式，其他平台使用默认方式
    let totalMem: number, usedMem: number, freeMem: number;
    if (process.platform === 'darwin') {
      const macosMemory = getMacOSAvailableMemory();
      totalMem = macosMemory.total * 1024 * 1024 * 1024;
      usedMem = macosMemory.used * 1024 * 1024 * 1024;
      freeMem = macosMemory.available * 1024 * 1024 * 1024;
    } else {
      totalMem = nodeOs.totalmem();
      freeMem = nodeOs.freemem();
      usedMem = totalMem - freeMem;
    }

    const cpuUsage = getCpuUsage();
    const diskUsage = getDiskUsage();
    const gpuInfo = await getGpuInfo();
    const macosMemInfo = getMacOSMemoryInfo();

    const resources: SystemResources = {
      cpu: {
        usage: cpuUsage,
        cores: cpus.length,
        model: cpus[0]?.model || 'Unknown',
      },
      memory: {
        total: Math.round((totalMem / 1024 / 1024 / 1024) * 100) / 100,
        used: Math.round((usedMem / 1024 / 1024 / 1024) * 100) / 100,
        free: Math.round((freeMem / 1024 / 1024 / 1024) * 100) / 100,
        usage: Math.round((usedMem / totalMem) * 100 * 100) / 100,
        ...macosMemInfo, // macOS 特有内存信息
      },
      gpu: gpuInfo,
      disk: {
        total: diskUsage.total,
        used: diskUsage.used,
        free: diskUsage.free,
        usage:
          diskUsage.total > 0
            ? Math.round((diskUsage.used / diskUsage.total) * 100 * 100) / 100
            : 0,
      },
      timestamp: Date.now(),
    };

    return c.json({ success: true, data: resources });
  } catch (error) {
    console.error('Failed to get system resources:', error);
    return c.json({ success: false, error: 'Failed to get system resources' }, 500);
  }
});

/**
 * 全局变量跟踪引擎状态
 */
const engineStats = {
  startTime: Date.now(),
  totalGenerations: 0,
  currentTask: null as {
    id: string;
    type: string;
    progress: number;
  } | null,
  loadedModel: undefined as string | undefined,
};

/**
 * 更新引擎统计
 */
export function updateEngineStats(stats: Partial<typeof engineStats>) {
  Object.assign(engineStats, stats);
}

export function incrementGenerations() {
  engineStats.totalGenerations++;
}

export function setCurrentTask(task: typeof engineStats.currentTask) {
  engineStats.currentTask = task;
}

export function setLoadedModel(model: string | undefined) {
  engineStats.loadedModel = model;
}

/**
 * GET /api/v1/monitor/engine - 获取引擎状态
 */
monitorRouter.get('/engine', (c) => {
  try {
    const uptime = Math.floor((Date.now() - engineStats.startTime) / 1000);

    const status: EngineStatus = {
      running: true,
      uptime,
      loadedModel: engineStats.loadedModel,
      totalGenerations: engineStats.totalGenerations,
      currentTask: engineStats.currentTask || undefined,
    };

    return c.json({ success: true, data: status });
  } catch (error) {
    console.error('Failed to get engine status:', error);
    return c.json({ success: false, error: 'Failed to get engine status' }, 500);
  }
});

/**
 * WebSocket 资源推送 (每 2 秒)
 */
let resourcePushInterval: NodeJS.Timeout | null = null;

/**
 * 启动资源推送
 */
export function startResourcePush(intervalMs: number = 2000) {
  // 先停止已有的推送，避免重复创建
  stopResourcePush();

  resourcePushInterval = setInterval(async () => {
    try {
      const eventBus = getEventBus();
      if (!eventBus) return;

      const cpus = nodeOs.cpus();
      
      // macOS 使用准确的内存计算方式，其他平台使用默认方式
      let totalMem: number, usedMem: number, freeMem: number;
      if (process.platform === 'darwin') {
        const macosMemory = getMacOSAvailableMemory();
        totalMem = macosMemory.total * 1024 * 1024 * 1024;
        usedMem = macosMemory.used * 1024 * 1024 * 1024;
        freeMem = macosMemory.available * 1024 * 1024 * 1024;
      } else {
        totalMem = nodeOs.totalmem();
        freeMem = nodeOs.freemem();
        usedMem = totalMem - freeMem;
      }
      
      const cpuUsage = getCpuUsage();
      const diskUsage = getDiskUsage();
      const macosMemInfo = getMacOSMemoryInfo();

      const data: SystemResources = {
        cpu: {
          usage: cpuUsage,
          cores: cpus.length,
          model: cpus[0]?.model || 'Unknown',
        },
        memory: {
          total: Math.round((totalMem / 1024 / 1024 / 1024) * 100) / 100,
          used: Math.round((usedMem / 1024 / 1024 / 1024) * 100) / 100,
          free: Math.round((freeMem / 1024 / 1024 / 1024) * 100) / 100,
          usage: Math.round((usedMem / totalMem) * 100 * 100) / 100,
          ...macosMemInfo, // macOS 特有内存信息
        },
        gpu: await getGpuInfo(),
        disk: {
          total: diskUsage.total,
          used: diskUsage.used,
          free: diskUsage.free,
          usage:
            diskUsage.total > 0
              ? Math.round((diskUsage.used / diskUsage.total) * 100 * 100) / 100
              : 0,
        },
        timestamp: Date.now(),
      };

      eventBus.sendResourceUpdate(data);
    } catch (error) {
      console.error('Failed to push resource update:', error);
    }
  }, intervalMs);

  console.log(`📊 Resource monitoring started (interval: ${intervalMs}ms)`);
}

/**
 * 停止资源推送
 */
export function stopResourcePush() {
  if (resourcePushInterval) {
    clearInterval(resourcePushInterval);
    resourcePushInterval = null;
    console.log('📊 Resource monitoring stopped');
  }
}

/**
 * 服务器关闭时清理定时器
 */
if (typeof process !== 'undefined') {
  process.on('SIGTERM', () => {
    stopResourcePush();
  });
  
  process.on('SIGINT', () => {
    stopResourcePush();
  });
}
