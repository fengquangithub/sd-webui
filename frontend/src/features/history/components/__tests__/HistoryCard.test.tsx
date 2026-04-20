import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { HistoryCard } from '../HistoryCard';

import type { HistoryRecord } from '../../api/historyApi';

/**
 * Mock 数据
 */
const createMockRecord = (overrides?: Partial<HistoryRecord>): HistoryRecord => ({
  id: 1,
  taskId: 'task-1',
  mode: 'txt2img',
  prompt: 'A beautiful landscape with mountains and lakes, high quality, detailed',
  negativePrompt: 'low quality, blurry',
  sampler: 'euler_a',
  steps: 20,
  cfgScale: 7.5,
  seed: 123456,
  width: 512,
  height: 512,
  imageUrl: '/images/test.png',
  thumbnailUrl: '/thumbnails/test.png',
  status: 'completed',
  generationTime: 5.5,
  isFavorite: false,
  rating: 0,
  tags: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('HistoryCard', () => {
  const mockHandlers = {
    onToggleFavorite: vi.fn(),
    onDelete: vi.fn(),
    onToggleSelection: vi.fn(),
  };

  it('应该正确渲染卡片基本信息', () => {
    const record = createMockRecord();

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    // 检查提示词预览
    expect(screen.getByText(/A beautiful landscape/)).toBeInTheDocument();

    // 检查参数信息
    expect(screen.getByText('20 步')).toBeInTheDocument();
    expect(screen.getByText('CFG:7.5')).toBeInTheDocument();

    // 检查图片
    const img = screen.getByAltText(/A beautiful landscape/);
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', '/images/test.png');
  });

  it('应该显示收藏按钮并触发回调', () => {
    const record = createMockRecord({ isFavorite: false });

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    const favoriteButton = screen.getByRole('button', { name: /加入收藏/ });
    expect(favoriteButton).toBeInTheDocument();

    fireEvent.click(favoriteButton);
    expect(mockHandlers.onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  it('已收藏的记录应该显示实心星星', () => {
    const record = createMockRecord({ isFavorite: true });

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    expect(screen.getByText('⭐')).toBeInTheDocument();
  });

  it('在选择模式下应该显示选择框', () => {
    const record = createMockRecord();

    render(<HistoryCard record={record} isSelected={true} isSelectMode={true} {...mockHandlers} />);

    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toBeChecked();
  });

  it('选择模式下的点击应该触发选择回调', () => {
    const record = createMockRecord();

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={true} {...mockHandlers} />,
    );

    // 点击卡片
    fireEvent.click(screen.getByRole('article') || document.body);

    expect(mockHandlers.onToggleSelection).toHaveBeenCalledTimes(1);
  });

  it('非选择模式下点击卡片不应该触发选择回调', () => {
    const record = createMockRecord();

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    // 点击卡片（不应该触发选择）
    const card = screen.getByAltText(/A beautiful landscape/).closest('div');
    if (card) {
      fireEvent.click(card);
    }

    expect(mockHandlers.onToggleSelection).not.toHaveBeenCalled();
  });

  it('删除按钮应该触发删除回调', () => {
    const record = createMockRecord();

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    // 模拟 hover 显示操作按钮
    const card = screen.getByAltText(/A beautiful landscape/).closest('.group');
    if (card) {
      fireEvent.mouseEnter(card);
    }

    const deleteButton = screen.getByRole('button', { name: /删除/ });
    expect(deleteButton).toBeInTheDocument();

    fireEvent.click(deleteButton);
    expect(mockHandlers.onDelete).toHaveBeenCalledTimes(1);
  });

  it('应该正确处理长提示词的截断显示', () => {
    const longPrompt = 'A'.repeat(100);
    const record = createMockRecord({ prompt: longPrompt });

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    // 应该显示截断后的提示词
    const promptElement = screen.getByTitle(longPrompt);
    expect(promptElement).toBeInTheDocument();
  });

  it('应该显示生成时间', () => {
    const record = createMockRecord({ generationTime: 10.5 });

    render(
      <HistoryCard record={record} isSelected={false} isSelectMode={false} {...mockHandlers} />,
    );

    expect(screen.getByText('10.5s')).toBeInTheDocument();
  });
});
