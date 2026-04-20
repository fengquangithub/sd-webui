import { useState, useCallback } from 'react';

export interface BatchExportOptions {
  format?: 'png' | 'jpeg' | 'webp';
  quality?: number;
  includeMetadata?: boolean;
}

export interface BatchExportResult {
  success: boolean;
  data?: {
    files: Array<{ id: string; filename: string; path: string }>;
    format: string;
    totalFiles: number;
  };
  error?: string;
}

/**
 * 批量操作 Hook
 */
export function useBatchOperations() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSelecting, setIsSelecting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // 切换选择模式
  const toggleSelectMode = useCallback(() => {
    setIsSelecting((prev) => !prev);
    if (isSelecting) {
      setSelectedIds(new Set());
    }
  }, [isSelecting]);

  // 选择/取消选择单个
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // 全选
  const selectAll = useCallback(
    (ids: string[]) => {
      if (selectedIds.size === ids.length) {
        setSelectedIds(new Set());
      } else {
        setSelectedIds(new Set(ids));
      }
    },
    [selectedIds],
  );

  // 范围选择 (Shift+Click)
  const selectRange = useCallback((fromId: string, toId: string, allIds: string[]) => {
    const fromIndex = allIds.indexOf(fromId);
    const toIndex = allIds.indexOf(toId);

    if (fromIndex === -1 || toIndex === -1) {return;}

    const start = Math.min(fromIndex, toIndex);
    const end = Math.max(fromIndex, toIndex);

    const rangeIds = allIds.slice(start, end + 1);
    setSelectedIds(new Set(rangeIds));
  }, []);

  // 批量导出
  const batchExport = useCallback(
    async (options: BatchExportOptions = {}): Promise<BatchExportResult> => {
      if (selectedIds.size === 0) {
        return { success: false, error: '请选择要导出的图片' };
      }

      setExporting(true);
      try {
        const response = await fetch('/api/v1/export/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            historyIds: Array.from(selectedIds),
            format: options.format || 'png',
            quality: options.quality || 1,
            includeMetadata: options.includeMetadata !== false,
          }),
        });

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.error || '导出失败');
        }

        // TODO: 实际下载 ZIP 文件
        // const blob = await response.blob();
        // const url = URL.createObjectURL(blob);
        // download...

        return result;
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : '导出失败',
        };
      } finally {
        setExporting(false);
      }
    },
    [selectedIds],
  );

  // 批量删除
  const batchDelete = useCallback(
    async (deleteFiles = true): Promise<{ success: boolean; error?: string }> => {
      if (selectedIds.size === 0) {
        return { success: false, error: '请选择要删除的记录' };
      }

      setDeleting(true);
      try {
        const response = await fetch('/api/v1/history/batch', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids: Array.from(selectedIds).map(id => parseInt(id)),
          }),
        });

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.error || '删除失败');
        }

        // 清空选择
        setSelectedIds(new Set());

        return { success: true };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : '删除失败',
        };
      } finally {
        setDeleting(false);
      }
    },
    [selectedIds],
  );

  // 格式化转换
  const convertFormat = useCallback(
    async (
      historyId: string,
      format: 'png' | 'jpeg' | 'webp',
      quality: number = 0.9,
    ): Promise<{ success: boolean; downloadUrl?: string; error?: string }> => {
      try {
        const response = await fetch('/api/v1/export/convert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ historyId, format, quality }),
        });

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.error || '转换失败');
        }

        return { success: true, downloadUrl: result.data?.downloadUrl };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : '转换失败',
        };
      }
    },
    [],
  );

  return {
    selectedIds: Array.from(selectedIds),
    selectedCount: selectedIds.size,
    isSelecting,
    exporting,
    deleting,
    toggleSelectMode,
    toggleSelect,
    selectAll,
    selectRange,
    batchExport,
    batchDelete,
    convertFormat,
  };
}
