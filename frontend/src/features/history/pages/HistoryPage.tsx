import { type FC, useState, useEffect } from 'react';

import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { HistoryDetailDialog } from '../components/HistoryDetailDialog';
import { HistoryGallery } from '../components/HistoryGallery';
import { useHistory } from '../hooks/useHistory';

import type { HistoryRecord, HistoryQuery } from '../api/historyApi';

// eslint-disable-next-line no-alert
const userConfirm = window.confirm;

/**
 * 历史记录画廊页面
 */
export const HistoryPage: FC = () => {
  const {
    records,
    loading,
    error,
    pagination,
    fetchHistory,
    toggleFavorite,
    deleteRecord,
    batchDelete,
  } = useHistory();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMode, setSelectedMode] = useState<string>('');
  const [showFavoriteOnly, setShowFavoriteOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<HistoryRecord | null>(null);

  // 处理搜索
  const handleSearch = () => {
    const query: HistoryQuery = {
      search: searchTerm || undefined,
      mode: (selectedMode as any) || undefined,
      favorite: showFavoriteOnly || undefined,
    };
    fetchHistory(query);
  };

  // 处理筛选变化
  useEffect(() => {
    handleSearch();
  }, [selectedMode, showFavoriteOnly]);

  // 切换选择模式
  const toggleSelectMode = () => {
    setIsSelectMode(!isSelectMode);
    setSelectedIds([]);
  };

  // 切换单个选择
  const toggleSelection = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  // 全选/取消全选
  const toggleSelectAll = () => {
    if (selectedIds.length === records.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(records.map((r) => r.id));
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (userConfirm(`确定要删除选中的 ${selectedIds.length} 条记录吗？`)) {
      try {
        await batchDelete(selectedIds);
        setSelectedIds([]);
        setIsSelectMode(false);
        // 重新加载数据
        await fetchHistory();
      } catch (err) {
        console.error('批量删除失败:', err);
      }
    }
  };

  // 查看单个详情
  const handleViewDetail = (record: HistoryRecord) => {
    setViewingRecord(record);
  };

  // 关闭详情
  const handleCloseDetail = () => {
    setViewingRecord(null);
  };

  // 删除单条
  const handleDelete = async (id: number) => {
    if (userConfirm('确定要删除这条记录吗？')) {
      try {
        await deleteRecord(id);
        // 重新加载数据
        await fetchHistory();
      } catch (err) {
        console.error('删除失败:', err);
      }
    }
  };

  // 切换收藏
  const handleToggleFavorite = async (id: number) => {
    try {
      await toggleFavorite(id);
    } catch (err) {
      console.error('操作失败:', err);
    }
  };

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-7xl">
        {/* 标题 */}
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900 dark:text-gray-100">历史记录</h1>
          <p className="text-gray-600 dark:text-gray-400">浏览、搜索和管理所有生成记录</p>
        </div>

        {/* 筛选栏 */}
        <div className="mb-6 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
          <div className="flex flex-wrap items-end gap-4">
            {/* 搜索框 */}
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                搜索提示词
              </label>
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜索提示词..."
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>

            {/* 模式筛选 */}
            <div className="w-40">
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                生成模式
              </label>
              <select
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              >
                <option value="">全部</option>
                <option value="txt2img">文生图</option>
                <option value="img2img">图生图</option>
                <option value="inpaint">图像修复</option>
                <option value="upscale">超分辨率</option>
              </select>
            </div>

            {/* 仅收藏 */}
            <div className="mb-1 flex items-center gap-2">
              <input
                type="checkbox"
                id="favorite-only"
                checked={showFavoriteOnly}
                onChange={(e) => setShowFavoriteOnly(e.target.checked)}
                className="h-4 w-4"
              />
              <label htmlFor="favorite-only" className="text-sm text-gray-700 dark:text-gray-300">
                仅显示收藏
              </label>
            </div>

            {/* 批量操作按钮 */}
            <div className="ml-auto flex gap-2">
              <Button variant={isSelectMode ? 'primary' : 'secondary'} onClick={toggleSelectMode}>
                {isSelectMode ? '取消选择' : '批量选择'}
              </Button>
              {isSelectMode && selectedIds.length > 0 && (
                <Button variant="danger" onClick={handleBatchDelete}>
                  删除 ({selectedIds.length})
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">错误</h3>
                <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
              </div>
              <button
                onClick={() => fetchHistory()}
                className="text-red-500 hover:text-red-700 dark:text-red-400"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* 统计信息 */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex gap-4">
            <Badge variant="info">共 {pagination.total} 条记录</Badge>
            <Badge variant="warning">{records.filter((r) => r.isFavorite).length} 个收藏</Badge>
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            第 {pagination.page} / {pagination.totalPages} 页
          </div>
        </div>

        {/* 图片画廊 - 使用虚拟滚动优化性能 */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : records.length === 0 ? (
          <div className="rounded-lg bg-white p-12 text-center shadow dark:bg-gray-800">
            <div className="mb-4 text-6xl">📷</div>
            <h3 className="mb-2 text-xl font-semibold text-gray-900 dark:text-gray-100">
              暂无历史记录
            </h3>
            <p className="text-gray-600 dark:text-gray-400">生成的图片将显示在这里</p>
          </div>
        ) : (
          <div className="h-[calc(100vh-280px)] overflow-auto rounded-lg bg-white p-4 shadow dark:bg-gray-800">
            <HistoryGallery
              records={records}
              selectedIds={selectedIds}
              isSelectMode={isSelectMode}
              onToggleFavorite={handleToggleFavorite}
              onDelete={handleDelete}
              onToggleSelection={toggleSelection}
              onViewDetail={handleViewDetail}
            />
          </div>
        )}

        {/* 分页 */}
        {pagination.totalPages > 1 && (
          <div className="mt-6 flex justify-center gap-2">
            <Button
              variant="secondary"
              onClick={() => fetchHistory({ page: pagination.page - 1 })}
              disabled={pagination.page <= 1}
            >
              上一页
            </Button>
            <span className="flex items-center px-4 text-gray-600 dark:text-gray-400">
              第 {pagination.page} 页 / 共 {pagination.totalPages} 页
            </span>
            <Button
              variant="secondary"
              onClick={() => fetchHistory({ page: pagination.page + 1 })}
              disabled={pagination.page >= pagination.totalPages}
            >
              下一页
            </Button>
          </div>
        )}

        {/* 详情对话框 */}
        {viewingRecord && (
          <HistoryDetailDialog
            record={viewingRecord}
            onClose={handleCloseDetail}
            onDelete={async () => {
              await handleDelete(viewingRecord.id);
            }}
            onToggleFavorite={async () => {
              await handleToggleFavorite(viewingRecord.id);
              // 更新对话框中的记录
              setViewingRecord({
                ...viewingRecord,
                isFavorite: !viewingRecord.isFavorite,
              });
            }}
          />
        )}
      </div>
    </div>
  );
};
