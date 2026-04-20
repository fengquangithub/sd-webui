import { Spinner } from '../../../shared/components/ui/Spinner';

import type { PerformanceEstimate } from '../hooks/usePerformanceEstimate';
import type { FC } from 'react';

interface PerformanceEstimateCardProps {
  estimate: PerformanceEstimate | null;
  loading: boolean;
  error: string | null;
  onRefresh?: () => void;
  /** 是否首次加载，控制 loading 显示 */
  initialLoading?: boolean;
}

/**
 * 格式化时间为可读字符串(智能显示天-时-分-秒)
 */
const formatTime = (seconds: number): string => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.round(seconds % 60);

  const parts: string[] = [];
  if (days > 0) {
    parts.push(`${days}天`);
  }
  if (hours > 0) {
    parts.push(`${hours}时`);
  }
  if (minutes > 0) {
    parts.push(`${minutes}分`);
  }
  if (secs > 0 || parts.length === 0) {
    parts.push(`${secs}秒`);
  }

  return parts.join('');
};

/**
 * 获取内存状态颜色
 */
const getMemoryStatusColor = (status: string): string => {
  switch (status) {
    case 'safe':
      return 'text-green-600 dark:text-green-400';
    case 'warning':
      return 'text-yellow-600 dark:text-yellow-400';
    case 'danger':
      return 'text-red-600 dark:text-red-400';
    default:
      return 'text-gray-600 dark:text-gray-400';
  }
};

/**
 * 获取内存进度条颜色
 */
const getMemoryProgressColor = (status: string): string => {
  switch (status) {
    case 'safe':
      return 'bg-green-500';
    case 'warning':
      return 'bg-yellow-500';
    case 'danger':
      return 'bg-red-500';
    default:
      return 'bg-gray-500';
  }
};

/**
 * 获取置信度标签
 */
const getConfidenceLabel = (confidence: string): string => {
  switch (confidence) {
    case 'high':
      return '高置信度';
    case 'medium':
      return '中等置信度';
    case 'low':
      return '低置信度';
    default:
      return '';
  }
};

/**
 * 性能预估卡片组件
 */
