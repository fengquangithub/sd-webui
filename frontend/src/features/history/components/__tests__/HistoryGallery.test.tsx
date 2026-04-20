import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { HistoryGallery } from '../HistoryGallery';

import type { HistoryRecord } from '../../api/historyApi';

/**
 * Mock 数据
 */
const createMockRecords = (count: number): HistoryRecord[] => {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    taskId: `task-${i + 1}`,
    mode: i % 4 === 0 ? 'txt2img' : i % 4 === 1 ? 'img2img' : i % 4 === 2 ? 'inpaint' : 'upscale',
    prompt: `Test prompt ${i + 1}`,
    negativePrompt: 'low quality, blurry',
    sampler: 'euler_a',
    steps: 20,
    cfgScale: 7.5,
    seed: 123456 + i,
    width: 512,
    height: 512,
    imageUrl: `/images/test-${i + 1}.png`,
    thumbnailUrl: `/thumbnails/test-${i + 1}.png`,
    status: 'completed',
    generationTime: 5.5 + i * 0.1,
    isFavorite: i % 5 === 0,
    rating: 0,
    tags: [],
    createdAt: new Date(Date.now() - i * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

describe('HistoryGallery', () => {
  const mockProps = {
    records: createMockRecords(10),
    selectedIds: [],
    isSelectMode: false,
    onToggleFavorite: vi.fn(),
    onDelete: vi.fn(),
    onToggleSelection: vi.fn(),
  };

  it('应该正确渲染空状态', () => {
    render(
      <HistoryGallery
        records={[]}
        selectedIds={[]}
        isSelectMode={false}
        onToggleFavorite={vi.fn()}
        onDelete={vi.fn()}
        onToggleSelection={vi.fn()}
      />,
    );

    expect(screen.getByText('暂无历史记录')).toBeInTheDocument();
    expect(screen.getByText('生成的图片将显示在这里')).toBeInTheDocument();
  });

  it('应该渲染正确数量的卡片', () => {
    const { container } = render(<HistoryGallery {...mockProps} />);

    // 虚拟滚动会渲染可见区域的项目
    expect(container.querySelectorAll('[role="gridcell"]').length).toBeGreaterThan(0);
  });

  it('应该在选择模式下显示选择框', () => {
    render(<HistoryGallery {...mockProps} isSelectMode={true} selectedIds={[1, 3]} />);

    // 检查是否渲染了选择框
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
  });

  it('应该显示收藏标记', () => {
    render(<HistoryGallery {...mockProps} />);

    // 第 1、6、11...条记录应该是收藏
    const favoriteButtons = screen.getAllByText('⭐');
    expect(favoriteButtons.length).toBeGreaterThan(0);
  });

  it('性能测试：应该能处理大量数据而不卡顿', () => {
    const largeDataSet = createMockRecords(1000);

    const startTime = performance.now();

    render(
      <HistoryGallery
        records={largeDataSet}
        selectedIds={[]}
        isSelectMode={false}
        onToggleFavorite={vi.fn()}
        onDelete={vi.fn()}
        onToggleSelection={vi.fn()}
      />,
    );

    const endTime = performance.now();
    const renderTime = endTime - startTime;

    // 渲染时间应该小于 1 秒（虚拟滚动的优势）
    expect(renderTime).toBeLessThan(1000);
  });
});
