import { type FC } from 'react';

import { HistoryCard } from './HistoryCard';

import type { HistoryRecord } from '../api/historyApi';

interface HistoryGalleryProps {
  records: HistoryRecord[];
  selectedIds: number[];
  isSelectMode: boolean;
  onToggleFavorite: (id: number) => void;
  onDelete: (id: number) => void;
  onToggleSelection: (id: number) => void;
  onViewDetail?: (record: HistoryRecord) => void;
}

/**
 * 历史记录画廊 - 简单网格布局
 */
export const HistoryGallery: FC<HistoryGalleryProps> = ({
  records,
  selectedIds,
  isSelectMode,
  onToggleFavorite,
  onDelete,
  onToggleSelection,
  onViewDetail,
}) => {
  if (records.length === 0) {
    return (
      <div className="rounded-lg bg-white p-12 text-center shadow dark:bg-gray-800">
        <div className="mb-4 text-6xl">📷</div>
        <h3 className="mb-2 text-xl font-semibold text-gray-900 dark:text-gray-100">
          暂无历史记录
        </h3>
        <p className="text-gray-600 dark:text-gray-400">生成的图片将显示在这里</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {records.map((record) => (
        <HistoryCard
          key={record.id}
          record={record}
          isSelected={selectedIds.includes(record.id)}
          isSelectMode={isSelectMode}
          onToggleFavorite={() => onToggleFavorite(record.id)}
          onDelete={() => onDelete(record.id)}
          onToggleSelection={() => onToggleSelection(record.id)}
          onViewDetail={() => onViewDetail?.(record)}
        />
      ))}
    </div>
  );
};
