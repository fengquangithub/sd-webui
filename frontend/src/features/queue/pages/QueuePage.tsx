import { type FC, useEffect, useState } from 'react';

import type { QueueTask } from '@stable-diffusion-webui/server';
import { useWebSocket } from '../../../shared/hooks/useWebSocket';

import { TaskDetailPanel } from '../components/TaskDetailPanel';

interface QueueStatistics {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  aborted: number;
}

/**
 * 队列管理页面
 */
export const QueuePage: FC = () => {
  // 队列数据
  const [tasks, setTasks] = useState<QueueTask[]>([]);
  const [statistics, setStatistics] = useState<QueueStatistics>({
    total: 0,
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    aborted: 0,
  });

  // UI 状态
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'failed' | 'aborted'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // WebSocket 连接
  const { isConnected, subscribe } = useWebSocket({ autoConnect: true });

  // 加载队列数据
  const loadQueueData = async (page?: number) => {
    try {
      setIsLoading(true);
      const pageNum = page ?? currentPage;
      const params = new URLSearchParams({
        page: String(pageNum),
        pageSize: String(pageSize),
        status: filter,
      });

      const response = await fetch(`/api/v1/queue?${params}`);
      const data = await response.json();

      if (data.success) {
        console.log('队列数据响应:', data.data);
        console.log('分页信息:', data.data.pagination);
        setTasks(data.data.tasks || []);
        // 更新统计数据
        setStatistics({
          total: data.data.total || 0,
          pending: data.data.pending || 0,
          processing: data.data.processing || 0,
          completed: data.data.completed || 0,
          failed: data.data.failed || 0,
          aborted: data.data.aborted || 0,
        });
        // 更新分页信息
        if (data.data.pagination) {
          console.log('设置 totalPages:', data.data.pagination.totalPages);
          setTotalPages(data.data.pagination.totalPages);
          setTotalItems(data.data.pagination.total);
        }
      }
    } catch (error) {
      console.error('加载队列数据失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // 初始加载
  useEffect(() => {
    loadQueueData(1);
  }, []);

  // WebSocket 订阅事件
  useEffect(() => {
    // 订阅队列更新
    const unsubscribeQueue = subscribe('queue:update', () => {
      loadQueueData(currentPage);
    });

    // 订阅任务进度
    const unsubscribeProgress = subscribe('task:progress', () => {
      loadQueueData(currentPage);
    });

    // 订阅任务完成
    const unsubscribeComplete = subscribe('task:complete', () => {
      loadQueueData(currentPage);
    });

    // 订阅任务错误
    const unsubscribeError = subscribe('task:error', () => {
      loadQueueData(currentPage);
    });

    return () => {
      unsubscribeQueue();
      unsubscribeProgress();
      unsubscribeComplete();
      unsubscribeError();
    };
  }, [subscribe, currentPage]);

  // 本地计算统计数据（作为 WebSocket 推送的 fallback）
  useEffect(() => {
    if (tasks.length > 0) {
      setStatistics({
        total: tasks.length,
        pending: tasks.filter((t) => t.status === 'pending').length,
        processing: tasks.filter((t) => t.status === 'processing').length,
        completed: tasks.filter((t) => t.status === 'completed').length,
        failed: tasks.filter((t) => t.status === 'failed').length,
        aborted: tasks.filter((t) => t.status === 'aborted').length,
      });
    }
  }, [tasks]);

  // 轮询（作为 WebSocket 的 fallback）
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isConnected) {
        loadQueueData(currentPage);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isConnected, currentPage]);

  // 过滤状态变化时重新加载
  useEffect(() => {
    setCurrentPage(1);
    loadQueueData(1);
  }, [filter]);

  // 分页变化时加载数据
  useEffect(() => {
    loadQueueData(currentPage);
  }, [currentPage]);

  // 获取选中的任务
  const selectedTask = tasks.find((t) => t.taskId === selectedTaskId);

  // 控制操作
  const handleClearCompleted = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('确定要清空已完成的任务吗？')) {
      return;
    }

    try {
      await fetch('/api/v1/queue/clear/completed', { method: 'POST' });
      loadQueueData(1);
      setCurrentPage(1);
    } catch (error) {
      console.error('清空已完成任务失败:', error);
    }
  };

  const handleClearAborted = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('确定要清空已终止的任务吗？')) {
      return;
    }

    try {
      await fetch('/api/v1/queue/clear/aborted', { method: 'POST' });
      loadQueueData(1);
      setCurrentPage(1);
    } catch (error) {
      console.error('清空已终止任务失败:', error);
    }
  };

  const handleClearFailed = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('确定要清空已失败的任务吗？')) {
      return;
    }

    try {
      await fetch('/api/v1/queue/clear/failed', { method: 'POST' });
      loadQueueData(1);
      setCurrentPage(1);
    } catch (error) {
      console.error('清空已失败任务失败:', error);
    }
  };

  const handleRemoveTask = async (taskId: string) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('确定要删除此任务吗？')) {
      return;
    }

    try {
      await fetch(`/api/v1/queue/task/${taskId}`, { method: 'DELETE' });
      loadQueueData(currentPage);
      setSelectedTaskId(null);
    } catch (error) {
      console.error('移除任务失败:', error);
    }
  };

  const handleAbortTask = async (taskId: string) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('确定要终止此任务吗？任务将被标记为失败。')) {
      return;
    }

    try {
      await fetch(`/api/v1/queue/task/${taskId}/abort`, { method: 'POST' });
      loadQueueData(currentPage);
      setSelectedTaskId(null);
    } catch (error) {
      console.error('终止任务失败:', error);
    }
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) {
      return '-';
    }
    return new Date(dateString).toLocaleString('zh-CN');
  };

  const statusColors: Record<string, string> = {
    pending: 'text-yellow-600',
    processing: 'text-blue-600',
    completed: 'text-green-600',
    failed: 'text-red-600',
    aborted: 'text-orange-600',
  };

  const statusLabels: Record<string, string> = {
    pending: '等待中',
    processing: '运行中',
    completed: '已完成',
    failed: '失败',
    aborted: '已终止',
  };

  return (
    <div className="flex h-full flex-col p-4">
      {/* 标题 */}
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">队列管理</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          管理和监控生成任务队列 {isConnected && <span className="text-green-500">●</span>}
        </p>
      </div>

      {/* 队列统计 */}
      <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-6">
        <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="text-sm text-gray-500 dark:text-gray-400">总任务数</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">{statistics.total}</div>
        </div>
        <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="text-sm text-gray-500 dark:text-gray-400">等待中</div>
          <div className="text-2xl font-bold text-yellow-600">{statistics.pending}</div>
        </div>
        <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="text-sm text-gray-500 dark:text-gray-400">运行中</div>
          <div className="text-2xl font-bold text-blue-600">{statistics.processing}</div>
        </div>
        <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="text-sm text-gray-500 dark:text-gray-400">已完成</div>
          <div className="text-2xl font-bold text-green-600">{statistics.completed}</div>
        </div>
        <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="text-sm text-gray-500 dark:text-gray-400">失败</div>
          <div className="text-2xl font-bold text-red-600">{statistics.failed}</div>
        </div>
        <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="text-sm text-gray-500 dark:text-gray-400">已终止</div>
          <div className="text-2xl font-bold text-orange-600">{statistics.aborted}</div>
        </div>
      </div>

      {/* 队列控制栏 */}
      <div className="mb-4 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={handleClearCompleted}
              className="rounded bg-red-500 px-3 py-1.5 text-sm text-white hover:bg-red-600 disabled:opacity-50"
              disabled={statistics.completed === 0}
            >
              清空已完成
            </button>
            <button
              onClick={handleClearAborted}
              className="rounded bg-orange-500 px-3 py-1.5 text-sm text-white hover:bg-orange-600 disabled:opacity-50"
              disabled={statistics.aborted === 0}
            >
              清空已终止
            </button>
            <button
              onClick={handleClearFailed}
              className="rounded bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 disabled:opacity-50"
              disabled={statistics.failed === 0}
            >
              清空已失败
            </button>
          </div>

          {/* 过滤器 */}
          <div className="flex gap-1">
            {(['all', 'pending', 'processing', 'completed', 'failed', 'aborted'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                className={`rounded px-3 py-1.5 text-sm ${
                  filter === status
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300'
                }`}
              >
                {status === 'all' ? '全部' : statusLabels[status]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 队列列表 */}
      <div className="flex flex-col overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
        <div className="border-b border-gray-200 p-4 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">队列任务</h2>
        </div>

        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="text-gray-500">加载中...</div>
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-gray-500">
            <div className="text-center">
              <div className="text-4xl">📋</div>
              <p className="mt-2">暂无任务</p>
              <p className="mt-1 text-sm">从文生图或图生图页面添加任务到队列</p>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-fit min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-900">
                  <tr>
                    <th className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      任务 ID
                    </th>
                    <th className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      模式
                    </th>
                    <th className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500" style={{ width: '200px', maxWidth: '200px' }}>
                      提示词
                    </th>
                    <th className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      状态
                    </th>
                    <th className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      进度
                    </th>
                    <th className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      创建时间
                    </th>
                    <th className="whitespace-nowrap px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800">
                  {tasks.map((task) => (
                    <tr
                      key={task.taskId}
                      onClick={() => setSelectedTaskId(task.taskId)}
                      className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <td className="whitespace-nowrap px-6 py-3 text-xs font-mono">
                        {task.taskId.substring(0, 12)}...
                      </td>
                      <td className="whitespace-nowrap px-6 py-3 text-sm">{task.mode}</td>
                      <td className="max-w-[200px] overflow-hidden text-ellipsis whitespace-nowrap px-6 py-3 text-sm">
                        {task.prompt?.substring(0, 30) || '-'}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3 text-sm">
                        <span className={statusColors[task.status]}>{statusLabels[task.status]}</span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-3 text-sm">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 rounded-full bg-gray-200">
                              <div
                                className="h-2 rounded-full bg-blue-500 transition-all"
                                style={{ width: `${task.progress}%` }}
                              />
                            </div>
                            <span className="text-xs">{task.progress}%</span>
                          </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-3 text-sm text-gray-500">
                        {formatTime(task.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3 text-right text-sm">
                        <div className="flex items-center justify-end gap-3">
                          {/* 终止按钮 - 仅运行中显示 */}
                          {task.status === 'processing' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAbortTask(task.taskId);
                              }}
                              className="text-red-600 hover:underline"
                              title="终止任务"
                            >
                              终止
                            </button>
                          )}
                          {/* 删除按钮 - 非运行中显示 */}
                          {task.status !== 'processing' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveTask(task.taskId);
                              }}
                              className="text-red-600 hover:underline"
                              title="删除任务"
                            >
                              删除
                            </button>
                          )}
                          {/* 详情按钮 */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTaskId(task.taskId);
                            }}
                            className="text-blue-600 hover:underline"
                            title="查看详情"
                          >
                            详情
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 分页控件 */}
            {(() => {
              console.log('渲染检查 - totalPages:', totalPages, 'tasks.length:', tasks.length, '条件结果:', totalPages > 0 && tasks.length > 0);
              return totalPages > 0 && tasks.length > 0 ? (
              <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4 dark:border-gray-700">
                <div className="text-sm text-gray-500">
                  第 {currentPage} 页，共 {totalPages} 页（共 {totalItems} 条）
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="rounded px-3 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    首页
                  </button>
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="rounded px-3 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    上一页
                  </button>
                  <span className="flex items-center px-3 text-sm">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="rounded px-3 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    下一页
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="rounded px-3 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    末页
                  </button>
                </div>
              </div>
              ) : null;
            })()}
          </>
        )}
      </div>

      {/* 任务详情面板（侧边栏） */}
      {selectedTask && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-auto border-l bg-white shadow-xl dark:bg-gray-800">
          <div className="p-4">
            <TaskDetailPanel
              task={selectedTask}
              onClose={() => setSelectedTaskId(null)}
              onRemove={() => handleRemoveTask(selectedTask.taskId)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default QueuePage;
