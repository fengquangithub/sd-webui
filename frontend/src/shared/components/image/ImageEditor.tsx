import React, { useState, useRef, useCallback, useEffect } from 'react';

import { Button } from '@components/ui/Button';
import { Slider } from '@components/ui/Slider';
import { cn } from '@utils/cn';

export interface ImageEditorProps {
  /** 图片 URL */
  src: string;
  /** 图片标题 */
  title?: string;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 自定义类名 */
  className?: string;
  /** 导出回调 */
  onExport?: (blob: Blob | null, filename: string) => void;
  /** 关闭回调 */
  onClose?: () => void;
}

type CropMode = 'free' | '1:1' | '4:3' | '16:9' | '3:2';

/**
 * 图片编辑器组件
 *
 * 支持功能：
 * - 裁剪（自由裁剪 + 预设比例）
 * - 旋转（90°/180°/自由旋转）
 * - 缩放（百分比/像素）
 * - 翻转（水平/垂直）
 * - 撤销/重做
 * - 导出为 PNG/JPG/WebP
 */
export const ImageEditor: React.FC<ImageEditorProps> = ({
  src,
  title,
  showToolbar = true,
  className,
  onExport,
  onClose,
}) => {
  // 图像变换状态
  const [rotation, setRotation] = useState(0); // 旋转角度 (0-360)
  const [scale, setScale] = useState(1); // 缩放比例
  const [flipH, setFlipH] = useState(false); // 水平翻转
  const [flipV, setFlipV] = useState(false); // 垂直翻转

  // 裁剪状态
  const [cropMode, setCropMode] = useState<CropMode>('free');
  const [cropArea, setCropArea] = useState({ x: 0, y: 0, width: 100, height: 100 }); // 百分比
  const [isCropping, setIsCropping] = useState(false);

  // 画布引用
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 历史记录 (撤销/重做)
  const [history, setHistory] = useState<
    Array<{ rotation: number; scale: number; flipH: boolean; flipV: boolean }>
  >([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // 保存当前状态到历史
  const saveToHistory = useCallback(() => {
    const currentState = { rotation, scale, flipH, flipV };
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(currentState);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [rotation, scale, flipH, flipV, history, historyIndex]);

  // 撤销
  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const prevState = history[historyIndex - 1];
      setRotation(prevState.rotation);
      setScale(prevState.scale);
      setFlipH(prevState.flipH);
      setFlipV(prevState.flipV);
      setHistoryIndex(historyIndex - 1);
    }
  }, [history, historyIndex]);

  // 重做
  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextState = history[historyIndex + 1];
      setRotation(nextState.rotation);
      setScale(nextState.scale);
      setFlipH(nextState.flipH);
      setFlipV(nextState.flipV);
      setHistoryIndex(historyIndex + 1);
    }
  }, [history, historyIndex]);

  // 重置所有变换
  const resetAll = useCallback(() => {
    saveToHistory();
    setRotation(0);
    setScale(1);
    setFlipH(false);
    setFlipV(false);
    setCropArea({ x: 0, y: 0, width: 100, height: 100 });
  }, [saveToHistory]);

  // 旋转 90 度
  const rotate90 = useCallback(() => {
    saveToHistory();
    setRotation((prev) => (prev + 90) % 360);
  }, [saveToHistory]);

  // 旋转 180 度
  const rotate180 = useCallback(() => {
    saveToHistory();
    setRotation((prev) => (prev + 180) % 360);
  }, [saveToHistory]);

  // 翻转
  const toggleFlipH = useCallback(() => {
    saveToHistory();
    setFlipH((prev) => !prev);
  }, [saveToHistory]);

  const toggleFlipV = useCallback(() => {
    saveToHistory();
    setFlipV((prev) => !prev);
  }, [saveToHistory]);

  // 导出图片
  const exportImage = useCallback(
    async (format: 'png' | 'jpeg' | 'webp' = 'png', quality: number = 1) => {
      const canvas = canvasRef.current;
      if (!canvas) {return null;}

      const ctx = canvas.getContext('2d');
      if (!ctx) {return null;}

      const img = new Image();
      img.crossOrigin = 'anonymous';

      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.src = src;
      });

      // 计算裁剪区域
      const cropX = (cropArea.x / 100) * img.width;
      const cropY = (cropArea.y / 100) * img.height;
      const cropWidth = (cropArea.width / 100) * img.width;
      const cropHeight = (cropArea.height / 100) * img.height;

      // 设置画布尺寸
      canvas.width = cropWidth;
      canvas.height = cropHeight;

      // 清除画布
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 保存状态
      ctx.save();

      // 移动到中心
      ctx.translate(canvas.width / 2, canvas.height / 2);

      // 应用旋转
      ctx.rotate((rotation * Math.PI) / 180);

      // 应用翻转
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

      // 应用缩放
      ctx.scale(scale, scale);

      // 绘制图片 (居中)
      ctx.drawImage(img, -img.width / 2, -img.height / 2, img.width, img.height);

      // 恢复状态
      ctx.restore();

      // 导出
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, `image/${format}`, quality);
      });

      if (blob && onExport) {
        const filename = `edited-${Date.now()}.${format}`;
        onExport(blob, filename);
      }

      return blob;
    },
    [src, rotation, scale, flipH, flipV, cropArea, onExport],
  );

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
      if (e.key === 'r' || e.key === 'R') {
        resetAll();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, resetAll, onClose]);

  // 初始化时保存状态
  useEffect(() => {
    if (history.length === 0) {
      setHistory([{ rotation: 0, scale: 1, flipH: false, flipV: false }]);
      setHistoryIndex(0);
    }
  }, []);

  return (
    <div className={cn('relative overflow-hidden bg-gray-900', className)}>
      {/* 隐藏的原图加载 */}
      <img src={src} alt="" className="hidden" crossOrigin="anonymous" />

      {/* 隐藏的导出画布 */}
      <canvas ref={canvasRef} className="hidden" />

      {/* 主显示区域 */}
      <div ref={containerRef} className="flex h-full w-full items-center justify-center p-8">
        <div
          className="relative transition-transform duration-75"
          style={{
            transform: `rotate(${rotation}deg) scale(${scale}) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
          }}
        >
          <img
            src={src}
            alt={title || '编辑'}
            className="max-w-none select-none"
            draggable={false}
            style={{
              clipPath:
                cropMode !== 'free'
                  ? `inset(${cropArea.y}% ${100 - cropArea.y - cropArea.height}% ${100 - cropArea.x - cropArea.width}% ${cropArea.x}%)`
                  : 'none',
            }}
          />

          {/* 裁剪框 */}
          {cropMode !== 'free' && (
            <div
              className="pointer-events-none absolute border-2 border-dashed border-white/50"
              style={{
                left: `${cropArea.x}%`,
                top: `${cropArea.y}%`,
                width: `${cropArea.width}%`,
                height: `${cropArea.height}%`,
              }}
            />
          )}
        </div>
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
          className="absolute right-4 top-4 z-10 rounded-full bg-black/50 p-2 text-white transition-colors hover:bg-black/70"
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

      {/* 底部工具栏 */}
      {showToolbar && (
        <div className="absolute bottom-0 left-0 right-0 border-t border-gray-700 bg-gray-800/90 p-4 backdrop-blur-sm">
          <div className="mx-auto flex max-w-4xl flex-col gap-4">
            {/* 第一行：旋转和翻转 */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={rotate90}
                  className="text-white hover:bg-gray-700"
                  aria-label="旋转 90°"
                >
                  <svg
                    className="mr-1 h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                  90°
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={rotate180}
                  className="text-white hover:bg-gray-700"
                  aria-label="旋转 180°"
                >
                  180°
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={toggleFlipH}
                  className={cn('text-white hover:bg-gray-700', flipH && 'bg-blue-600')}
                  aria-label="水平翻转"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                    />
                  </svg>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={toggleFlipV}
                  className={cn('text-white hover:bg-gray-700', flipV && 'bg-blue-600')}
                  aria-label="垂直翻转"
                >
                  <svg
                    className="h-4 w-4 rotate-90 transform"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                    />
                  </svg>
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={undo}
                  disabled={historyIndex <= 0}
                  className="text-white hover:bg-gray-700 disabled:opacity-50"
                  aria-label="撤销"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
                    />
                  </svg>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={redo}
                  disabled={historyIndex >= history.length - 1}
                  className="text-white hover:bg-gray-700 disabled:opacity-50"
                  aria-label="重做"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6"
                    />
                  </svg>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetAll}
                  className="text-white hover:bg-gray-700"
                  aria-label="重置"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                </Button>
              </div>
            </div>

            {/* 第二行：缩放滑块 */}
            <div className="flex items-center gap-4">
              <span className="w-12 text-xs text-gray-400">缩放:</span>
              <Slider
                value={scale}
                min={0.1}
                max={3}
                step={0.1}
                onChange={(value) => setScale(value as number)}
                className="flex-1"
              />
              <span className="w-12 text-right text-xs text-gray-400">
                {Math.round(scale * 100)}%
              </span>
            </div>

            {/* 第三行：裁剪比例 */}
            <div className="flex items-center gap-2">
              <span className="w-12 text-xs text-gray-400">裁剪:</span>
              {(['free', '1:1', '4:3', '16:9', '3:2'] as CropMode[]).map((mode) => (
                <Button
                  key={mode}
                  variant={cropMode === mode ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setCropMode(mode)}
                  className={cn(
                    'text-xs',
                    cropMode === mode ? 'bg-blue-600 text-white' : 'text-white hover:bg-gray-700',
                  )}
                >
                  {mode === 'free' ? '自由' : mode}
                </Button>
              ))}
            </div>

            {/* 第四行：导出按钮 */}
            <div className="flex items-center justify-between gap-4 border-t border-gray-700 pt-2">
              <div className="text-xs text-gray-400">
                旋转：{rotation}° | 翻转：{flipH ? '水平 ' : ''}
                {flipV ? '垂直' : '无'}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => exportImage('png')}
                  className="text-white hover:bg-gray-700"
                >
                  导出 PNG
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => exportImage('jpeg', 0.9)}
                  className="text-white hover:bg-gray-700"
                >
                  导出 JPG
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => exportImage('webp', 0.8)}
                  className="text-white hover:bg-gray-700"
                >
                  导出 WebP
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageEditor;
