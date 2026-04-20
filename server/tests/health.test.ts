import { describe, it, expect } from 'bun:test';
import app from '../src/app';

describe('Health API', () => {
  it('应返回健康状态', async () => {
    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data).toEqual({
      success: true,
      data: {
        status: 'ok',
        timestamp: expect.any(String),
      },
    });
  });

  it('应返回版本信息', async () => {
    const res = await app.request('/api/v1/version');
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data).toEqual({
      success: true,
      data: {
        version: '1.0.0',
        buildDate: expect.any(String),
      },
    });
  });

  it('应处理 404 错误', async () => {
    const res = await app.request('/api/v1/nonexistent');
    expect(res.status).toBe(404);

    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.error.code).toBe('NOT_FOUND_0002');
  });
});
