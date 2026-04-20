import React from 'react';

import { Button } from '@components/ui/Button';
import { Select } from '@components/ui/Select';
import { cn } from '@utils/cn';

export interface BatchToolbarProps {
  selectedCount: number;
  isSelecting: boolean;
  exporting: boolean;
  deleting: boolean;
  onToggleSelectMode: () => void;
  onSelectAll: () => void;
  onExport: (format: 'png' | 'jpeg' | 'webp') => void;
  onDelete: () => void;
}

/**
 * 批量操作工具栏组件
 */
export const BatchToolbar: React.FC<BatchToolbarProps> = ({
  selectedCount,
  isSelecting,
  exporting,
  deleting,
  onToggleSelectMode,
  onSelectAll,
  onExport,
  onDelete,
}) => {
  const [exportFormat, setExportFormat] = React.useState<'png' | 'jpeg' | 'webp'>('png');

  return (
    <div
      className={cn(
        'fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white px-4 py-3 shadow-lg dark:border-gray-700 dark:bg-gray-800',
        'transition-transform duration-300',
        selectedCount === 0 && !isSelecting ? 'translate-y-full' : 'translate-y-0',
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        {/* 左侧：选择模式和信息 */}
        <div className="flex items-center gap-3">
          <Button
            variant={isSelecting ? 'primary' : 'secondary'}
            size="sm"
            onClick={onToggleSelectMode}
          >
            {isSelecting ? '完成选择' : '批量选择'}
          </Button>

          {isSelecting && (
            <>
              <Button variant="ghost" size="sm" onClick={onSelectAll} className="text-sm">
                全选
              </Button>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                已选择 {selectedCount} 项
              </span>
            </>
          )}
        </div>

        {/* 右侧：操作按钮 */}
        {selectedCount > 0 && (
          <div className="flex items-center gap-2">
            {/* 导出格式选择 */}
            <Select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpeg' | 'webp')}
              className="text-sm"
              options={[
                { label: 'PNG', value: 'png' },
                { label: 'JPG', value: 'jpeg' },
                { label: 'WebP', value: 'webp' },
              ]}
            />

            {/* 导出按钮 */}
            <Button
              variant="primary"
              size="sm"
              onClick={() => onExport(exportFormat)}
              disabled={exporting}
            >
              {exporting ? '导出中...' : `导出 ${selectedCount} 张`}
            </Button>

            {/* 删除按钮 */}
            <Button variant="danger" size="sm" onClick={onDelete} disabled={deleting}>
              {deleting ? '删除中...' : `删除 ${selectedCount} 张`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default BatchToolbar;
