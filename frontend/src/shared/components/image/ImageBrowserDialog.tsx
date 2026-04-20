import { type FC, useEffect, useState, useCallback, useMemo } from 'react';

import { Button } from '@components/ui/Button';
import { cn } from '@utils/cn';

export interface UploadedImage {
  name: string;
  url: string;
  size: number;
  createdAt: string;
  modifiedAt: string;
}

export interface ImageBrowserDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (imageUrl: string) => void;
}

/**
 * 图片浏览对话框组件
 *
 * 功能：
 * - 显示服务器 uploads 目录中的图片列表
 * - 支持点击选择图片
 * - 支持预览大图
 */
export const ImageBrowserDialog: FC<ImageBrowserDialogProps> = ({
  open,
  onClose,
  onSelect,
}) => {
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<UploadedImage | null>(null);
  const [searchText, setSearchText] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc'); // desc=倒序，asc=正序

  /**
   * 获取上传的图片列表
   */
  const fetchImages = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/v1/files/list');
      const result = await response.json();

      if (result.success) {
        // 将 API 返回的数据格式转换为组件需要的格式
        const images = result.data.files.map((file: any) => ({
          name: file.filename,
          url: file.url,
          size: file.size,
          createdAt: file.uploadedAt,
          modifiedAt: file.uploadedAt,
        }));
        setImages(images);
      } else {
        console.error('Failed to fetch images:', result.error);
      }
    } catch (error) {
      console.error('Error fetching images:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * 过滤和排序图片列表
   */
  const filteredAndSortedImages = useMemo(() => {
    let result = [...images];

    // 按名称搜索
    if (searchText.trim()) {
      result = result.filter(img =>
        img.name.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    // 按创建时间排序
    result.sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
    });

    return result;
  }, [images, searchText, sortOrder]);

  // 打开对话框时获取图片列表
  useEffect(() => {
    if (open) {
      fetchImages();
    }
  }, [open, fetchImages]);

  /**
   * 处理图片选择
   */
  const handleSelectImage = (image: UploadedImage) => {
    setSelectedImage(image);
  };

  /**
   * 处理双击图片 - 直接确认选择
   */
  const handleDoubleClickImage = (image: UploadedImage) => {
    setSelectedImage(image);
    onSelect(image.url);
    onClose();
  };

  /**
   * 确认选择
   */
  const handleConfirm = () => {
    if (selectedImage) {
      onSelect(selectedImage.url);
      onClose();
    }
  };

  /**
   * 格式化文件大小
   */
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) {
      return bytes + ' B';
    } else if (bytes < 1024 * 1024) {
      return (bytes / 1024).toFixed(1) + ' KB';
    } else {
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-4xl rounded-xl bg-white shadow-xl dark:bg-gray-800">
        {/* 头部 */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            浏览已上传的图片
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
            aria-label="关闭"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 内容区域 */}
        <div className="p-6">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="text-center text-gray-500 dark:text-gray-400">
                <div className="mb-2 text-2xl">⏳</div>
                <p>加载中...</p>
              </div>
            </div>
          ) : images.length === 0 ? (
            <div className="flex h-64 items-center justify-center">
              <div className="text-center text-gray-500 dark:text-gray-400">
                <div className="mb-2 text-4xl">📷</div>
                <p>暂无图片</p>
                <p className="mt-1 text-sm">请先上传图片</p>
              </div>
            </div>
          ) : (
            <>
              {/* 搜索框和排序按钮 */}
              <div className="mb-4 flex items-center gap-3">
                <input
                  type="text"
                  placeholder="搜索图片名称..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
                />
                <button
                  onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                  className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                  title={sortOrder === 'desc' ? '当前按时间倒序，点击切换为正序' : '当前按时间正序，点击切换为倒序'}
                >
                  <span>{sortOrder === 'desc' ? '↓ 倒序' : '↑ 正序'}</span>
                </button>
              </div>

              {/* 图片网格 - 添加滚动条 */}
              <div className="mb-4 max-h-[60vh] min-h-[500px] overflow-y-auto pr-2">
                <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5">
                  {filteredAndSortedImages.map((image) => (
                  <div
                    key={image.name}
                    className={cn(
                      'group relative cursor-pointer overflow-hidden rounded-lg border-2 transition-all',
                      selectedImage?.name === image.name
                        ? 'border-blue-500 ring-2 ring-blue-500/30'
                        : 'border-transparent hover:border-gray-300 dark:hover:border-gray-600',
                    )}
                    onClick={() => handleSelectImage(image)}
                    onDoubleClick={() => handleDoubleClickImage(image)}
                    role="button"
                    tabIndex={0}
                    aria-label={`选择图片 ${image.name}`}
                  >
                    {/* 图片缩略图 */}
                    <div className="aspect-square bg-gray-100 dark:bg-gray-700">
                      <img
                        src={image.url}
                        alt={image.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>

                    {/* 覆盖层 */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                      <div className="absolute bottom-0 left-0 right-0 p-2">
                        <p className="truncate text-xs text-white" title={image.name}>
                          {image.name}
                        </p>
                        <p className="text-xs text-gray-300">
                          {formatFileSize(image.size)}
                        </p>
                      </div>
                    </div>

                    {/* 选中标记 */}
                    {selectedImage?.name === image.name && (
                      <div className="absolute right-2 top-2 rounded-full bg-blue-500 p-1">
                        <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

              {/* 底部操作按钮 */}
              <div className="mt-6 flex justify-end gap-3 border-t pt-4">
                <Button variant="secondary" onClick={onClose}>
                  取消
                </Button>
                <Button
                  onClick={handleConfirm}
                  disabled={!selectedImage}
                >
                  确定选择
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImageBrowserDialog;
