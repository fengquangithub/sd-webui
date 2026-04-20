import type { SystemResources, EngineStatus } from '../types/monitor';

const BASE_URL = '/api/v1';

/**
 * 获取系统资源使用情况
 */
export async function getResources(): Promise<SystemResources> {
  const response = await fetch(`${BASE_URL}/monitor/resources`);
  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Failed to get resources');
  }

  return data.data;
}

/**
 * 获取引擎状态
 */
export async function getEngineStatus(): Promise<EngineStatus> {
  const response = await fetch(`${BASE_URL}/monitor/engine`);
  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Failed to get engine status');
  }

  return data.data;
}
