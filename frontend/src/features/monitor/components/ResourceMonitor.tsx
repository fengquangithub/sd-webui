import React from 'react';

import { useResourceMonitor } from '../hooks/useResourceMonitor';

import type { EngineStatus } from '../../../types/monitor';

interface ResourceMonitorProps {
  compact?: boolean; // 紧凑模式
}

/**
 * CPU 使用率仪表盘组件
 */
const CpuGauge: React.FC<{ usage: number; cores: number; model: string }> = ({
  usage,
  cores,
  model,
}) => {
  const getColor = (percent: number) => {
    if (percent < 50) {return '#22c55e';} // green
    if (percent < 75) {return '#eab308';} // yellow
    if (percent < 90) {return '#f97316';} // orange
    return '#ef4444'; // red
  };

  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (usage / 100) * circumference;

  return (
    <div className="flex flex-col items-center rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <div className="relative h-32 w-32">
        <svg className="h-32 w-32 -rotate-90 transform" viewBox="0 0 100 100">
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="12"
            className="dark:stroke-gray-700"
          />
          {/* Progress circle */}
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke={getColor(usage)}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-gray-900 dark:text-white">
            {usage.toFixed(1)}%
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">CPU</span>
        </div>
      </div>
      <div className="mt-3 text-center">
        <div className="text-sm font-medium text-gray-700 dark:text-gray-300">{cores} 核心</div>
        <div className="max-w-[150px] truncate text-xs text-gray-500 dark:text-gray-400">
          {model}
        </div>
      </div>
    </div>
  );
};

/**
 * 内存进度条组件
 */
