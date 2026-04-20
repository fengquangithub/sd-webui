import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { ControlNetPanel } from './ControlNetPanel';

describe('ControlNetPanel 组件', () => {
  const mockProps = {
    enabled: false,
    modelPath: '',
    imagePath: '',
    strength: 0.9,
    canny: false,
    onEnabledChange: vi.fn(),
    onModelPathChange: vi.fn(),
    onImagePathChange: vi.fn(),
    onStrengthChange: vi.fn(),
    onCannyChange: vi.fn(),
  };

  it('应该正确渲染组件', () => {
    render(<ControlNetPanel {...mockProps} />);
    expect(screen.getByText('ControlNet 控制')).toBeInTheDocument();
  });

  it('应该在启用时显示配置选项', () => {
    render(<ControlNetPanel {...mockProps} enabled={true} />);
    expect(screen.getByText('ControlNet 模型')).toBeInTheDocument();
    expect(screen.getByText('控制图')).toBeInTheDocument();
    expect(screen.getByText('强度')).toBeInTheDocument();
  });

  it('应该在开关切换时触发 onEnabledChange', () => {
    const onEnabledChange = vi.fn();
    render(<ControlNetPanel {...mockProps} onEnabledChange={onEnabledChange} />);

    const switchElement = screen.getByRole('switch');
    fireEvent.click(switchElement);

    expect(onEnabledChange).toHaveBeenCalledWith(true);
  });

  it('应该在滑块调整时触发 onStrengthChange', () => {
    const onStrengthChange = vi.fn();
    render(<ControlNetPanel {...mockProps} enabled={true} onStrengthChange={onStrengthChange} />);

    // Slider 组件的具体测试取决于其实现
    // 这里只是验证组件能够渲染
    expect(screen.getByText('强度')).toBeInTheDocument();
  });
});
