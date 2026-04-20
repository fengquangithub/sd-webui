import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { Button } from '../Button';

describe('Button', () => {
  it('应正确渲染按钮文本', () => {
    render(<Button>点击我</Button>);
    expect(screen.getByText('点击我')).toBeInTheDocument();
  });

  it('应支持不同的变体', () => {
    const { container: primary } = render(<Button variant="primary">主要</Button>);
    expect(primary.firstChild).toHaveClass('bg-blue-600');

    const { container: secondary } = render(<Button variant="secondary">次要</Button>);
    expect(secondary.firstChild).toHaveClass('bg-gray-200');
  });

  it('应支持禁用状态', () => {
    render(<Button disabled>禁用</Button>);
    expect(screen.getByText('禁用')).toBeDisabled();
  });

  it('应支持加载状态', () => {
    render(<Button loading>加载中</Button>);
    expect(screen.getByText('加载中')).toBeDisabled();
    expect(document.querySelector('svg')).toBeInTheDocument(); // Spinner
  });

  it('应支持不同的尺寸', () => {
    const { container: sm } = render(<Button size="sm">小</Button>);
    expect(sm.firstChild).toHaveClass('px-3 py-1.5 text-sm');

    const { container: lg } = render(<Button size="lg">大</Button>);
    expect(lg.firstChild).toHaveClass('px-6 py-3 text-lg');
  });
});
