import { type FC, useRef, useState, useCallback } from 'react';

import { Button } from '@components/ui/Button';
import { cn } from '@utils/cn';

import { ImageBrowserDialog } from './ImageBrowserDialog';

export interface ImageUploaderProps {
  /** 上传后的回调 */
  onUpload: (file: File, url: string) => void;
  /** 最大文件大小（MB） */
  maxSize?: number;
  /** 允许的文件类型 */
  accept?: string[];
  /** 自定义类名 */
  className?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否显示浏览按钮 */
  showBrowser?: boolean;
}

/**
 * 图片上传组件
 *
 * 支持三种上传方式：
 * 1. 拖拽上传
 * 2. 点击选择文件
 * 3. Ctrl+V 粘贴上传
 *
 * @example
 * ```tsx
 * <ImageUploader
 *   onUpload={(file, url) => console.log('Uploaded:', url)}
 *   maxSize={50}
 *   accept={['image/png', 'image/jpeg', 'image/webp']}
 * />
 * ```
 */
export const ImageUploader: FC<ImageUploaderProps> = ({
  onUpload,
  maxSize = 50,
  accept = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
  className,
  disabled = false,
  showBrowser = false,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showImageBrowser, setShowImageBrowser] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * 验证文件
   */
  const validateFile = useCallback(
    (file: File): boolean => {
      // 检查文件类型
      if (!accept.includes(file.type)) {
        setError(`不支持的文件格式：${file.type}。支持的格式：${accept.join(', ')}`);
        return false;
      }

      // 检查文件大小
      const maxSizeBytes = maxSize * 1024 * 1024;
      if (file.size > maxSizeBytes) {
        setError(
          `文件过大。最大允许 ${maxSize}MB，当前文件 ${(file.size / 1024 / 1024).toFixed(2)}MB`,
        );
        return false;
      }

      setError(null);
      return true;
    },
    [accept, maxSize],
  );

  /**
   * 处理文件上传
   */
  const handleFileUpload = useCallback(
    async (file: File) => {
      if (!validateFile(file)) {
        return;
      }

      setIsUploading(true);
      setError(null);

      try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/v1/files/upload', {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || '上传失败');
        }

        const result = await response.json();
        console.log('[ImageUploader] 上传结果:', result);
        onUpload(file, result.data.url);
      } catch (err) {
        setError(err instanceof Error ? err.message : '上传失败，请重试');
      } finally {
        setIsUploading(false);
      }
    },
    [validateFile, onUpload],
  );

  /**
   * 处理拖拽进入
   */
  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) {
        setIsDragOver(true);
      }
    },
    [disabled],
  );

  /**
   * 处理拖拽离开
   */
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  /**
   * 处理拖拽移动
   */
  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) {
        setIsDragOver(true);
      }
    },
    [disabled],
  );

  /**
   * 处理文件拖放
   */
  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      if (disabled) {
        return;
      }

      const files = e.dataTransfer.files;
      if (files.length > 0) {
        const file = files[0];
        // 只处理图片
        if (file.type.startsWith('image/')) {
          handleFileUpload(file);
        } else {
          setError('请上传图片文件');
        }
      }
    },
    [disabled, handleFileUpload],
  );

  /**
   * 处理文件选择
   */
  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        console.log(files[0],'files')
        handleFileUpload(files[0]);
        // 重置 input 以允许重复选择同一文件
        e.target.value = '';
      }
    },
    [handleFileUpload],
  );

  /**
   * 处理粘贴
   */
  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      if (disabled) {
        return;
      }

      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleFileUpload(file);
            break;
          }
        }
      }
    },
    [disabled, handleFileUpload],
  );

  /**
   * 点击上传按钮
   */
  const handleClick = useCallback(() => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [disabled]);

  /**
   * 处理从浏览器选择图片
   */
  const handleSelectFromBrowser = useCallback((imageUrl: string) => {
    console.log('[ImageUploader] 从浏览器选择图片:', imageUrl);

    // 创建一个虚拟的 File 对象
    fetch(imageUrl)
      .then(res => res.blob())
      .then(blob => {
        const fileName = imageUrl.split('/').pop() || 'image.jpg';
        const file = new File([blob], fileName, { type: blob.type });
        onUpload(file, imageUrl);
      })
      .catch(err => {
        console.error('Failed to load image:', err);
        setError('加载图片失败');
      });
  }, [onUpload]);

  return (
    <div className={cn('relative w-full', className)} onPaste={handlePaste}>
      {/* 拖拽区域 */}
      <div
        className={cn(
          'cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-all duration-200',
          'hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/10',
          'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900',
          isDragOver && 'scale-[1.02] border-blue-500 bg-blue-50 dark:bg-blue-900/20',
          disabled && 'cursor-not-allowed opacity-50 hover:border-gray-300 hover:bg-transparent',
          error && 'border-red-500 bg-red-50 dark:bg-red-900/10',
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="上传图片"
        aria-disabled={disabled}
      >
        {/* 隐藏的文件输入 */}
        <input
          ref={fileInputRef}
          type="file"
          accept={accept.join(',')}
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled}
        />

        {/* 图标 */}
        <div className="mb-4">
          <svg
            className={cn(
              'mx-auto h-12 w-12 transition-colors',
              isDragOver ? 'text-blue-500' : 'text-gray-400',
              error && 'text-red-500',
            )}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>

        {/* 提示文字 */}
        <div className="space-y-2">
          <p
            className={cn(
              'text-sm font-medium',
              isDragOver ? 'text-blue-600' : 'text-gray-700 dark:text-gray-300',
              error && 'text-red-600',
            )}
          >
            {isDragOver
              ? '释放以上传图片'
              : isUploading
                ? '上传中...'
                : '拖拽图片到此处，或点击选择文件'}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            支持 PNG、JPG、WEBP、GIF、SVG 格式，最大 {maxSize}MB
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500">也可以使用 Ctrl+V 粘贴图片</p>
        </div>

        {/* 加载状态 */}
        {isUploading && (
          <div className="mt-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div className="h-2 w-2/3 animate-pulse rounded-full bg-blue-500" />
            </div>
          </div>
        )}
      </div>

      {/* 错误信息 */}
      {error && (
        <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* 操作按钮 */}
      <div className="mt-4 flex justify-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          disabled={disabled || isUploading}
        >
          选择文件
        </Button>
        {showBrowser && (
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setShowImageBrowser(true);
            }}
            disabled={disabled}
          >
            浏览图片
          </Button>
        )}
      </div>

      {/* 图片浏览对话框 */}
      <ImageBrowserDialog
        open={showImageBrowser}
        onClose={() => setShowImageBrowser(false)}
        onSelect={handleSelectFromBrowser}
      />
    </div>
  );
};
