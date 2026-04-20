import React, { useState } from 'react';

import { Button } from '@components/ui/Button';
import { Slider } from '@components/ui/Slider';
import { cn } from '@utils/cn';

export interface ExportDialogProps {
  isOpen: boolean;
  count: number;
  onExport: (format: 'png' | 'jpeg' | 'webp', quality: number, includeMetadata: boolean) => void;
  onClose: () => void;
}

/**
 * 批量导出对话框
 */
export const ExportDialog: React.FC<ExportDialogProps> = ({ isOpen, count, onExport, onClose }) => {
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [quality, setQuality] = useState(1);
  const [includeMetadata, setIncludeMetadata] = useState(true);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExport(format, quality, includeMetadata);
    } finally {
      setExporting(false);
    }
  };

  if (!isOpen) {return null;}

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800">
        <h3 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
          批量导出 {count} 张图片
        </h3>

        {/* 格式选择 */}
        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
            导出格式
          </label>
          <div className="flex gap-2">
            {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => setFormat(fmt)}
                className={cn(
                  'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                  format === fmt
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600',
                )}
              >
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* 质量滑块 (仅 JPG/WebP) */}
        {format !== 'png' && (
          <div className="mb-4">
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              质量：{Math.round(quality * 100)}%
            </label>
            <Slider
              value={quality}
              min={0.1}
              max={1}
              step={0.1}
              onChange={(value) => setQuality(value as number)}
            />
            <div className="mt-1 flex justify-between text-xs text-gray-500">
              <span>低</span>
              <span>中</span>
              <span>高</span>
            </div>
          </div>
        )}

        {/* 元数据选项 */}
        <div className="mb-6">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeMetadata}
              onChange={(e) => setIncludeMetadata(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              包含生成参数元数据 (PNG Info)
            </span>
          </label>
        </div>

        {/* 操作按钮 */}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={exporting}>
            取消
          </Button>
          <Button variant="primary" onClick={handleExport} disabled={exporting}>
            {exporting ? '导出中...' : '开始导出'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ExportDialog;
