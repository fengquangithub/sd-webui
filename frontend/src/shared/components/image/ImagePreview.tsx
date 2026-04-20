import { type FC, useRef, useState, useCallback, useEffect } from 'react';

import { Button } from '@components/ui/Button';
import { cn } from '@utils/cn';

export interface ImagePreviewProps {
  /** 图片 URL */
  src?: string;
  /** 图片 URL（别名，兼容旧代码） */
  imageUrl?: string;
  /** 图片标题 */
  title?: string;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 是否自动适应尺寸 */
  fitContainer?: boolean;
  /** 自定义类名 */
  className?: string;
  /** 关闭回调 */
  onClose?: () => void;
}

/**
 * 图片预览组件
 *
 * 支持功能：
 * - 鼠标滚轮缩放
 * - 拖拽平移
 * - 工具栏控制（放大、缩小、重置、下载）
 * - 双击重置视图
 * - ESC 键关闭
 *
 * @example
 * ```tsx
 * <ImagePreview
 *   src="https://example.com/image.png"
 *   title="预览图片"
 *   showToolbar={true}
 *   fitContainer={true}
 * />
 * ```
 */
export const ImagePreview: FC<ImagePreviewProps> = ({
  src,
  imageUrl,
  title,
  showToolbar = true,
  fitContainer = true,
  className,
  onClose,
}) => {
  // 兼容处理：优先使用 src，如果没有则使用 imageUrl
  const imageSrc = src || imageUrl;

  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  /**
   * 图片加载完成后自动适配尺寸
   */
  const handleImageLoad = useCallback(() => {
    if (!containerRef.current || !imageRef.current) {
      return;
    }

    const container = containerRef.current;
    const image = imageRef.current;
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    const imageWidth = image.naturalWidth;
    const imageHeight = image.naturalHeight;

    // 计算合适的缩放比例（留出 10% 边距）
    const scaleX = (containerWidth * 0.9) / imageWidth;
    const scaleY = (containerHeight * 0.9) / imageHeight;
    const fitScale = Math.min(scaleX, scaleY, 1); // 不超过原始尺寸

    setScale(fitScale);
    // 重置位置到中心
    setPosition({ x: 0, y: 0});

    // 3 秒后隐藏提示
    setTimeout(() => {
      setShowHint(false);
    }, 3000);
  }, []);

  /**
   * 处理滚轮缩放（原生事件）
   */
  const handleWheelNative = useCallback((e: WheelEvent) => {
    // 阻止事件冒泡和默认行为
    e.stopPropagation();
    e.preventDefault();

    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setScale((prev) => {
      const newScale = prev * delta;
      return Math.max(0.1, Math.min(newScale, 5));
    });
  }, []);

  /**
   * 注册全局滚轮事件
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    // 使用原生 addEventListener 并设置 capture: true
    container.addEventListener('wheel', handleWheelNative, { passive: false, capture: true });

    return () => {
      container.removeEventListener('wheel', handleWheelNative);
    };
  }, [handleWheelNative]);

  /**
   * 重置视图
   */
  const resetView = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  /**
   * 放大
   */
  const zoomIn = useCallback(() => {
    setScale((prev) => Math.min(prev * 1.2, 5));
  }, []);

  /**
   * 缩小
   */
  const zoomOut = useCallback(() => {
    setScale((prev) => Math.max(prev / 1.2, 0.1));
  }, []);

  /**
   * 处理鼠标按下开始拖拽
   */
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 0) {
        // 左键
        setIsDragging(true);
        dragStartRef.current = {
          x: e.clientX - position.x,
          y: e.clientY - position.y,
        };
      }
    },
    [position],
  );

  /**
   * 处理鼠标移动（绑定到 document）
   */
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) {
        return;
      }

      e.preventDefault();
      setPosition({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      });
    },
    [isDragging],
  );

  /**
   * 处理鼠标松开（绑定到 document）
   */
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  /**
   * 注册全局鼠标事件
   */
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    } else {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  /**
   * 处理鼠标离开容器
   */
  const handleMouseLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  /**
   * 处理双击重置
   */
  const handleDoubleClick = useCallback(() => {
    resetView();
  }, [resetView]);

  /**
   * 处理键盘事件
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
      if (e.key === 'r' || e.key === 'R') {
        resetView();
      }
      if (e.key === '+' || e.key === '=') {
        zoomIn();
      }
      if (e.key === '-' || e.key === '_') {
        zoomOut();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, resetView, zoomIn, zoomOut]);

  /**
   * 下载图片
   */
  const handleDownload = useCallback(() => {
    const link = document.createElement('a');
    link.href = imageSrc;
    link.download = `image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [imageSrc]);

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-gray-900',
        fitContainer ? 'h-full w-full' : 'h-auto w-auto',
        className,
      )}
      ref={containerRef}
      style={{height:'256px'}}
    >
      {/* 图片容器 */}
      <div
        className={cn(
          'flex h-full w-full cursor-grab items-center justify-center',
          isDragging && 'cursor-grabbing',
        )}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        role="application"
        aria-label="图片预览"
      >
        <img
          ref={imageRef}
          src={imageSrc}
          alt={title || '预览'}
          className={cn('max-w-none select-none transition-transform duration-75', 'transform-gpu')}
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transformOrigin: 'center center',
          }}
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          onLoad={handleImageLoad}
        />
      </div>

      {/* 标题 */}
      {title && (
        <div className="absolute left-0 right-0 top-0 bg-gradient-to-b from-black/70 to-transparent p-4">
          <h3 className="truncate text-sm font-medium text-white">{title}</h3>
        </div>
      )}

      {/* 关闭按钮 */}
      {onClose && (
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-black/50 p-2 text-white transition-colors hover:bg-black/70"
          aria-label="关闭"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      )}

      {/* 缩放比例显示 */}
      <div className="absolute bottom-4 left-4 rounded-lg bg-black/70 px-3 py-1.5 font-mono text-xs text-white">
        {Math.round(scale * 100)}%
      </div>

      {/* 工具栏 */}
      {showToolbar && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-black/70 px-4 py-2 backdrop-blur-sm">
          <Button
            variant="ghost"
            size="sm"
            onClick={zoomOut}
            className="text-white hover:bg-white/20"
            aria-label="缩小"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={resetView}
            className="text-white hover:bg-white/20"
            aria-label="重置"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={zoomIn}
            className="text-white hover:bg-white/20"
            aria-label="放大"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
          </Button>

          <div className="mx-1 h-6 w-px bg-white/20" />

          <Button
            variant="ghost"
            size="sm"
            onClick={handleDownload}
            className="text-white hover:bg-white/20"
            aria-label="下载"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
          </Button>
        </div>
      )}

      {/* 操作提示 */}
      {showHint && (
        <div
          className="absolute left-1/2 top-4 -translate-x-1/2 space-y-1 rounded-lg bg-black/20 px-4 py-2 text-center text-xs text-white backdrop-blur-sm pointer-events-none"
          style={{ pointerEvents: 'none' }}
        >
          <div className="relative flex items-center justify-center gap-4">
            <div>
              <p>滚动鼠标滚轮缩放 · 拖拽移动图片 · 双击重置</p>
              <p className="text-gray-400">快捷键：+/- 缩放 · R 重置 · ESC 关闭</p>
            </div>
            <button
              onClick={() => setShowHint(false)}
              className="absolute -right-5 -top-5 flex h-6 w-6 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors"
              style={{ pointerEvents: 'all' }}
              aria-label="关闭提示"
            >
              <svg className="h-3 w-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
