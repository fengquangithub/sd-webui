import { type FC, useState } from 'react';

import { LogViewer } from '@/features/logs/components/LogViewer';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/Card';
import { ProgressBar } from '@/shared/components/ui/ProgressBar';

import type { QueueTask } from '../../types/queue';
import { useLogMonitor } from '@/shared/hooks/useLogMonitor';

interface TaskDetailPanelProps {
  task: QueueTask;
  onClose?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onRetry?: () => void;
  onRemove?: () => void;
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  processing: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  failed: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  aborted: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
};

const statusLabels: Record<string, string> = {
  pending: '等待中',
  processing: '运行中',
  completed: '已完成',
  failed: '失败',
  aborted: '已终止',
};

/**
 * 任务详情面板组件
 */
export const TaskDetailPanel: FC<TaskDetailPanelProps> = ({
  task,
  onClose,
  onPause,
  onResume,
  onRetry,
  onRemove,
}) => {
  const [showLogs, setShowLogs] = useState(true);

  // 使用日志监控 Hook 实时接收日志
  const { logs, clearLogs } = useLogMonitor({ taskId: task.taskId });

  const formatDuration = (seconds?: number) => {
    if (!seconds) {
      return '-';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) {
      return '-';
    }
    return new Date(dateString).toLocaleString('zh-CN');
  };

  const getParameterDisplay = () => {
    if (!task.parameters) {
      return null;
    }
    return (
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <span className="text-gray-500">采样器:</span>{' '}
          <span className="font-medium">{task.parameters.sampler}</span>
        </div>
        <div>
          <span className="text-gray-500">步数:</span>{' '}
          <span className="font-medium">{task.parameters.steps}</span>
        </div>
        <div>
          <span className="text-gray-500">CFG:</span>{' '}
          <span className="font-medium">{task.parameters.cfgScale}</span>
        </div>
        <div>
          <span className="text-gray-500">Seed:</span>{' '}
          <span className="font-medium">{task.parameters.seed}</span>
        </div>
        <div>
          <span className="text-gray-500">尺寸:</span>{' '}
          <span className="font-medium">
            {task.parameters.width} × {task.parameters.height}
          </span>
        </div>
        {task.parameters.batchCount && (
          <div>
            <span className="text-gray-500">批次:</span>{' '}
            <span className="font-medium">
              {task.parameters.batchCount} × {task.parameters.batchSize || 1}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col overflow-auto">
      {/* 头部 */}
      <div className="mb-4 flex items-center justify-between border-b pb-4">
        <div>
          <h2 className="text-lg font-bold">任务详情</h2>
          <p className="text-sm text-gray-500">ID: {task.taskId.substring(0, 12)}...</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={statusColors[task.status]}>{statusLabels[task.status]}</Badge>
          <Button size="sm" variant="ghost" onClick={onClose}>
            ✕
          </Button>
        </div>
      </div>

      {/* 进度区域 */}
      {task.status === 'processing' && (
        <Card className="mb-4">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">生成进度</h3>
              <span className="text-sm text-gray-500">{task.progress}%</span>
            </div>
          </CardHeader>
          <CardContent>
            <ProgressBar value={task.progress} className="h-3" />
            {task.eta !== undefined && (
              <div className="mt-2 text-right text-xs text-gray-500">
                预计剩余：{formatDuration(task.eta)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 基本信息 */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <h3 className="font-semibold">基本信息</h3>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>
            <span className="text-gray-500">模式:</span>{' '}
            <span className="font-medium">{task.mode}</span>
          </div>
          <div>
            <span className="text-gray-500">优先级:</span>{' '}
            <span className="font-medium">{task.priority}</span>
          </div>
          <div>
            <span className="text-gray-500">创建时间:</span>{' '}
            <span className="font-medium">{formatTime(task.createdAt)}</span>
          </div>
          {task.startedAt && (
            <div>
              <span className="text-gray-500">开始时间:</span>{' '}
              <span className="font-medium">{formatTime(task.startedAt)}</span>
            </div>
          )}
          {task.completedAt && (
            <div>
              <span className="text-gray-500">完成时间:</span>{' '}
              <span className="font-medium">{formatTime(task.completedAt)}</span>
            </div>
          )}
          {task.generationTime && (
            <div>
              <span className="text-gray-500">生成耗时:</span>{' '}
              <span className="font-medium">{formatDuration(task.generationTime / 1000)}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 提示词 */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <h3 className="font-semibold">提示词</h3>
        </CardHeader>
        <CardContent className="space-y-2">
          <div>
            <div className="mb-1 text-xs font-medium text-gray-500">正向提示词</div>
            <div className="rounded bg-gray-50 p-2 text-sm dark:bg-gray-800">
              {task.prompt || '无'}
            </div>
          </div>
          {task.negativePrompt && (
            <div>
              <div className="mb-1 text-xs font-medium text-gray-500">负向提示词</div>
              <div className="rounded bg-gray-50 p-2 text-sm dark:bg-gray-800">
                {task.negativePrompt}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 生成参数 */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <h3 className="font-semibold">生成参数</h3>
        </CardHeader>
        <CardContent>{getParameterDisplay()}</CardContent>
      </Card>

      {/* 输出图像预览 */}
      {task.outputImages && task.outputImages.length > 0 && (
        <Card className="mb-4">
          <CardHeader className="pb-2">
            <h3 className="font-semibold">输出图像</h3>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {task.outputImages.map((img, index) => (
                <div key={index} className="aspect-square overflow-hidden rounded-lg bg-gray-100">
                  <img
                    src={img.url}
                    alt={`Output ${index + 1}`}
                    className="h-full w-full object-contain"
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 日志查看器 - 终端模式 */}
      <Card className="mb-4 flex-1">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">任务日志</h3>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowLogs(!showLogs)}
            >
              {showLogs ? '收起' : '展开'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showLogs && (
            <LogViewer
              logs={logs.length > 0 ? logs : (task.logs || [])}
              maxHeight={300}
              taskId={task.taskId}
              terminal={true} // 使用终端风格
            />
          )}
        </CardContent>
      </Card>

      {/* 错误信息 */}
      {task.errorMessage && (
        <Card className="mb-4 border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20">
          <CardHeader className="pb-2">
            <h3 className="font-semibold text-red-800 dark:text-red-200">错误信息</h3>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-red-700 dark:text-red-300">{task.errorMessage}</p>
          </CardContent>
        </Card>
      )}

      {/* 操作按钮 */}
      <div className="sticky bottom-0 mt-4 flex gap-2 border-t bg-white pt-4 dark:bg-gray-800">
        {task.status === 'processing' && (
          <>
            <Button variant="primary" onClick={onPause} className="flex-1">
              暂停
            </Button>
            <Button variant="danger" onClick={onRemove} className="flex-1">
              中止
            </Button>
          </>
        )}
        {task.status === 'pending' && (
          <Button variant="danger" onClick={onRemove} className="flex-1">
            移除
          </Button>
        )}
        {task.status === 'failed' && (
          <Button variant="primary" onClick={onRetry} className="flex-1">
            重试
          </Button>
        )}
        {task.status === 'aborted' && (
          <Button variant="secondary" onClick={onRemove} className="flex-1">
            移除
          </Button>
        )}
        {task.status === 'completed' && (
          <Button variant="secondary" onClick={onRemove} className="flex-1">
            关闭
          </Button>
        )}
      </div>
    </div>
  );
};

export default TaskDetailPanel;
