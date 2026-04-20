import React from 'react';

import { Switch } from '../../../shared/components/ui/Switch';

export interface LivePreviewControlProps {
  className?: string;
  disabled?: boolean;
  // 受控属性
  enablePreview: boolean;
  previewInterval: number;
  previewMethod: string;
  taesdPreviewOnly: boolean;
  previewNoisy: boolean;
  // 回调
  onEnablePreviewChange: (enabled: boolean) => void;
  onPreviewIntervalChange: (interval: number) => void;
  onPreviewMethodChange: (method: string) => void;
  onTaesdPreviewOnlyChange: (value: boolean) => void;
  onPreviewNoisyChange: (value: boolean) => void;
}

/**
 * 实时预览控制组件 - 可复用的预览选项控制
 * 包含：启用开关、预览间隔、预览方法、TAESD Preview Only、Preview Noisy
 */
export const LivePreviewControl: React.FC<LivePreviewControlProps> = ({
  className = '',
  disabled = false,
  enablePreview,
  previewInterval,
  previewMethod,
  taesdPreviewOnly,
  previewNoisy,
  onEnablePreviewChange,
  onPreviewIntervalChange,
  onPreviewMethodChange,
  onTaesdPreviewOnlyChange,
  onPreviewNoisyChange,
}) => {
  const [collapsed, setCollapsed] = React.useState(true);

  return (
    <div className={`overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800 ${className}`}>
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">实时预览</span>
        <span
          className={`transform transition-transform ${collapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {!collapsed && (
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              启用实时预览
            </span>
            <Switch
              checked={enablePreview}
              onChange={onEnablePreviewChange}
              disabled={disabled}
              size="md"
            />
          </div>

          {enablePreview && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-gray-600 dark:text-gray-400">
                  预览间隔（步数）
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={previewInterval}
                  onChange={(e) => onPreviewIntervalChange(Number(e.target.value))}
                  disabled={disabled}
                  className="w-full rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  每多少步去噪更新一次预览（默认1表示每步都更新）
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs text-gray-600 dark:text-gray-400">
                  预览方法
                </label>
                <select
                  value={previewMethod}
                  onChange={(e) => onPreviewMethodChange(e.target.value)}
                  disabled={disabled}
                  className="w-full rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="proj">投影预览 (proj) - 速度快</option>
                  <option value="tae">TAESD 解码 (tae) - 质量较好</option>
                  <option value="vae">VAE 解码 (vae) - 质量最佳</option>
                  <option value="none">禁用预览 (none)</option>
                </select>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  选择预览图像的生成方式。proj 速度最快但质量较低，vae 质量最佳但速度较慢
                </p>
              </div>

              {/* 分隔线 */}
              <div className="my-3 border-t border-gray-200 dark:border-gray-700" />

              {/* 预览增强选项 */}
              <div className="space-y-3">
                {/* TAESD Preview Only */}
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm text-gray-700 dark:text-gray-300">
                      TAESD Preview Only
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      仅用TAESD解码预览，不用于最终图像
                    </p>
                  </div>
                  <Switch
                    checked={taesdPreviewOnly}
                    onChange={onTaesdPreviewOnlyChange}
                    disabled={disabled}
                    size="sm"
                  />
                </div>

                {/* Preview Noisy */}
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm text-gray-700 dark:text-gray-300">
                      Preview Noisy
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      预览去噪输入而非输出
                    </p>
                  </div>
                  <Switch
                    checked={previewNoisy}
                    onChange={onPreviewNoisyChange}
                    disabled={disabled}
                    size="sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LivePreviewControl;
