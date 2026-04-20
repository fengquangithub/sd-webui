import { type FC, useRef, useState, useCallback, useEffect } from 'react';

import { cn } from '@utils/cn';

export interface MaskEditorProps {
  /** 底图 URL */
  imageUrl: string;
  /** 蒙版数据 (Base64 或 ImageData) */
  maskData?: string | ImageData;
  /** 蒙版变化回调 */
  onMaskChange?: (maskData: ImageData) => void;
  /** 画笔大小 */
  brushSize?: number;
  /** 是否启用 */
  disabled?: boolean;
  /** 自定义类名 */
  className?: string;
}

/**
 * 蒙版编辑器组件
 *
 * 功能：
 * - 在底图上绘制蒙版
 * - 支持画笔涂抹和擦除
 * - 实时预览蒙版效果
 * - 导出蒙版数据
 *
 * @example
 * ```tsx
 * <MaskEditor
 *   imageUrl="/path/to/image.png"
 *   onMaskChange={(data) => console.log(data)}
 *   brushSize={20}
 * />
 * ```
 */
export const MaskEditor: FC<MaskEditorProps> = ({
  imageUrl,
  maskData: externalMaskData,
  onMaskChange,
  brushSize = 20,
  disabled = false,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });
  const [currentBrushSize, setCurrentBrushSize] = useState(brushSize);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  /**
   * 加载蒙版数据
   */
  const loadMaskData = useCallback((data: string | ImageData) => {
    const overlayCanvas = overlayCanvasRef.current;
    if (!overlayCanvas) {return;}

    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) {return;}

    if (typeof data === 'string') {
      // Base64 格式
      const img = new Image();
      img.src = data;
      img.onload = () => {
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        ctx.drawImage(img, 0, 0, overlayCanvas.width, overlayCanvas.height);
      };
    } else {
      // ImageData 格式
      ctx.putImageData(data, 0, 0);
    }
  }, []);

  /**
   * 初始化画布
   */
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;

    img.onload = () => {
      const canvas = canvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;

      if (!canvas || !overlayCanvas) {return;}

      // 设置画布尺寸为图片尺寸（最大限制）
      const maxSize = 1024;
      let width = img.width;
      let height = img.height;

      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.floor(width * ratio);
        height = Math.floor(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;
      overlayCanvas.width = width;
      overlayCanvas.height = height;

      setCanvasSize({ width, height });

      // 绘制底图
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        setImageLoaded(true);
      }

      // 加载外部蒙版数据
      if (externalMaskData) {
        loadMaskData(externalMaskData);
      }
    };

    img.onerror = () => {
      console.error('Failed to load image');
    };
  }, [imageUrl, externalMaskData, loadMaskData]);

  /**
   * 更新画笔大小时同步
   */
  useEffect(() => {
    setCurrentBrushSize(brushSize);
  }, [brushSize]);

  /**
   * 获取鼠标/触摸位置
   */
  const getPosition = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) {return { x: 0, y: 0 };}

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height),
    };
  }, []);

  /**
   * 开始绘制
   */
  const startDrawing = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (disabled) {return;}

      setIsDrawing(true);
      const pos = getPosition(e);
      setLastPos(pos);
    },
    [disabled, getPosition],
  );

  /**
   * 绘制中
   */
  const draw = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing || disabled) {return;}

      const canvas = overlayCanvasRef.current;
      if (!canvas) {return;}

      const ctx = canvas.getContext('2d');
      if (!ctx) {return;}

      const pos = getPosition(e);

      // 绘制圆形笔刷
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, currentBrushSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 0, 0, 0.5)'; // 红色半透明蒙版
      ctx.fill();

      // 连接到上一个点（平滑绘制）
      ctx.beginPath();
      ctx.moveTo(lastPos.x, lastPos.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
      ctx.lineWidth = currentBrushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      setLastPos(pos);

      // 触发蒙版变化回调
      if (onMaskChange) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        onMaskChange(imageData);
      }
    },
    [isDrawing, disabled, getPosition, currentBrushSize, lastPos, onMaskChange],
  );

  /**
   * 停止绘制
   */
  const stopDrawing = useCallback(() => {
    setIsDrawing(false);
  }, []);

  /**
   * 清除蒙版
   */
  const clearMask = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) {return;}

    const ctx = canvas.getContext('2d');
    if (!ctx) {return;}

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (onMaskChange) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      onMaskChange(imageData);
    }
  }, [onMaskChange]);

  /**
   * 反转蒙版
   */
  const invertMask = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) {return;}

    const ctx = canvas.getContext('2d');
    if (!ctx) {return;}

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      // 反转 alpha 通道
      data[i + 3] = 255 - data[i + 3];
    }

    ctx.putImageData(imageData, 0, 0);

    if (onMaskChange) {
      onMaskChange(imageData);
    }
  }, [onMaskChange]);

  /**
   * 导出蒙版
   */
  const exportMask = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) {return null;}

    return canvas.toDataURL('image/png');
  }, []);

  /**
   * 下载蒙版
   */
  const downloadMask = useCallback(() => {
    const dataURL = exportMask();
    if (!dataURL) {return;}

    const link = document.createElement('a');
    link.download = `mask-${Date.now()}.png`;
    link.href = dataURL;
    link.click();
  }, [exportMask]);

  return (
    <div className={cn('relative inline-block select-none', className)}>
      {/* 画布容器 */}
      <div
        className={cn(
          'relative overflow-hidden rounded-lg shadow-lg',
          disabled && 'cursor-not-allowed opacity-50',
        )}
        style={{
          cursor: disabled ? 'not-allowed' : isDrawing ? 'crosshair' : 'default',
        }}
      >
        {/* 底图画布 */}
        <canvas ref={canvasRef} className="block" style={{ maxWidth: '100%', height: 'auto' }} />

        {/* 蒙版覆盖层 */}
        <canvas
          ref={overlayCanvasRef}
          className={cn('absolute inset-0', disabled && 'pointer-events-none')}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          style={{ touchAction: 'none' }}
        />

        {/* 画笔大小指示器 */}
        {!disabled && isDrawing && (
          <div
            className="pointer-events-none absolute z-10 rounded-full border-2 border-white"
            style={{
              width: currentBrushSize,
              height: currentBrushSize,
              left: lastPos.x - currentBrushSize / 2,
              top: lastPos.y - currentBrushSize / 2,
              transform: 'translate(-50%, -50%)',
            }}
          />
        )}

        {/* 加载状态 */}
        {!imageLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
            <div className="text-center text-gray-500 dark:text-gray-400">
              <div className="mb-2 animate-spin">⏳</div>
              <p className="text-sm">加载图像中...</p>
            </div>
          </div>
        )}
      </div>

      {/* 工具栏 */}
      {!disabled && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={clearMask}
            className="rounded bg-gray-200 px-3 py-1.5 text-xs transition-colors hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
          >
            清除蒙版
          </button>
          <button
            onClick={invertMask}
            className="rounded bg-gray-200 px-3 py-1.5 text-xs transition-colors hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
          >
            反转蒙版
          </button>
          <button
            onClick={downloadMask}
            className="rounded bg-blue-600 px-3 py-1.5 text-xs text-white transition-colors hover:bg-blue-700"
          >
            下载蒙版
          </button>
        </div>
      )}

      {/* 使用说明 */}
      <div className="mt-2 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50">
        <h4 className="mb-1 text-xs font-medium text-gray-700 dark:text-gray-300">使用说明</h4>
        <ul className="space-y-0.5 text-xs text-gray-600 dark:text-gray-400">
          <li>• 在图像上涂抹以创建蒙版区域</li>
          <li>• 红色区域表示将被修复的部分</li>
          <li>• 使用「清除蒙版」重新开始</li>
          <li>• 使用「反转蒙版」切换选中区域</li>
        </ul>
      </div>
    </div>
  );
};
