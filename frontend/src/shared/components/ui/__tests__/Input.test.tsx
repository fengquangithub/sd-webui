import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { Input } from '../Input';

describe('Input', () => {
  it('应正确渲染输入框', () => {
    render(<Input placeholder="请输入..." />);
    expect(screen.getByPlaceholderText('请输入...')).toBeInTheDocument();
  });

  it('应支持标签', () => {
    render(<Input label="用户名" />);
    expect(screen.getByText('用户名')).toBeInTheDocument();
  });

  it('应支持错误提示', () => {
    render(<Input error="用户名不能为空" />);
    expect(screen.getByText('用户名不能为空')).toBeInTheDocument();
  });

  it('应支持前缀和后缀', () => {
    render(<Input prefix={<span>¥</span>} suffix={<span>元</span>} placeholder="金额" />);
    expect(screen.getByText('¥')).toBeInTheDocument();
    expect(screen.getByText('元')).toBeInTheDocument();
  });

  it('应支持自定义类名', () => {
    render(<Input className="custom-class" />);
    expect(document.querySelector('.custom-class')).toBeInTheDocument();
  });
});
