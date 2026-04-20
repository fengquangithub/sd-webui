/**
 * 系统资源数据类型
 */
export interface SystemResources {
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
    wiredMemory?: number; // Wired 内存 (GB)
    compressedMemory?: number; // 压缩内存 (GB)
    cachedFiles?: number; // 缓存文件 (GB)
    swapUsed?: number; // 交换空间已用 (GB)
    memoryPressure?: 'Low' | 'Medium' | 'High'; // 内存压力
    // macOS 原始命令行数据
    rawCommandLine?: {
      vmStat?: string;
      memoryPressure?: string;
      swapUsage?: string;
      totalMemory?: string;
    };
  };
  gpu: {
    available: boolean; // GPU 是否可用
    model?: string; // GPU 型号
    vram?: number; // 显存 (MB)
    isUnifiedMemory?: boolean; // 是否是统一内存 (Apple Silicon)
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
 * 引擎状态类型
 */
export interface EngineStatus {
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
