import React, { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface TooltipProps {
  /** 提示内容 */
  content: string;
  /** 触发方式 */
  trigger?: 'hover' | 'click';
  /** 显示位置 */
  placement?: 'top' | 'bottom' | 'left' | 'right';
  /** 子元素 */
  children: ReactNode;
  /** 自定义类名 */
  className?: string;
  /** 延迟显示时间(毫秒) */
  showDelay?: number;
  /** 延迟隐藏时间(毫秒) */
  hideDelay?: number;
  /** 是否仅当内容溢出时显示 */
  showOnlyOverflow?: boolean;
}

const PLACEMENT_STYLES: Record<string, { tooltip: string; arrow: string }> = {
  top: {
    tooltip: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    arrow: 'top-full left-1/2 -translate-x-1/2 border-t-current border-r-transparent border-l-transparent border-b-0',
  },
  bottom: {
    tooltip: 'top-full left-1/2 -translate-x-1/2 mt-2',
    arrow: 'bottom-full left-1/2 -translate-x-1/2 border-b-current border-r-transparent border-l-transparent border-t-0',
  },
  left: {
    tooltip: 'right-full top-1/2 -translate-y-1/2 mr-2',
    arrow: 'left-full top-1/2 -translate-y-1/2 border-l-current border-t-transparent border-b-transparent border-r-0',
  },
  right: {
    tooltip: 'left-full top-1/2 -translate-y-1/2 ml-2',
    arrow: 'right-full top-1/2 -translate-y-1/2 border-r-current border-t-transparent border-b-transparent border-l-0',
  },
};

/**
 * 自定义 Tooltip 组件
 * 类似 ElementUI 风格的工具提示组件
 */
export function Tooltip({
  content,
  trigger = 'hover',
  placement = 'top',
  children,
  className,
  showDelay = 0,
  hideDelay = 200,
  showOnlyOverflow = false,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const childRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const [isOverflowing, setIsOverflowing] = useState(!showOnlyOverflow);
  const [mounted, setMounted] = useState(false);

  const checkOverflow = useCallback(() => {
    if (!showOnlyOverflow) {
      return true;
    }

    const element = childRef.current;
    if (!element) {
      return true;
    }
    const hasOverflow = element.scrollWidth > element.clientWidth;
    setIsOverflowing(hasOverflow);
    return hasOverflow;
  }, [showOnlyOverflow]);

  useEffect(() => {
    if (!showOnlyOverflow) {
      return;
    }

    const timer = setTimeout(() => {
      checkOverflow();
    }, 100);

    const element = childRef.current;
    if (!element) {
      return () => clearTimeout(timer);
    }

    const observer = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        checkOverflow();
      });
    });
    observer.observe(element);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [content, showOnlyOverflow, checkOverflow]);

  const updatePosition = useCallback(() => {
    if (!containerRef.current || !tooltipRef.current) {
      return;
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    const tooltipRect = tooltipRef.current.getBoundingClientRect();

    let top = 0;
    let left = 0;

    switch (placement) {
      case 'top':
        top = containerRect.top - tooltipRect.height - 8;
        left = containerRect.left + (containerRect.width - tooltipRect.width) / 2;
        break;
      case 'bottom':
        top = containerRect.bottom + 8;
        left = containerRect.left + (containerRect.width - tooltipRect.width) / 2;
        break;
      case 'left':
        top = containerRect.top + (containerRect.height - tooltipRect.height) / 2;
        left = containerRect.left - tooltipRect.width - 8;
        break;
      case 'right':
        top = containerRect.top + (containerRect.height - tooltipRect.height) / 2;
        left = containerRect.right + 8;
        break;
    }

    setTooltipStyle({
      top: `${top}px`,
      left: `${left}px`,
    });
  }, [placement]);

  const show = useCallback(() => {
    if (!isOverflowing) {
      return;
    }
    clearTimeout(hideTimerRef.current);
    showTimerRef.current = setTimeout(() => {
      setVisible(true);
    }, showDelay);
  }, [isOverflowing, showDelay]);

  const hide = useCallback(() => {
    clearTimeout(showTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setVisible(false);
      setMounted(false);
    }, hideDelay);
  }, [hideDelay]);

  const toggle = useCallback(() => {
    if (visible) {
      hide();
    } else {
      show();
    }
  }, [visible, show, hide]);

  useEffect(() => {
    if (visible) {
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [visible, updatePosition]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    let rafId: number;
    const checkPosition = () => {
      if (tooltipRef.current && containerRef.current) {
        const tooltipRect = tooltipRef.current.getBoundingClientRect();
        // 检查是否获取到有效位置（不在初始的 -1000, -1000）
        if (tooltipRect.top !== -1000 || tooltipRect.left !== -1000) {
          updatePosition();
          setMounted(true);
        } else {
          // 位置还没准备好，继续等待下一帧
          rafId = requestAnimationFrame(checkPosition);
        }
      }
    };

    rafId = requestAnimationFrame(checkPosition);

    return () => cancelAnimationFrame(rafId);
  }, [visible, updatePosition]);

  useEffect(() => {
    return () => {
      clearTimeout(showTimerRef.current);
      clearTimeout(hideTimerRef.current);
    };
  }, []);

  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        hide();
      }
    },
    [hide]
  );

  useEffect(() => {
    if (trigger === 'click') {
      if (visible) {
        document.addEventListener('click', handleClickOutside);
      } else {
        document.removeEventListener('click', handleClickOutside);
      }
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [visible, trigger, handleClickOutside]);

  const handleMouseEnter = trigger === 'hover' ? show : undefined;
  const handleMouseLeave = trigger === 'hover' ? hide : undefined;
  const handleClick = trigger === 'click' ? toggle : undefined;

  const placementStyle = PLACEMENT_STYLES[placement] || PLACEMENT_STYLES.top;

  return (
    <>
      <div
        ref={containerRef}
        className={`relative inline-flex ${className || ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        <div style={{width:'100%'}} ref={childRef}>{children}</div>
      </div>

      {visible &&
        createPortal(
          <div
            ref={tooltipRef}
            className="fixed z-[9999]"
            style={{
              ...tooltipStyle,
              opacity: mounted ? 1 : 0,
              transition: mounted ? 'opacity 0.15s ease-in-out' : 'none',
            }}
            role="tooltip"
          >
            <div
              className={`absolute h-0 w-0 border-4 ${placementStyle.arrow}`}
            />

            <div className="max-w-xs whitespace-nowrap overflow-hidden text-ellipsis rounded-md bg-gray-900 px-3 py-2 text-sm text-white shadow-lg dark:bg-gray-700">
              {content}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