export const PerformanceEstimateCard: FC<PerformanceEstimateCardProps> = ({
  estimate,
  loading,
  error,
  onRefresh,
  initialLoading = false,
}) => {
  // 加载中状态 - 只在首次加载时显示
  if (initialLoading && loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50 p-4 dark:border-gray-700 dark:from-gray-800 dark:to-gray-700">
        <div className="flex items-center justify-center gap-2">
          <Spinner size="sm" />
          <span className="text-sm text-gray-600 dark:text-gray-400">正在计算预估值...</span>
        </div>
      </div>
    );
  }

  // 错误状态
  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
        <div className="flex items-start gap-2">
          <span className="text-lg">⚠️</span>
          <div>
            <p className="text-sm font-medium text-red-800 dark:text-red-300">预估失败</p>
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  // 无数据状态
  if (!estimate) {
    // 如果正在后台加载新数据，显示骨架屏
    if (loading) {
      return (
        <div className="rounded-lg border border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50 p-4 dark:border-gray-700 dark:from-gray-800 dark:to-gray-700">
          <div className="mb-3 h-4 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-600" />
          <div className="mb-2 h-5 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-600" />
          <div className="mb-4 h-2 w-full animate-pulse rounded-full bg-gray-200 dark:bg-gray-600" />
          <div className="mb-2 h-5 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-600" />
          <div className="mb-4 h-3 w-full animate-pulse rounded-full bg-gray-200 dark:bg-gray-600" />
          <div className="flex gap-2">
            <div className="h-12 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-600" />
            <div className="h-12 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-600" />
            <div className="h-12 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-600" />
          </div>
        </div>
      );
    }
    return null;
  }

  const { estimatedTime, estimatedMemory, suggestions } = estimate;

  return (
    <div className="relative rounded-lg border border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50 p-4 shadow-sm transition-all hover:shadow-md dark:border-gray-700 dark:from-gray-800 dark:to-gray-700">
      {/* 加载中标记 - 后台加载时显示在右上角 */}
      {loading && (
        <div className="absolute right-2 top-2">
          <Spinner size="sm" />
        </div>
      )}

      {/* 标题 */}
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          📊 性能预估
        </h3>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            estimatedTime.confidence === 'high'
              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
              : estimatedTime.confidence === 'medium'
                ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-400'
          }`}
          title="基于历史数据的估算准确度"
        >
          {getConfidenceLabel(estimatedTime.confidence)}
        </span>
      </div>

      {/* 时间预估 */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">⏱️ 预估时间</span>
            <span
              className="cursor-help text-xs text-gray-500 dark:text-gray-400"
              title="基于历史任务数据和当前参数配置估算"
            >
              ℹ️
            </span>
          </div>
          <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
            ~{formatTime(estimatedTime.average)}
          </span>
        </div>

        {/* 时间范围进度条 */}
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-600">
          <div
            className="absolute h-full rounded-full bg-gradient-to-r from-blue-400 to-blue-600 transition-all duration-500 ease-out"
            style={{
              width: `${Math.min((estimatedTime.average / Math.max(estimatedTime.max, 1)) * 100, 100)}%`,
            }}
          />
        </div>

        <div className="mt-1 flex justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>{formatTime(estimatedTime.min)}</span>
          <span>{formatTime(estimatedTime.max)}</span>
        </div>
      </div>

      {/* 内存预估 */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">💾 预估内存</span>
            <span
              className="cursor-help text-xs text-gray-500 dark:text-gray-400"
              title="包含模型加载、运行时缓冲和额外开销"
            >
              ℹ️
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-lg font-bold ${getMemoryStatusColor(estimatedMemory.status)}`}>
              {(parseFloat(String(estimatedMemory.required)) + (estimatedMemory.total - estimatedMemory.available)).toFixed(1)}GB / {estimatedMemory.total}GB
            </span>
            <button
              onClick={onRefresh}
              disabled={loading || !onRefresh}
              className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed dark:hover:bg-gray-700 dark:hover:text-gray-300"
              title="刷新系统内存信息"
            >
              <svg
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* 三段式内存进度条 */}
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-600">
          {/* 系统已用内存（红色）*/}
          <div
            className="absolute left-0 h-full bg-gradient-to-r from-red-400 to-red-600 transition-all duration-500 ease-out"
            style={{
              width: `${Math.min(((estimatedMemory.total - estimatedMemory.available) / estimatedMemory.total) * 100, 100)}%`,
            }}
            title={`系统已用: ${(estimatedMemory.total - estimatedMemory.available).toFixed(1)}GB`}
          />
          {/* 模型预估占用（橙色）*/}
          <div
            className="absolute h-full bg-gradient-to-r from-orange-400 to-orange-600 transition-all duration-500 ease-out"
            style={{
              left: `${((estimatedMemory.total - estimatedMemory.available) / estimatedMemory.total) * 100}%`,
              width: `${Math.min((estimatedMemory.required / estimatedMemory.total) * 100, 100)}%`,
            }}
            title={`模型预估: ${estimatedMemory.required}GB`}
          />
          {/* 剩余可用（绿色）*/}
          <div
            className="absolute h-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-500 ease-out"
            style={{
              left: `${(((estimatedMemory.total - estimatedMemory.available) + estimatedMemory.required) / estimatedMemory.total) * 100}%`,
              width: `${Math.max(0, 100 - ((estimatedMemory.total - estimatedMemory.available + estimatedMemory.required) / estimatedMemory.total) * 100)}%`,
            }}
            title={`剩余可用: ${Math.max(0, estimatedMemory.available - estimatedMemory.required).toFixed(1)}GB`}
          />
        </div>

        {/* 内存图例 */}
        <div className="mt-2 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-red-500" />
              <span className="text-gray-600 dark:text-gray-400">系统已用</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-orange-500" />
              <span className="text-gray-600 dark:text-gray-400">模型预估</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-green-500" />
              <span className="text-gray-600 dark:text-gray-400">剩余可用</span>
            </div>
          </div>
          <span className={`font-medium ${getMemoryStatusColor(estimatedMemory.status)}`}>
            {estimatedMemory.status === 'safe' && '✓ 内存充足'}
            {estimatedMemory.status === 'warning' && '⚠ 内存较高'}
            {estimatedMemory.status === 'danger' && '✗ 内存不足'}
          </span>
        </div>

        {/* 详细数据 */}
        <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
          <div className="rounded bg-red-50 px-2 py-1 text-center dark:bg-red-900/20">
            <div className="font-semibold text-red-600 dark:text-red-400">
              {(estimatedMemory.total - estimatedMemory.available).toFixed(1)}GB
            </div>
            <div className="text-gray-500 dark:text-gray-400">系统已用</div>
          </div>
          <div className="rounded bg-orange-50 px-2 py-1 text-center dark:bg-orange-900/20">
            <div className="font-semibold text-orange-600 dark:text-orange-400">
              {estimatedMemory.required}GB
            </div>
            <div className="text-gray-500 dark:text-gray-400">模型预估</div>
          </div>
          <div className="rounded bg-green-50 px-2 py-1 text-center dark:bg-green-900/20">
            <div className="font-semibold text-green-600 dark:text-green-400">
              {Math.max(0, estimatedMemory.available - estimatedMemory.required).toFixed(1)}GB
            </div>
            <div className="text-gray-500 dark:text-gray-400">剩余缓冲</div>
          </div>
        </div>
      </div>

      {/* 优化建议 */}
      {suggestions.length > 0 && (
        <div className="rounded-md border border-gray-200 bg-white/50 p-3 dark:border-gray-600 dark:bg-gray-800/50">
          <p className="mb-2 text-xs font-semibold text-gray-700 dark:text-gray-300">💡 优化建议</p>
          <ul className="space-y-1">
            {suggestions.map((suggestion, index) => (
              <li key={index} className="text-xs text-gray-600 dark:text-gray-400">
                {suggestion}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default PerformanceEstimateCard;
