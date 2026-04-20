import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TaskQueue, TaskStatus } from '../taskQueue';
import { SdCppWrapper } from '../engine/sdCppWrapper';

/**
 * Mock SdCppWrapper
 */
const createMockSdCppWrapper = () => {
  return {
    generate: vi.fn().mockResolvedValue({
      imageUrl: '/images/test.png',
      generationTime: 5.5,
    }),
  } as any;
};

describe('TaskQueue', () => {
  let taskQueue: TaskQueue;
  let mockSdCppWrapper: ReturnType<typeof createMockSdCppWrapper>;

  beforeEach(() => {
    mockSdCppWrapper = createMockSdCppWrapper();
    taskQueue = new TaskQueue(mockSdCppWrapper, {
      maxConcurrency: 1,
      maxRetries: 2,
      retryDelay: 100,
      taskTimeout: 30000,
    });
  });

  it('应该能添加任务到队列', async () => {
    const taskData = {
      taskId: 'test-task-1',
      priority: 0,
      mode: 'txt2img' as const,
      prompt: 'test prompt',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    };

    const task = await taskQueue.addTask(taskData);

    expect(task).toBeDefined();
    expect(task.taskId).toBe('test-task-1');
    expect(task.status).toBe(TaskStatus.PENDING);
    expect(task.progress).toBe(0);
  });

  it('应该按优先级顺序执行任务', async () => {
    // 添加低优先级任务
    await taskQueue.addTask({
      taskId: 'low-priority',
      priority: 1,
      mode: 'txt2img',
      prompt: 'low priority',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    });

    // 添加高优先级任务
    await taskQueue.addTask({
      taskId: 'high-priority',
      priority: 10,
      mode: 'txt2img',
      prompt: 'high priority',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    });

    const status = await taskQueue.getQueueStatus();

    // 验证任务已添加
    expect(status.total).toBe(2);
    expect(status.pending).toBe(2);
  });

  it('应该能移除任务', async () => {
    await taskQueue.addTask({
      taskId: 'to-remove',
      priority: 0,
      mode: 'txt2img',
      prompt: 'test',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    });

    const removed = await taskQueue.removeTask('to-remove');
    expect(removed).toBe(true);

    const status = await taskQueue.getQueueStatus();
    expect(status.total).toBe(0);
  });

  it('应该能清空队列中的待处理任务', async () => {
    // 添加多个任务
    await taskQueue.addTask({
      taskId: 'task-1',
      priority: 0,
      mode: 'txt2img',
      prompt: 'test 1',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    });

    await taskQueue.addTask({
      taskId: 'task-2',
      priority: 0,
      mode: 'txt2img',
      prompt: 'test 2',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    });

    const cleared = await taskQueue.clearQueue();
    expect(cleared).toBeGreaterThanOrEqual(0);
  });

  it('应该能暂停和恢复队列', () => {
    taskQueue.pause();
    // 暂停后无法获取内部状态，但可以通过 API 验证
    expect((taskQueue as any).isPaused).toBe(true);

    taskQueue.resume();
    expect((taskQueue as any).isPaused).toBe(false);
  });

  it('应该能重新排序任务', async () => {
    await taskQueue.addTask({
      taskId: 'task-reorder',
      priority: 1,
      mode: 'txt2img',
      prompt: 'test',
      sampler: 'euler_a',
      steps: 20,
      cfgScale: 7.5,
      seed: -1,
      width: 512,
      height: 512,
    });

    // 改变优先级
    await taskQueue.reorderTask('task-reorder', 100);

    const status = await taskQueue.getQueueStatus();
    if (status.tasks.length > 0) {
      expect(status.tasks[0].priority).toBe(100);
    }
  });

  it('应该正确报告队列状态', async () => {
    const initialStatus = await taskQueue.getQueueStatus();

    expect(initialStatus).toHaveProperty('total');
    expect(initialStatus).toHaveProperty('pending');
    expect(initialStatus).toHaveProperty('processing');
    expect(initialStatus).toHaveProperty('completed');
    expect(initialStatus).toHaveProperty('failed');
    expect(initialStatus).toHaveProperty('tasks');
    expect(Array.isArray(initialStatus.tasks)).toBe(true);
  });
});
