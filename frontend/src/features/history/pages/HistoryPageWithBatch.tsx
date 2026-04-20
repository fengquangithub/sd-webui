import React from 'react';

import { Badge } from '@components/ui/Badge';
import { Button } from '@components/ui/Button';
import { Input } from '@components/ui/Input';
import { Spinner } from '@components/ui/Spinner';

import { BatchToolbar } from '../components/BatchToolbar';
import { ExportDialog } from '../components/ExportDialog';
import { useBatchOperations } from '../hooks/useBatchOperations';
import { useHistory } from '../hooks/useHistory';

import type { HistoryQuery } from '../api/historyApi';

// eslint-disable-next-line no-alert
const userAlert = alert;
const userConfirm = confirm;

/**
 * 历史记录画廊页面 - 集成批量操作
 */
export const HistoryPageWithBatch: React.FC = () => {
  const { records, loading, error, pagination, fetchHistory, toggleFavorite, deleteRecord } =
    useHistory();

  const {
    selectedIds,
    selectedCount,
    isSelecting,
    exporting,
    deleting,
    toggleSelectMode,
    toggleSelect,
    selectAll,
    batchExport,
    batchDelete,
  } = useBatchOperations();

  const [searchTerm, setSearchTerm] = React.useState('');
  const [selectedMode, setSelectedMode] = React.useState<string>('');
  const [showFavoriteOnly, setShowFavoriteOnly] = React.useState(false);
  const [showExportDialog, setShowExportDialog] = React.useState(false);

  // 处理搜索
  const handleSearch = React.useCallback(() => {
    const query: HistoryQuery = {
      search: searchTerm || undefined,
      mode: (selectedMode as any) || undefined,
      favorite: showFavoriteOnly || undefined,
    };
    fetchHistory(query);
  }, [searchTerm, selectedMode, showFavoriteOnly, fetchHistory]);

  // 处理筛选变化
  React.useEffect(() => {
    handleSearch();
  }, [selectedMode, showFavoriteOnly]);

  // 切换收藏
  const handleToggleFavorite = async (id: number) => {
    try {
      await toggleFavorite(id);
    } catch (err) {
      console.error('操作失败:', err);
    }
  };

  // 删除单条
  const handleDelete = async (id: number) => {
    if (!userConfirm('确定要删除这条记录吗？')) {return;}
    try {
      await deleteRecord(id);
      // 重新加载数据
      await fetchHistory();
    } catch (err) {
      console.error('删除失败:', err);
    }
  };

  // 处理导出
  const handleExport = async (
    format: 'png' | 'jpeg' | 'webp',
    quality: number,
    includeMetadata: boolean,
  ) => {
    const result = await batchExport({ format, quality, includeMetadata });
    if (result.success) {
      userAlert(`成功导出 ${result.data?.totalFiles} 张图片`);
      setShowExportDialog(false);
    } else {
      userAlert(result.error || '导出失败');
    }
  };

  // 处理删除
  const handleDeleteSelected = async () => {
    if (!userConfirm(`确定要删除选中的 ${selectedCount} 条记录吗？`)) {return;}
    const result = await batchDelete(true);
    if (!result.success) {
      userAlert(result.error || '删除失败');
    } else {
      // 删除成功后重新加载数据
      await fetchHistory();
    }
  };

  return (
    <div className="h-full overflow-auto p-6 pb-32">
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
              <Button variant={isSelecting ? 'primary' : 'secondary'} onClick={toggleSelectMode}>
                {isSelecting ? '取消选择' : '批量选择'}
              </Button>
            </div>
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        )}

        {/* 统计信息 */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex gap-4">
            <Badge variant="info">共 {pagination.total} 条</Badge>
            <Badge variant="warning">{records.filter((r) => r.isFavorite).length} 个收藏</Badge>
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            第 {pagination.page} / {pagination.totalPages} 页
          </div>
        </div>

        {/* 图片网格 */}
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
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {records.map((record) => (
              <div
                key={record.id}
                className={`group relative overflow-hidden rounded-lg bg-white shadow-md transition-shadow hover:shadow-lg dark:bg-gray-800 ${
                  isSelecting && selectedIds.includes(String(record.id))
                    ? 'ring-2 ring-blue-500'
                    : ''
                }`}
              >
                {/* 选择框 */}
                {isSelecting && (
                  <div className="absolute left-2 top-2 z-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(String(record.id))}
                      onChange={() => toggleSelect(String(record.id))}
                      className="h-5 w-5 rounded"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                )}

                {/* 收藏按钮 */}
                <button
                  onClick={() => handleToggleFavorite(record.id)}
                  className="absolute right-2 top-2 z-10 rounded-full bg-black/50 p-1.5 transition-colors hover:bg-black/70"
                >
                  {record.isFavorite ? '⭐' : '☆'}
                </button>

                {/* 缩略图 */}
                <div className="aspect-square bg-gray-100 dark:bg-gray-700">
                  <img
                    src={record.imageUrl}
                    alt={record.prompt.slice(0, 50)}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>

                {/* 信息 */}
                <div className="p-3">
                  <div className="mb-1 text-xs text-gray-500 dark:text-gray-400">
                    {record.mode} • {new Date(record.createdAt).toLocaleDateString()}
                  </div>
                  <div className="mb-2 truncate text-sm text-gray-700 dark:text-gray-300">
                    {record.prompt.slice(0, 40)}...
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span>{record.steps}步</span>
                    <span>CFG:{record.cfgScale}</span>
                  </div>
                </div>

                {/* 悬停操作 */}
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/70 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button size="sm" variant="secondary">
                    查看
                  </Button>
                  {!isSelecting && (
                    <Button size="sm" variant="danger" onClick={() => handleDelete(record.id)}>
                      删除
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 批量操作工具栏 */}
      <BatchToolbar
        selectedCount={selectedCount}
        isSelecting={isSelecting}
        exporting={exporting}
        deleting={deleting}
        onToggleSelectMode={toggleSelectMode}
        onSelectAll={() => selectAll(records.map((r) => String(r.id)))}
        onExport={() => setShowExportDialog(true)}
        onDelete={handleDeleteSelected}
      />

      {/* 导出对话框 */}
      <ExportDialog
        isOpen={showExportDialog}
        count={selectedCount}
        onExport={handleExport}
        onClose={() => setShowExportDialog(false)}
      />
    </div>
  );
};

export default HistoryPageWithBatch;
