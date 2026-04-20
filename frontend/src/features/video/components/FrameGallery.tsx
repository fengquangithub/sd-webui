import { type FC, useState } from 'react';

interface FrameGalleryProps {
  frames: Array<{
    id: string;
    url: string;
    index: number;
  }>;
  onFrameClick?: (index: number) => void;
  maxColumns?: number; // 默认4
}

export const FrameGallery: FC<FrameGalleryProps> = ({
  frames,
  onFrameClick,
  maxColumns = 4,
}) => {
  const [selectedFrame, setSelectedFrame] = useState<number | null>(null);

  const handleFrameClick = (index: number) => {
    if (onFrameClick) {
      onFrameClick(index);
    } else {
      setSelectedFrame(index === selectedFrame ? null : index);
    }
  };

  const gridColsClass = {
    1: 'grid-cols-1',
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
    5: 'grid-cols-5',
    6: 'grid-cols-6',
  }[maxColumns] || 'grid-cols-4';

  return (
    <div className="w-full">
      {/* 帧序列网格 */}
      <div className={`grid ${gridColsClass} gap-3`}>
        {frames.map((frame) => (
          <div
            key={frame.id}
            className={`relative cursor-pointer overflow-hidden rounded-lg border-2 transition-all hover:scale-105 ${
              selectedFrame === frame.index
                ? 'border-blue-500 shadow-lg'
                : 'border-gray-200 dark:border-gray-700'
            }`}
            onClick={() => handleFrameClick(frame.index)}
          >
            {/* 帧序号标签 */}
            <div className="absolute left-2 top-2 z-10 rounded bg-black/60 px-2 py-1 text-xs font-medium text-white">
              #{frame.index + 1}
            </div>

            {/* 帧图像 */}
            <img
              src={frame.url}
              alt={`Frame ${frame.index + 1}`}
              className="aspect-square w-full object-cover"
              loading="lazy"
            />
          </div>
        ))}
      </div>

      {/* 总帧数提示 */}
      <div className="mt-4 text-center text-sm text-gray-600 dark:text-gray-400">
        共 {frames.length} 帧
      </div>

      {/* 选中帧的放大查看 */}
      {selectedFrame !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setSelectedFrame(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-[90vw]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute -right-2 -top-2 rounded-full bg-gray-800 px-3 py-1 text-white hover:bg-gray-700"
              onClick={() => setSelectedFrame(null)}
            >
              ✕
            </button>
            <img
              src={frames[selectedFrame]?.url}
              alt={`Frame ${selectedFrame + 1}`}
              className="max-h-[90vh] max-w-[90vw] rounded-lg"
            />
            <div className="mt-2 text-center text-white">
              帧 {selectedFrame + 1} / {frames.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
