import { type FC, useRef, useState, useCallback, useEffect } from 'react';

import { useTheme } from '@shared/hooks/useTheme';
import { cn } from '@utils/cn';

export interface MaskEditorModalProps {
  /** 底图 URL */
  imageUrl: string;
  /** 蒙版数据 (Canvas、Base64 或 ImageData) */
  maskData?: HTMLCanvasElement | string | ImageData;
  /** 画笔大小 */
  brushSize?: number;
  /** 是否启用 */
  disabled?: boolean;
  /** 是否显示弹窗 */
  visible: boolean;
  /** 关闭弹窗 */
  onClose: () => void;
  /** 确认按钮回调（包含离屏 Canvas） */
  onConfirm: (offscreenCanvas: HTMLCanvasElement) => void;
  /** 自定义类名 */
  className?: string;
}

/**
 * 蒙版编辑器弹窗组件
 *
 * 功能：
 * - 弹窗形式展示蒙版编辑器
 * - 支持鼠标滚轮缩放图片
 * - 支持鼠标拖拽平移图片
 * - 固定高度，超出滚动
 */
export const MaskEditorModal: FC<MaskEditorModalProps> = ({
  imageUrl,
  maskData: externalMaskData,
  brushSize = 20,
  disabled = false,
  visible = false,
  onClose,
  onConfirm,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // 离屏 Canvas - 存储二值化蒙版数据
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [currentBrushSize, setCurrentBrushSize] = useState(brushSize);
  const [lastPos, setLastPos] = useState<{ x: number; y: number } | null>(null);
  // 存储所有绘制路径点
  const pointsRef = useRef<Array<{ x: number; y: number }>>([]);
  // 上一个添加的点位置（用于节流）
  const lastAddedPointRef = useRef<{ x: number; y: number } | null>(null);

  const [imageLoaded, setImageLoaded] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // 撤回/重做功能
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [tool, setTool] = useState<'brush' | 'eraser' | 'rectangle' | 'circle' | 'freeform'>('brush');
  // 新增：填充模式（实心/空心）
  const [fillMode, setFillMode] = useState<'fill' | 'stroke'>('fill');
  // 新增：形状绘制状态
  const [shapeStart, setShapeStart] = useState<{ x: number; y: number } | null>(null);
  const [shapeCurrent, setShapeCurrent] = useState<{ x: number; y: number } | null>(null);
  const [isDrawingShape, setIsDrawingShape] = useState(false);
  // 新增：自由框的点集
  const freeformPointsRef = useRef<Array<{ x: number; y: number }>>([]);

  const MAX_HISTORY = 50;

  // 获取当前主题
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // 光标位置状态
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  // 使用 ref 保存最新的 scale 值，避免事件监听器重复绑定
  const scaleRef = useRef(scale);
  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  /**
   * 保存当前状态到历史记录
   */
  const saveToHistory = useCallback(() => {
    const offscreenCanvas = offscreenCanvasRef.current;
    if (!offscreenCanvas) { return; }

    const offCtx = offscreenCanvas.getContext('2d');
    if (!offCtx) { return; }

    const imageData = offCtx.getImageData(0, 0, offscreenCanvas.width, offscreenCanvas.height);

    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(imageData);

      // 限制历史记录数量
      if (newHistory.length > MAX_HISTORY) {
        newHistory.shift();
        return newHistory;
      }

      return newHistory;
    });
    setHistoryIndex(prev => Math.min(prev + 1, MAX_HISTORY - 1));
  }, [historyIndex]);

  /**
   * 撤回
   */
  const undo = useCallback(() => {
    if (historyIndex <= 0) { return; }

    const overlayCanvas = overlayCanvasRef.current;
    const offscreenCanvas = offscreenCanvasRef.current;
    if (!overlayCanvas || !offscreenCanvas) { return; }

    const ctx = overlayCanvas.getContext('2d');
    const offCtx = offscreenCanvas.getContext('2d');
    if (!ctx || !offCtx) { return; }

    const newIndex = historyIndex - 1;
    const imageData = history[newIndex];

    offCtx.putImageData(imageData, 0, 0);
    ctx.putImageData(imageData, 0, 0);

    setHistoryIndex(newIndex);
  }, [historyIndex, history]);

  /**
   * 重做
   */
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) { return; }

    const overlayCanvas = overlayCanvasRef.current;
    const offscreenCanvas = offscreenCanvasRef.current;
    if (!overlayCanvas || !offscreenCanvas) { return; }

    const ctx = overlayCanvas.getContext('2d');
    const offCtx = offscreenCanvas.getContext('2d');
    if (!ctx || !offCtx) { return; }

    const newIndex = historyIndex + 1;
    const imageData = history[newIndex];

    offCtx.putImageData(imageData, 0, 0);
    ctx.putImageData(imageData, 0, 0);

    setHistoryIndex(newIndex);
  }, [historyIndex, history]);

  /**
   * 加载蒙版数据
   */
  const loadMaskData = useCallback((data: HTMLCanvasElement | string | ImageData) => {
    const overlayCanvas = overlayCanvasRef.current;
    const offscreenCanvas = offscreenCanvasRef.current;
    if (!overlayCanvas || !offscreenCanvas) {return;}

    const ctx = overlayCanvas.getContext('2d');
    const offCtx = offscreenCanvas.getContext('2d');
    if (!ctx || !offCtx) {return;}

    if (data instanceof HTMLCanvasElement) {
      // Canvas 格式 - 直接绘制
      ctx.drawImage(data, 0, 0);
      offCtx.drawImage(data, 0, 0);
    } else if (typeof data === 'string') {
      // Base64 格式
      const img = new Image();
      img.src = data;
      img.onload = () => {
        // 清空两个 Canvas
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        offCtx.clearRect(0, 0, offscreenCanvas.width, offscreenCanvas.height);

        // 同时绘制到两个 Canvas
        ctx.drawImage(img, 0, 0, overlayCanvas.width, overlayCanvas.height);
        offCtx.drawImage(img, 0, 0, offscreenCanvas.width, offscreenCanvas.height);
      };
    } else {
      // ImageData 格式 - 直接赋值
      offCtx.putImageData(data, 0, 0);
      ctx.putImageData(data, 0, 0);
    }
  }, []);

  /**
   * 初始化画布
   */
  useEffect(() => {
    if (!visible) {
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;

    img.onload = () => {
      const canvas = canvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;

      if (!canvas || !overlayCanvas) {return;}

      // 设置画布原始尺寸为图片尺寸（最大限制）
      const maxSize = 2048;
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

      // 创建离屏 Canvas 用于存储二值化蒙版数据
      const offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = width;
      offscreenCanvas.height = height;
      offscreenCanvasRef.current = offscreenCanvas;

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

      // 初始化历史记录（清空状态）
      const offCtx = offscreenCanvas.getContext('2d');
      if (offCtx) {
        const emptyData = offCtx.createImageData(width, height);
        setHistory([emptyData]);
        setHistoryIndex(0);
      }

      // 重置缩放和平移
      setScale(1);
      setPosition({ x: 0, y: 0 });
    };

    img.onerror = () => {
      console.error('Failed to load image');
    };

  }, [imageUrl, visible]); // ✅ 移除 externalMaskData 和 loadMaskData，避免重复初始化

  /**
   * 加载外部蒙版数据（单独处理）
   */
  useEffect(() => {
    if (!visible || !imageLoaded || !externalMaskData) {
      return;
    }

    // 只在初次加载或蒙版数据变化时加载
    loadMaskData(externalMaskData);
  }, [visible, imageLoaded, externalMaskData, loadMaskData]);

  /**
   * 更新画笔大小时同步
   */
  useEffect(() => {
    setCurrentBrushSize(brushSize);
  }, [brushSize]);

  /**
   * 获取鼠标位置（考虑缩放和平移）
   */
  const getPosition = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const overlayCanvas = overlayCanvasRef.current;
    if (!overlayCanvas) {return { x: 0, y: 0 };}

    const rect = overlayCanvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    // 正确的坐标转换公式：
    // 1. 计算鼠标相对于 canvas 显示区域的坐标（包含平移）
    const displayX = clientX - rect.left;
    const displayY = clientY - rect.top;

    // 2. 将显示坐标转换为 Canvas 实际像素坐标
    // Canvas 被 CSS 缩放了 scale 倍，所以实际像素 = 显示坐标 / CSS 尺寸 * 实际尺寸
    return {
      x: (displayX / rect.width) * overlayCanvas.width,
      y: (displayY / rect.height) * overlayCanvas.height,
    };
  }, []);

  /**
   * 开始绘制
   */
  const startDrawing = useCallback(
    (e: React.MouseEvent | React.TouchEvent | MouseEvent) => {
      if (disabled) {return;}

      // 中键或 Shift+ 左键用于拖拽
      const isMiddleButton = 'button' in e && e.button === 1;
      const isShiftKey = 'shiftKey' in e && e.shiftKey;

      if (isMiddleButton || isShiftKey) {
        setIsDragging(true);
        const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
        setDragStart({ x: clientX - position.x, y: clientY - position.y });
        return;
      }

      const pos = getPosition(e as any);

      // 形状工具：记录起始点
      if (['rectangle', 'circle', 'freeform'].includes(tool)) {
        console.log('Shape tool started:', tool, 'at position:', pos);
        setIsDrawingShape(true);
        setShapeStart(pos);
        setShapeCurrent(pos);
        if (tool === 'freeform') {
          freeformPointsRef.current = [pos];
        }
        return;
      }

      // 画笔/橡皮擦：原有逻辑
      setIsDrawing(true);
      // 开始新的路径时，清空之前的点
      pointsRef.current = [pos];
      // 重置节流状态
      lastAddedPointRef.current = pos;
    },
    [disabled, getPosition, position.x, position.y, tool],
  );

  /**
   * 绘制中 - 使用 requestAnimationFrame 优化
   */
  const draw = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

      // 处理拖拽
      if (isDragging) {
        setPosition({
          x: clientX - dragStart.x,
          y: clientY - dragStart.y,
        });
        return;
      }

      // 处理画笔/橡皮擦
      if (isDrawing && ['brush', 'eraser'].includes(tool)) {
        const canvas = overlayCanvasRef.current;
        const offscreenCanvas = offscreenCanvasRef.current;
        if (!canvas || !offscreenCanvas) {return;}

        const ctx = canvas.getContext('2d');
        const offCtx = offscreenCanvas.getContext('2d');
        if (!ctx || !offCtx) {return;}

        const pos = getPosition(e);

        // 节流：只有当点与上一个添加的点距离足够远时才添加
        const minDistance = currentBrushSize / 4; // 最小距离为画笔大小的 1/4
        const lastAddedPoint = lastAddedPointRef.current;

        if (lastAddedPoint) {
          const dx = pos.x - lastAddedPoint.x;
          const dy = pos.y - lastAddedPoint.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < minDistance) {
            // 距离太近，跳过这个点，但仍然更新显示位置
            setLastPos(pos);
            return;
          }
        }

        // 保存当前点到路径数组
        pointsRef.current.push(pos);
        lastAddedPointRef.current = pos;

        // ========== 核心优化：离屏 Canvas + 二值化蒙版 ==========
        // 1. 在离屏 Canvas 上用完全不透明的方式记录蒙版（二值化）
        offCtx.globalAlpha = 1.0; // 完全不透明
        offCtx.lineCap = 'round';
        offCtx.lineJoin = 'round';
        offCtx.lineWidth = currentBrushSize;

        if (tool === 'eraser') {
          // 橡皮擦模式：使用 destination-out 清除蒙版
          offCtx.globalCompositeOperation = 'destination-out';
          offCtx.strokeStyle = 'rgba(255, 255, 255, 1)';
        } else {
          // 画笔模式：使用 source-over 添加蒙版
          offCtx.globalCompositeOperation = 'source-over';
          offCtx.strokeStyle = 'rgb(255, 0, 0)'; // 纯红色，表示被涂抹的区域
        }

        // 绘制路径到离屏 Canvas
        offCtx.beginPath();
        offCtx.moveTo(pointsRef.current[0].x, pointsRef.current[0].y);
        for (let i = 1; i < pointsRef.current.length; i++) {
          offCtx.lineTo(pointsRef.current[i].x, pointsRef.current[i].y);
        }
        offCtx.stroke();

        // 2. 清空显示 Canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 3. 将离屏 Canvas 绘制到显示 Canvas，用 CSS opacity 控制透明度
        ctx.globalAlpha = 1.0; // ✅ 显示 Canvas 用完全不透明
        ctx.drawImage(offscreenCanvas, 0, 0);
        // ============================================================

        // 更新最后一个位置用于显示画笔指示器
        setLastPos(pos);
        return;
      }

      // 处理形状工具拖拽
      if (isDrawingShape && ['rectangle', 'circle', 'freeform'].includes(tool)) {
        const canvas = overlayCanvasRef.current;
        const offscreenCanvas = offscreenCanvasRef.current;
        if (!canvas || !offscreenCanvas) {return;}

        const ctx = canvas.getContext('2d');
        if (!ctx || !shapeStart) {return;}

        const pos = getPosition(e);
        console.log('Shape drawing:', tool, 'from', shapeStart, 'to', pos);
        setShapeCurrent(pos);

        if (tool === 'freeform') {
          freeformPointsRef.current.push(pos);
        }

        // 实时预览：绘制临时形状到 overlayCanvas
        // 1. 先绘制历史蒙版数据
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(offscreenCanvas, 0, 0);

        // 2. 绘制当前形状预览
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = 'rgb(255, 0, 0)';
        ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
        ctx.lineWidth = fillMode === 'stroke' ? currentBrushSize : 1;

        ctx.beginPath();

        if (tool === 'rectangle') {
          const x = Math.min(shapeStart.x, pos.x);
          const y = Math.min(shapeStart.y, pos.y);
          const w = Math.abs(pos.x - shapeStart.x);
          const h = Math.abs(pos.y - shapeStart.y);

          if (fillMode === 'fill') {
            ctx.fillRect(x, y, w, h);
          } else {
            ctx.strokeRect(x, y, w, h);
          }
        } else if (tool === 'circle') {
          const radius = Math.sqrt(
            Math.pow(pos.x - shapeStart.x, 2) + Math.pow(pos.y - shapeStart.y, 2)
          );
          ctx.arc(shapeStart.x, shapeStart.y, radius, 0, Math.PI * 2);
          if (fillMode === 'fill') {
            ctx.fill();
          } else {
            ctx.stroke();
          }
        } else if (tool === 'freeform') {
          const points = freeformPointsRef.current;
          if (points.length > 1) {
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
              ctx.lineTo(points[i].x, points[i].y);
            }
            ctx.closePath();
            if (fillMode === 'fill') {
              ctx.fill();
            } else {
              ctx.stroke();
            }
          }
        }

        return;
      }
    },
    [isDragging, dragStart, isDrawing, isDrawingShape, disabled, getPosition, currentBrushSize, tool, shapeStart, fillMode, shapeCurrent],
  );

  /**
   * 将形状绘制到离屏Canvas（二值化蒙版）
   */
  const applyShapeToOffscreen = useCallback((start: { x: number; y: number }, end: { x: number; y: number }, toolType: string, mode: string, size: number) => {
    const offscreenCanvas = offscreenCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!offscreenCanvas || !overlayCanvas) {
      return;
    }

    const offCtx = offscreenCanvas.getContext('2d');
    const ctx = overlayCanvas.getContext('2d');
    if (!offCtx || !ctx) {
      return;
    }

    offCtx.fillStyle = 'rgb(255, 0, 0)';
    offCtx.strokeStyle = 'rgb(255, 0, 0)';
    offCtx.lineWidth = size;

    offCtx.beginPath();

    if (toolType === 'rectangle') {
      const x = Math.min(start.x, end.x);
      const y = Math.min(start.y, end.y);
      const w = Math.abs(end.x - start.x);
      const h = Math.abs(end.y - start.y);
      if (mode === 'fill') {
        offCtx.fillRect(x, y, w, h);
      } else {
        offCtx.strokeRect(x, y, w, h);
      }
    } else if (toolType === 'circle') {
      const radius = Math.sqrt(Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2));
      offCtx.arc(start.x, start.y, radius, 0, Math.PI * 2);
      if (mode === 'fill') {
        offCtx.fill();
      } else {
        offCtx.stroke();
      }
    } else if (toolType === 'freeform') {
      const points = freeformPointsRef.current;
      if (points.length > 1) {
        offCtx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          offCtx.lineTo(points[i].x, points[i].y);
        }
        offCtx.closePath();
        if (mode === 'fill') {
          offCtx.fill();
        } else {
          offCtx.stroke();
        }
      }
    }

    // 同步到显示Canvas
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    ctx.drawImage(offscreenCanvas, 0, 0);
  }, []);

  /**
   * 停止绘制
   */
  const stopDrawing = useCallback(() => {
    // 画笔/橡皮擦：保存历史（现有逻辑）
    if (isDrawing) {
      saveToHistory();
    }

    // 形状工具：将形状固化到离屏Canvas
    if (isDrawingShape && shapeStart && shapeCurrent) {
      console.log('Applying shape to offscreen:', tool, 'from', shapeStart, 'to', shapeCurrent);
      applyShapeToOffscreen(shapeStart, shapeCurrent, tool, fillMode, currentBrushSize);
      saveToHistory();
    }

    setIsDrawing(false);
    setIsDrawingShape(false);
    setIsDragging(false);
    setShapeStart(null);
    setShapeCurrent(null);
    // 清空路径点和节流状态
    pointsRef.current = [];
    lastAddedPointRef.current = null;
    freeformPointsRef.current = [];
  }, [isDrawing, isDrawingShape, saveToHistory, shapeStart, shapeCurrent, tool, fillMode, currentBrushSize, applyShapeToOffscreen]);

  /**
   * 设置鼠标事件监听（绘制相关）
   */
  useEffect(() => {
    // 只有在弹窗可见且 DOM 加载后才绑定事件
    if (!visible) {return;}

    const container = containerRef.current;
    if (!container) {return;}

    const handleMouseDown = (e: MouseEvent) => {
      // 检查是否在 Canvas 上
      if (e.target instanceof HTMLCanvasElement || e.target instanceof HTMLDivElement) {
        startDrawing(e);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      // 更新光标位置（使用与绘制相同的坐标转换逻辑）
      if (container && overlayCanvasRef.current) {
        const rect = overlayCanvasRef.current.getBoundingClientRect();
        const displayX = e.clientX - rect.left;
        const displayY = e.clientY - rect.top;

        // 转换为 Canvas 实际像素坐标
        const canvasX = (displayX / rect.width) * overlayCanvasRef.current.width;
        const canvasY = (displayY / rect.height) * overlayCanvasRef.current.height;

        setCursorPos({ x: canvasX, y: canvasY });
      }

      if (isDrawing || isDragging) {
        draw(e as any);
      }
    };

    const handleMouseLeave = () => {
      // 鼠标离开容器时清除光标位置
      setCursorPos(null);
    };

    const handleMouseUp = () => {
      if (isDrawing || isDragging) {
        stopDrawing();
      }
    };

    // 在 document 上监听，确保能捕获所有鼠标事件
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    container.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [visible, startDrawing, draw, stopDrawing, isDrawing, isDragging]);

  /**
   * 确认按钮 - 传递离屏 Canvas 给父组件
   */
  const handleConfirm = useCallback(() => {

    const offscreenCanvas = offscreenCanvasRef.current;
    if (!offscreenCanvas) {
      console.warn('[MaskEditorModal] offscreenCanvas is null');
      return;
    }

    // 检查 offscreenCanvas 是否有内容（alpha 通道是否全为 0）
    const offCtx = offscreenCanvas.getContext('2d');
    if (!offCtx) {
      console.warn('[MaskEditorModal] offscreenCanvas context is null');
      return;
    }

    onConfirm(offscreenCanvas);  // ✅ 直接传递 Canvas 引用
  }, [onConfirm]);

  /**
   * 清除蒙版
   */
  const clearMask = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    const offscreenCanvas = offscreenCanvasRef.current;
    if (!canvas || !offscreenCanvas) {return;}

    const ctx = canvas.getContext('2d');
    const offCtx = offscreenCanvas.getContext('2d');
    if (!ctx || !offCtx) {return;}

    // 清空两个 Canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    offCtx.clearRect(0, 0, offscreenCanvas.width, offscreenCanvas.height);
    // ✅ 移除 onMaskChange 调用
  }, []);

  /**
   * 反转蒙版
   */
  const invertMask = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    const offscreenCanvas = offscreenCanvasRef.current;
    if (!canvas || !offscreenCanvas) {return;}

    const ctx = canvas.getContext('2d');
    const offCtx = offscreenCanvas.getContext('2d');
    if (!ctx || !offCtx) {return;}

    // 从离屏 Canvas 获取原始数据（二值化数据）
    const imageData = offCtx.getImageData(0, 0, offscreenCanvas.width, offscreenCanvas.height);
    const data = imageData.data;

    // 反转：红色区域变透明，透明区域变红色（保持二值化）
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];

      if (alpha > 0) {
        // 之前是红色区域（alpha=255）→ 现在变透明（alpha=0）
        data[i] = 0;     // R
        data[i + 1] = 0; // G
        data[i + 2] = 0; // B
        data[i + 3] = 0; // Alpha (完全透明)
      } else {
        // 之前是透明区域（alpha=0）→ 现在变红色（alpha=255，完全不透明）
        data[i] = 255;     // R (纯红)
        data[i + 1] = 0;   // G
        data[i + 2] = 0;   // B
        data[i + 3] = 255; // Alpha (完全不透明)
      }
    }

    // 同时更新两个 Canvas
    offCtx.putImageData(imageData, 0, 0); // 离屏 Canvas 存储实际数据
    ctx.putImageData(imageData, 0, 0);    // 显示 Canvas 用于展示
    // ✅ 移除 onMaskChange 调用
  }, []);

  /**
   * 处理滚轮缩放
   */
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();

    const delta = -e.deltaY;
    const zoomSensitivity = 0.001;
    const newScale = Math.max(0.1, Math.min(5, scaleRef.current + delta * zoomSensitivity));

    setScale(newScale);
  }, []);

  /**
   * 设置滚轮事件监听
   */
  useEffect(() => {
    // 只有在弹窗可见且 DOM 加载后才绑定事件
    if (!visible) {return;}

    const container = containerRef.current;
    if (!container) {return;}

    // 使用原生事件监听，设置 passive: false 以允许 preventDefault
    container.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [visible, handleWheel]);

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
    setScale(prev => Math.min(5, prev * 1.2));
  }, []);

  /**
   * 缩小
   */
  const zoomOut = useCallback(() => {
    setScale(prev => Math.max(0.1, prev / 1.2));
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div
        className={cn(
          'flex h-[90vh] w-[95vw] flex-col rounded-lg bg-white shadow-2xl dark:bg-gray-800',
          className,
        )}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between border-b px-4 py-3 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            编辑蒙版
          </h3>
          <div className="flex items-center gap-2">
            {/* 缩放控制 */}
            <div className="flex items-center gap-1 rounded bg-gray-100 px-2 py-1 dark:bg-gray-700">
              <button
                onClick={zoomOut}
                className="rounded p-1 text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-600"
                title="缩小"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </button>
              <span className="min-w-[60px] text-center text-sm text-gray-700 dark:text-gray-300">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={zoomIn}
                className="rounded p-1 text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-600"
                title="放大"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
              <button
                onClick={resetView}
                className="rounded p-1 text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-600"
                title="重置视图"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              </button>
            </div>

            {/* 关闭按钮 */}
            <button
              onClick={onClose}
              className="rounded p-1 text-gray-500 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-700"
              title="关闭"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* 画布区域 */}
        <div
          ref={containerRef}
          className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900"
          style={{ cursor: isDragging ? 'grabbing' : isDrawing || isDrawingShape ? 'crosshair' : 'grab' }}
        >
          <div
            className="relative flex h-full w-full items-center justify-center"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
            style={{ touchAction: 'none' }}
          >
            <div
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.1s ease-out',
              }}
            >
              {/* 底图画布 */}
              <canvas
                ref={canvasRef}
                className="block"
                style={{
                  maxWidth: '100%',
                  height: 'auto',
                  imageRendering: 'pixelated',
                }}
              />

              {/* 蒙版覆盖层 */}
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0"
                style={{ opacity: 0.5 }}  // ✅ 用 CSS opacity 控制显示透明度
              />

              {/* 画笔大小指示器 - 仅画笔/橡皮擦工具时显示 */}
              {!disabled && !isDragging && cursorPos && ['brush', 'eraser'].includes(tool) && (
                <div
                  className="pointer-events-none absolute z-10 rounded-full border-2 border-white"
                  style={{
                    width: currentBrushSize,
                    height: currentBrushSize,
                    left: cursorPos.x,
                    top: cursorPos.y,
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              )}
            </div>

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
        </div>

        {/* 底部工具栏 */}
        <div className="flex items-center justify-between border-t px-4 py-3 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <button
              onClick={clearMask}
              className="rounded bg-gray-200 px-4 py-2 text-sm transition-colors hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
            >
              清除蒙版
            </button>
            <button
              onClick={invertMask}
              className="rounded bg-gray-200 px-4 py-2 text-sm transition-colors hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
            >
              反转蒙版
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <span>滚轮缩放 · Shift+ 拖拽平移</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded border border-gray-300 bg-white px-4 py-2 text-sm transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:hover:bg-gray-700"
            >
              取消
            </button>
            <button
              onClick={handleConfirm}
              className="rounded bg-blue-600 px-6 py-2 text-sm text-white transition-colors hover:bg-blue-700"
            >
              确认
            </button>
          </div>
        </div>

        {/* 工具栏 - 绝对定位在画布左下角，清除按钮正上方 */}
        <div
          className={cn(
            'absolute bottom-28 left-10 flex items-center gap-2 rounded-lg p-2 shadow-lg backdrop-blur-sm',
            isDark
              ? 'bg-gray-900/90'
              : 'bg-white/90',
          )}
        >
          {/* 画笔工具 */}
          <button
            onClick={() => setTool('brush')}
            className={cn(
              'rounded p-2 transition-colors',
              tool === 'brush'
                ? 'bg-blue-600 text-white'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="画笔"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </button>

          {/* 橡皮擦工具 */}
          <button
            onClick={() => setTool('eraser')}
            className={cn(
              'rounded p-2 transition-colors',
              tool === 'eraser'
                ? 'bg-blue-600 text-white'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="橡皮擦"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>

          <div className={cn('mx-2 h-6 w-px', isDark ? 'bg-gray-700' : 'bg-gray-300')} />

          {/* 矩形框工具 - 新增 */}
          <button
            onClick={() => setTool('rectangle')}
            className={cn(
              'rounded p-2 transition-colors',
              tool === 'rectangle'
                ? 'bg-blue-600 text-white'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="矩形框"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth={2} />
            </svg>
          </button>

          {/* 圆形框工具 - 新增 */}
          <button
            onClick={() => setTool('circle')}
            className={cn(
              'rounded p-2 transition-colors',
              tool === 'circle'
                ? 'bg-blue-600 text-white'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="圆形框"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" strokeWidth={2} />
            </svg>
          </button>

          {/* 自由框工具 - 新增 */}
          <button
            onClick={() => setTool('freeform')}
            className={cn(
              'rounded p-2 transition-colors',
              tool === 'freeform'
                ? 'bg-blue-600 text-white'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="自由框"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 12l3-6 4 8 3-4 6 2" />
            </svg>
          </button>

          {/* 填充/边框切换按钮 - 仅在形状工具时显示 */}
          {['rectangle', 'circle', 'freeform'].includes(tool) && (
            <>
              <div className={cn('mx-2 h-6 w-px', isDark ? 'bg-gray-700' : 'bg-gray-300')} />
              <button
                onClick={() => setFillMode(fillMode === 'fill' ? 'stroke' : 'fill')}
                className={cn(
                  'rounded p-2 transition-colors',
                  fillMode === 'fill'
                    ? 'bg-blue-600 text-white'
                    : isDark
                    ? 'text-gray-300 hover:bg-gray-700'
                    : 'text-gray-600 hover:bg-gray-200',
                )}
                title={fillMode === 'fill' ? '填充模式' : '边框模式'}
              >
                {fillMode === 'fill' ? (
                  <svg className="h-5 w-5" fill="currentColor" stroke="currentColor" viewBox="0 0 24 24">
                    <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth={2} />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth={2} />
                  </svg>
                )}
              </button>
            </>
          )}

          <div className={cn('mx-2 h-6 w-px', isDark ? 'bg-gray-700' : 'bg-gray-300')} />

          {/* 撤回按钮 */}
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className={cn(
              'rounded p-2 transition-colors',
              historyIndex <= 0
                ? isDark
                  ? 'text-gray-600 cursor-not-allowed'
                  : 'text-gray-300 cursor-not-allowed'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="撤回"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </button>

          {/* 重做按钮 */}
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className={cn(
              'rounded p-2 transition-colors',
              historyIndex >= history.length - 1
                ? isDark
                  ? 'text-gray-600 cursor-not-allowed'
                  : 'text-gray-300 cursor-not-allowed'
                : isDark
                ? 'text-gray-300 hover:bg-gray-700'
                : 'text-gray-600 hover:bg-gray-200',
            )}
            title="重做"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
            </svg>
          </button>

          <div className={cn('mx-2 h-6 w-px', isDark ? 'bg-gray-700' : 'bg-gray-300')} />

          {/* 画笔大小滑块 */}
          <div className="flex items-center gap-2">
            <svg className={cn('h-4 w-4', isDark ? 'text-gray-400' : 'text-gray-500')} fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="3" />
            </svg>
            <input
              type="range"
              min="1"
              max="100"
              value={currentBrushSize}
              onChange={(e) => setCurrentBrushSize(Number(e.target.value))}
              className={cn(
                'h-1 w-32 cursor-pointer appearance-none rounded-lg',
                isDark ? 'bg-gray-700 accent-blue-600' : 'bg-gray-200 accent-blue-600',
              )}
              style={{
                background: isDark
                  ? `linear-gradient(to right, #2563eb 0%, #2563eb ${((currentBrushSize - 1) / 99) * 100}%, #374151 ${((currentBrushSize - 1) / 99) * 100}%, #374151 100%)`
                  : `linear-gradient(to right, #2563eb 0%, #2563eb ${((currentBrushSize - 1) / 99) * 100}%, #e5e7eb ${((currentBrushSize - 1) / 99) * 100}%, #e5e7eb 100%)`
              }}
            />
            <span className={cn('min-w-[35px] text-right text-xs', isDark ? 'text-gray-300' : 'text-gray-600')}>
              {currentBrushSize}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