const MemoryBar: React.FC<{
  total: number;
  used: number;
  free: number;
  usage: number;
  appMemory?: number;
  wiredMemory?: number;
  compressedMemory?: number;
  cachedFiles?: number;
  swapUsed?: number;
  memoryPressure?: 'Low' | 'Medium' | 'High';
}> = ({ total, used, free, usage, appMemory, wiredMemory, compressedMemory, cachedFiles, swapUsed, memoryPressure }) => {
  const getColor = (percent: number) => {
    if (percent < 50) {return 'bg-green-500';}
    if (percent < 75) {return 'bg-yellow-500';}
    if (percent < 90) {return 'bg-orange-500';}
    return 'bg-red-500';
  };

  const getPressureColor = () => {
    if (!memoryPressure) {
      return 'text-gray-500';
    }
    switch (memoryPressure) {
      case 'Low': return 'text-green-500';
      case 'Medium': return 'text-yellow-500';
      case 'High': return 'text-red-500';
    }
  };

  return (
    <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">内存</h3>
        <div className="flex items-center gap-4">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {used.toFixed(1)} / {total.toFixed(1)} GB
          </span>
          {memoryPressure && (
            <span className={`text-xs font-medium ${getPressureColor()}`}>
              压力：{memoryPressure === 'Low' ? '低' : memoryPressure === 'Medium' ? '中' : '高'}
            </span>
          )}
        </div>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          className={`h-full ${getColor(usage)} transition-all duration-500 ease-out`}
          style={{ width: `${usage}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>已用：{used.toFixed(1)} GB</span>
        <span>可用：{free.toFixed(1)} GB</span>
      </div>

      {/* macOS 详细内存信息 */}
      {(appMemory !== undefined || wiredMemory !== undefined || compressedMemory !== undefined) && (
        <div className="mt-3 border-t border-gray-200 pt-3 dark:border-gray-700">
          <h4 className="mb-3 text-xs font-semibold text-gray-600 dark:text-gray-400">详细内存信息</h4>

          {/* 已用内存分组（蓝色背景）*/}
          <div className="mb-3 rounded-md bg-blue-50 p-3 dark:bg-blue-900/20">
            <div className="mb-2 text-xs font-medium text-blue-700 dark:text-blue-400">
              已用内存：{((appMemory || 0) + (wiredMemory || 0) + (compressedMemory || 0)).toFixed(2)} GB
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {appMemory !== undefined && (
                <div className="flex items-center gap-1">
                  <span className="text-blue-600 dark:text-blue-400">App 内存:</span>
                  <span className="font-medium text-blue-800 dark:text-blue-300">{appMemory.toFixed(2)} GB</span>
                </div>
              )}
              {wiredMemory !== undefined && (
                <div className="flex items-center gap-1">
                  <span className="text-blue-600 dark:text-blue-400">联动内存:</span>
                  <span className="font-medium text-blue-800 dark:text-blue-300">{wiredMemory.toFixed(2)} GB</span>
                </div>
              )}
              {compressedMemory !== undefined && (
                <div className="flex items-center gap-1">
                  <span className="text-blue-600 dark:text-blue-400">压缩内存:</span>
                  <span className="font-medium text-blue-800 dark:text-blue-300">{compressedMemory.toFixed(2)} GB</span>
                </div>
              )}
            </div>
          </div>

          {/* 可用/缓存分组（绿色背景）*/}
          <div className="rounded-md bg-green-50 p-3 dark:bg-green-900/20">
            <div className="mb-2 text-xs font-medium text-green-700 dark:text-green-400">
              可用：{(free + (cachedFiles || 0)).toFixed(2)} GB
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {cachedFiles !== undefined && (
                <div className="flex items-center gap-1">
                  <span className="text-green-600 dark:text-green-400">缓存文件:</span>
                  <span className="font-medium text-green-800 dark:text-green-300">{cachedFiles.toFixed(2)} GB</span>
                </div>
              )}
              {swapUsed !== undefined && (
                <div className="flex items-center gap-1">
                  <span className="text-green-600 dark:text-green-400">虚拟内存:</span>
                  <span className="font-medium text-green-800 dark:text-green-300">{swapUsed.toFixed(2)} GB</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * 磁盘进度条组件
 */
const DiskBar: React.FC<{
  total: number;
  used: number;
  free: number;
  usage: number;
}> = ({ total, used, free, usage }) => {
  const getColor = (percent: number) => {
    if (percent < 50) {return 'bg-blue-500';}
    if (percent < 75) {return 'bg-yellow-500';}
    if (percent < 90) {return 'bg-orange-500';}
    return 'bg-red-500';
  };

  return (
    <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">磁盘</h3>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {used.toFixed(2)} / {total.toFixed(2)} GB
        </span>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          className={`h-full ${getColor(usage)} transition-all duration-500 ease-out`}
          style={{ width: `${usage}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>已用：{used.toFixed(2)} GB</span>
        <span>可用：{free.toFixed(2)} GB</span>
      </div>
    </div>
  );
};

/**
 * GPU 信息卡片
 */
const GpuCard: React.FC<{
  available: boolean;
  model?: string;
  vram?: number;
  isUnifiedMemory?: boolean;
}> = ({ available, model, vram, isUnifiedMemory }) => {
  if (!available) {
    return (
      <div className="rounded-lg bg-white p-4 opacity-50 shadow dark:bg-gray-800">
        <div className="text-center text-sm text-gray-500 dark:text-gray-400">GPU 不可用</div>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <h3 className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">GPU</h3>
      <div className="space-y-2">
        <div className="text-xs text-gray-600 dark:text-gray-400">
          <span className="font-medium">型号:</span> {model || 'Unknown'}
        </div>
        {vram && (
          <div className="text-xs text-gray-600 dark:text-gray-400">
            <span className="font-medium">
              {isUnifiedMemory ? '共享内存' : '显存'}:
            </span>{' '}
            {(vram / 1024).toFixed(1)} GB
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 引擎状态卡片
 */
const EngineStatusCard: React.FC<{ status: EngineStatus }> = ({ status }) => {
  const formatUptime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">引擎状态</h3>
        <span
          className={`rounded-full px-2 py-1 text-xs ${
            status.running
              ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
              : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
          }`}
        >
          {status.running ? '运行中' : '已停止'}
        </span>
      </div>
      <div className="space-y-2 text-xs text-gray-600 dark:text-gray-400">
        <div className="flex justify-between">
          <span>运行时间:</span>
          <span className="font-mono">{formatUptime(status.uptime)}</span>
        </div>
        <div className="flex justify-between">
          <span>总生成次数:</span>
          <span className="font-medium">{status.totalGenerations}</span>
        </div>
        {status.loadedModel && (
          <div className="flex justify-between">
            <span>当前模型:</span>
            <span className="max-w-[150px] truncate" title={status.loadedModel}>
              {status.loadedModel}
            </span>
          </div>
        )}
        {status.currentTask && (
          <div className="mt-3 border-t border-gray-200 pt-3 dark:border-gray-700">
            <div className="mb-1 text-xs text-gray-500 dark:text-gray-400">
              当前任务：{status.currentTask.type}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${status.currentTask.progress}%` }}
              />
            </div>
            <div className="mt-1 text-right text-xs text-gray-500 dark:text-gray-400">
              {status.currentTask.progress.toFixed(1)}%
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 原始命令行数据展示组件
 */
const RawCommandLineSection: React.FC<{
  vmStat?: string;
  memoryPressure?: string;
  swapUsage?: string;
  totalMemory?: string;
}> = ({ vmStat, memoryPressure, swapUsage, totalMemory }) => {
  const [isExpanded, setIsExpanded] = React.useState(false);

  if (!vmStat && !memoryPressure && !swapUsage && !totalMemory) {
    return null;
  }

  return (
    <div className="mt-4 rounded-lg bg-white shadow dark:bg-gray-800">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between p-4 text-left"
      >
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          原始命令行数据（实时）
        </h3>
        <svg
          className={`h-5 w-5 text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isExpanded && (
        <div className="border-t border-gray-200 p-4 dark:border-gray-700">
          <div className="space-y-4">
            {/* vm_stat */}
            {vmStat && (
              <div>
                <h4 className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
                  vm_stat 输出
                </h4>
                <pre className="max-h-48 overflow-auto rounded bg-gray-50 p-3 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                  {vmStat}
                </pre>
              </div>
            )}

            {/* memory_pressure */}
            {memoryPressure && (
              <div>
                <h4 className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
                  memory_pressure 输出
                </h4>
                <pre className="max-h-32 overflow-auto rounded bg-gray-50 p-3 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                  {memoryPressure}
                </pre>
              </div>
            )}

            {/* swap usage */}
            {swapUsage && (
              <div>
                <h4 className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
                  sysctl vm.swapusage 输出
                </h4>
                <pre className="rounded bg-gray-50 p-3 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                  {swapUsage}
                </pre>
              </div>
            )}

            {/* total memory */}
            {totalMemory && (
              <div>
                <h4 className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
                  sysctl hw.memsize 输出
                </h4>
                <pre className="rounded bg-gray-50 p-3 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                  {totalMemory}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * 资源监控面板组件
 */
export const ResourceMonitor: React.FC<ResourceMonitorProps> = ({ compact = false }) => {
  const { resources, engineStatus, loading, error } = useResourceMonitor({
    pollingInterval: 2000,
    enablePolling: true,
    enableWebSocket: true,
  });

  if (loading) {
    return <div className="p-4 text-center text-gray-500 dark:text-gray-400">加载中...</div>;
  }

  if (error) {
    return <div className="p-4 text-center text-red-500 dark:text-red-400">错误：{error}</div>;
  }

  if (!resources) {
    return null;
  }

  if (compact) {
    // 紧凑模式 - 显示在页面底部的小栏
    return (
      <div className="fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white px-4 py-2 text-xs dark:border-gray-700 dark:bg-gray-800">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-gray-600 dark:text-gray-400">
              CPU: <span className="font-medium">{resources.cpu.usage.toFixed(1)}%</span>
            </span>
            <span className="text-gray-600 dark:text-gray-400">
              内存：{((resources.memory.used / resources.memory.total) * 100).toFixed(1)}%
            </span>
            {resources.gpu.available && (
              <span className="text-gray-600 dark:text-gray-400">GPU: {resources.gpu.model}</span>
            )}
            <span className="text-gray-600 dark:text-gray-400">
              磁盘：{resources.disk.usage.toFixed(1)}%
            </span>
          </div>
          {engineStatus && (
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  engineStatus.running ? 'bg-green-500' : 'bg-red-500'
                }`}
              />
              <span className="text-gray-600 dark:text-gray-400">
                生成：{engineStatus.totalGenerations}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 完整模式 - 独立面板
  return (
    <div className="space-y-6 p-6">
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">系统资源监控</h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* CPU */}
        <CpuGauge
          usage={resources.cpu.usage}
          cores={resources.cpu.cores}
          model={resources.cpu.model}
        />

        {/* 内存 */}
        <MemoryBar
          total={resources.memory.total}
          used={resources.memory.used}
          free={resources.memory.free}
          usage={resources.memory.usage}
          appMemory={resources.memory.appMemory}
          wiredMemory={resources.memory.wiredMemory}
          compressedMemory={resources.memory.compressedMemory}
          cachedFiles={resources.memory.cachedFiles}
          swapUsed={resources.memory.swapUsed}
          memoryPressure={resources.memory.memoryPressure}
        />

        {/* 磁盘 */}
        <DiskBar
          total={resources.disk.total}
          used={resources.disk.used}
          free={resources.disk.free}
          usage={resources.disk.usage}
        />

        {/* GPU */}
        <GpuCard
          available={resources.gpu.available}
          model={resources.gpu.model}
          vram={resources.gpu.vram}
          isUnifiedMemory={resources.gpu.isUnifiedMemory}
        />
      </div>

      {/* 引擎状态 */}
      {engineStatus && <EngineStatusCard status={engineStatus} />}

      {/* 原始命令行数据 */}
      <RawCommandLineSection
        vmStat={resources.memory.rawCommandLine?.vmStat}
        memoryPressure={resources.memory.rawCommandLine?.memoryPressure}
        swapUsage={resources.memory.rawCommandLine?.swapUsage}
        totalMemory={resources.memory.rawCommandLine?.totalMemory}
      />

      {/* 更新时间 */}
      <div className="text-right text-xs text-gray-500 dark:text-gray-400">
        最后更新：{new Date(resources.timestamp).toLocaleTimeString()}
      </div>
    </div>
  );
};

export default ResourceMonitor;
