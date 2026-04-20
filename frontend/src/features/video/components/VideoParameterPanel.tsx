import React, { useState } from 'react';

import { Slider } from '../../../shared/components/ui/Slider';
import { Tooltip } from '../../../shared/components/ui/Tooltip';

export interface VideoParameterPanelProps {
  videoFrames: number;
  fps: number;
  endImagePath: string;
  controlVideoPath: string;
  onVideoFramesChange: (value: number) => void;
  onFpsChange: (value: number) => void;
  onEndImagePathChange: (path: string) => void;
  onControlVideoPathChange: (path: string) => void;
}

/**
 * 视频参数配置面板组件
 */
export const VideoParameterPanel: React.FC<VideoParameterPanelProps> = ({
  videoFrames,
  fps,
  endImagePath,
  controlVideoPath,
  onVideoFramesChange,
  onFpsChange,
  onEndImagePathChange,
  onControlVideoPathChange,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
      {/* 标题栏 - 可点击折叠 */}
      <button
        type="button"
        onClick={toggleCollapse}
        className="flex w-full items-center justify-between px-4 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-750"
      >
        <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">视频参数</h3>
        <span
          className={`transform transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {/* 参数内容 */}
      {!isCollapsed && (
        <div className="space-y-4 px-4 pb-4 pt-3">

      {/* 帧数滑块 */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs text-gray-600 dark:text-gray-400">帧数</label>
          <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
            {videoFrames} 帧
          </span>
        </div>
        <Slider
          value={videoFrames}
          onChange={onVideoFramesChange}
          min={1}
          max={100}
          step={1}
          showValue={false}
        />
        <div className="mt-1 flex justify-between text-xs text-gray-500 dark:text-gray-500">
          <span>1</span>
          <span>100</span>
        </div>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-500">
          生成的视频总帧数，帧数越多视频越长
        </p>
      </div>

      {/* FPS滑块 */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs text-gray-600 dark:text-gray-400">FPS（帧率）</label>
          <span className="text-xs font-medium text-gray-900 dark:text-gray-100">{fps} fps</span>
        </div>
        <Slider
          value={fps}
          onChange={onFpsChange}
          min={1}
          max={60}
          step={1}
          showValue={false}
        />
        <div className="mt-1 flex justify-between text-xs text-gray-500 dark:text-gray-500">
          <span>1</span>
          <span>60</span>
        </div>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-500">
          每秒播放的帧数，24fps为电影标准，30fps为电视标准
        </p>
      </div>

      {/* 视频时长提示 */}
      <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-400">
        预计视频时长: {(videoFrames / fps).toFixed(1)} 秒
      </div>

      {/* 结束图像路径 */}
      <div>
        <div className="mb-1 flex items-center gap-1">
          <label className="text-xs text-gray-600 dark:text-gray-400">结束图像路径</label>
          <Tooltip content="flf2v模式：指定视频的最后一帧图像">
            <span className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full bg-gray-300 text-xs text-gray-600 dark:bg-gray-600 dark:text-gray-300">
              ?
            </span>
          </Tooltip>
        </div>
        <input
          type="text"
          value={endImagePath}
          onChange={(e) => onEndImagePathChange(e.target.value)}
          placeholder="可选：flf2v模式的结束图像路径"
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700"
        />
        {endImagePath && (
          <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">
            {endImagePath.split('/').pop()}
          </p>
        )}
      </div>

      {/* 控制视频路径 */}
      <div>
        <div className="mb-1 flex items-center gap-1">
          <label className="text-xs text-gray-600 dark:text-gray-400">控制视频路径</label>
          <Tooltip content="控制视频生成过程的参考视频帧目录">
            <span className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full bg-gray-300 text-xs text-gray-600 dark:bg-gray-600 dark:text-gray-300">
              ?
            </span>
          </Tooltip>
        </div>
        <input
          type="text"
          value={controlVideoPath}
          onChange={(e) => onControlVideoPathChange(e.target.value)}
          placeholder="可选：控制视频帧目录路径"
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700"
        />
        {controlVideoPath && (
          <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">
            {controlVideoPath.split('/').pop()}
          </p>
        )}
      </div>
        </div>
      )}
    </div>
  );
};
