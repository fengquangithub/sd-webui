import { type FC, useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

import { convertMetadataToParams } from '@/features/metadata/utils/metadataConverter';
import { metadataService, type ImageMetadata } from '@/services/metadataService';

import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { Tooltip } from '../../../shared/components/ui/Tooltip';

import type { HistoryRecord } from '../api/historyApi';

interface HistoryDetailDialogProps {
  record: HistoryRecord;
  onClose: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
}

/** 参数项组件（支持 tooltip） */
const InfoItem: FC<{ label: string; value: string }> = ({ label, value }) => {
  const textRef = useRef<HTMLDivElement>(null);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    const check = () => {
      const el = textRef.current;
      if (el) {
        setShowTooltip(el.scrollWidth > el.clientWidth);
      }
    };
    const timer = setTimeout(check, 100);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="flex flex-col gap-1 min-w-0 overflow-hidden rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
      <span className="text-gray-600 dark:text-gray-400 text-xs">{label}</span>
      {showTooltip ? (
        <Tooltip content={value} placement="top" showOnlyOverflow={false}>
          <div
            ref={textRef}
            className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-gray-900 dark:text-gray-100"
          >
            {value}
          </div>
        </Tooltip>
      ) : (
        <div
          ref={textRef}
          className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-gray-900 dark:text-gray-100"
        >
          {value}
        </div>
      )}
    </div>
  );
};

/** 模型信息项组件 */
const ModelInfoItem: FC<{ label: string; value: string }> = ({ label, value }) => {
  const textRef = useRef<HTMLDivElement>(null);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    const check = () => {
      const el = textRef.current;
      if (el) {
        setShowTooltip(el.scrollWidth > el.clientWidth);
      }
    };
    const timer = setTimeout(check, 100);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="flex flex-col gap-1 min-w-0 overflow-hidden rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
      <span className="text-gray-600 dark:text-gray-400 text-xs">{label}</span>
      {showTooltip ? (
        <Tooltip content={value} placement="top" showOnlyOverflow={false}>
          <div
            ref={textRef}
            className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-gray-900 dark:text-gray-100"
          >
            {value}
          </div>
        </Tooltip>
      ) : (
        <div
          ref={textRef}
          className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-gray-900 dark:text-gray-100"
        >
          {value}
        </div>
      )}
    </div>
  );
};

/**
 * 历史记录详情对话框
 */
export const HistoryDetailDialog: FC<HistoryDetailDialogProps> = ({
  record,
  onClose,
  onDelete,
  onToggleFavorite,
}) => {
  const [metadata, setMetadata] = useState<ImageMetadata | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [parsedLoras, setParsedLoras] = useState<Array<{ name: string; weight: number }>>([]);

  // 加载元数据
  const loadMetadata = async () => {
    if (record.status !== 'completed' || !record.imageUrl) {
      return;
    }

    setMetadataLoading(true);
    try {
      const data = await metadataService.getHistoryMetadata(record.taskId);
      setMetadata(data);

      // 从 prompt 中解析 LoRA
      if (data.prompt) {
        const loraRegex = /<lora:([^:]+):([\d.-]+)>/g;
        const loras: Array<{ name: string; weight: number }> = [];
        let match;
        while ((match = loraRegex.exec(data.prompt)) !== null) {
          loras.push({
            name: match[1],
            weight: parseFloat(match[2]),
          });
        }
        setParsedLoras(loras);
      } else {
        setParsedLoras([]);
      }
    } catch (err) {
      console.error('获取元数据失败:', err);
    } finally {
      setMetadataLoading(false);
    }
  };

  // 组件挂载时加载元数据
  useEffect(() => {
    loadMetadata();
  }, []);

  // 重新生成
  const navigate = useNavigate();
  const handleRegenerate = async () => {
    if (!metadata) {
      return;
    }

    // 根据 mode 决定跳转目标
    const modeToPath: Record<string, string> = {
      txt2img: '/txt2img',
      img2img: '/img2img',
      inpaint: '/inpaint',
    };

    const targetPath = modeToPath[record.mode];
    if (!targetPath) {
      return;
    }

    const params = await convertMetadataToParams(metadata);

    // 存储配置到 localStorage（参考预设管理的做法）
    const config = {
      prompt: metadata.prompt || '',
      negativePrompt: metadata.negativePrompt || '',
      parameters: params,
      loraConfig: params.loraConfig || undefined,
    };
    localStorage.setItem('appliedPreset', JSON.stringify(config));

    // 关闭弹窗并跳转
    onClose();
    navigate(targetPath);
  };
  const formattedDate = new Date(record.createdAt).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const modeLabels: Record<string, string> = {
    txt2img: '文生图',
    img2img: '图生图',
    inpaint: '图像修复',
    upscale: '超分辨率',
    video: '视频生成',
  };

  /**
   * 格式化时间为可读字符串(智能显示天-时-分-秒)
   */
  const formatTime = (seconds: number): string => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.round(seconds % 60);

    const parts: string[] = [];
    if (days > 0) {
      parts.push(`${days}天`);
    }
    if (hours > 0) {
      parts.push(`${hours}时`);
    }
    if (minutes > 0) {
      parts.push(`${minutes}分`);
    }
    if (secs > 0 || parts.length === 0) {
      parts.push(`${secs}秒`);
    }

    return parts.join('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-[90vw] max-w-5xl overflow-auto rounded-lg bg-white shadow-2xl dark:bg-gray-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4 dark:border-gray-700 dark:bg-gray-800">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">历史记录详情</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            ✕
          </button>
        </div>

        {/* 内容区域 */}
        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
          {/* 左侧：图片/视频 */}
          <div>
            <div className="sticky top-20">
              <div className="overflow-hidden rounded-lg shadow-md">
              {record.status === 'failed' && !record.imageUrl ? (
                // 失败状态且没有图片：显示撕裂的图片图标
                <div className="flex aspect-square items-center justify-center bg-red-50 text-red-400 dark:bg-red-900/20">
                  <svg
                    className="h-32 w-32"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                    />
                  </svg>
                  <div className="absolute mt-32 text-sm text-red-600 dark:text-red-400">
                    生成失败
                  </div>
                </div>
              ) : record.mode === 'video' && record.outputVideoPath ? (
                // 视频模式：显示视频播放器
                <video
                  src={
                    record.outputVideoPath.startsWith('http')
                      ? record.outputVideoPath
                      : `/api/v1/files/output/${record.outputVideoPath.split('/').pop()}`
                  }
                  controls
                  className="w-full object-contain"
                  preload="metadata"
                />
              ) : record.imageUrl ? (
                // 有图片 URL：显示图片
                <img
                  src={record.imageUrl}
                  alt={record.prompt}
                  className="w-full object-contain"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    const placeholder = target.parentElement?.querySelector('.image-placeholder');
                    if (placeholder) {
                      placeholder.classList.remove('hidden');
                    }
                  }}
                />
              ) : (
                // 没有图片 URL 但不是失败状态：显示加载中占位图
                <div className="flex aspect-square items-center justify-center bg-gray-100 text-gray-400 dark:bg-gray-700">
                  <svg
                    className="h-24 w-24 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                </div>
              )}
              {/* 图片加载失败的占位图 */}
              <div className="image-placeholder hidden aspect-square items-center justify-center bg-gray-200 text-gray-400 dark:bg-gray-600">
                <svg
                  className="h-24 w-24"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m4 16 8.586-8.586a2 2 0 0 1 2.828 0L16 7.999l-8 8H4v-4Z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m10 16 2-2m0 0 2-2m-2 2V8"
                  />
                </svg>
              </div>
            </div>

            {/* 操作按钮 */}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant={record.isFavorite ? 'primary' : 'secondary'}
                onClick={onToggleFavorite}
                className="flex-1"
              >
                {record.isFavorite ? '⭐ 已收藏' : '☆ 加入收藏'}
              </Button>
              {record.mode === 'video' && record.outputVideoPath ? (
                <a
                  href={
                    record.outputVideoPath.startsWith('http')
                      ? record.outputVideoPath
                      : `/api/v1/files/output/${record.outputVideoPath.split('/').pop()}`
                  }
                  download={`video_${record.id}.mp4`}
                  className="flex-1"
                >
                  <Button variant="secondary" className="w-full">
                    下载视频
                  </Button>
                </a>
              ) : (
                <a
                  href={record.imageUrl}
                  download={`sd_${record.id}.png`}
                  className="flex-1"
                >
                  <Button variant="secondary" className="w-full">
                    下载图片
                  </Button>
                </a>
              )}
              {metadata && (
                <Button
                  variant="primary"
                  onClick={handleRegenerate}
                  className="flex-1"
                >
                  重新生成
                </Button>
              )}
              <Button
                variant="danger"
                onClick={() => {
                  // eslint-disable-next-line no-alert
                  if (window.confirm('确定要删除这条记录吗？')) {
                    onDelete();
                    onClose();
                  }
                }}
                className="flex-1"
              >
                删除记录
              </Button>
            </div>
            </div>
          </div>

          {/* 右侧：信息 */}
          <div className="min-w-0 max-h-[calc(90vh-8rem)] overflow-y-auto pr-2">
            <div className="space-y-4">
            {/* 基本信息 */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Badge variant="info">{modeLabels[record.mode] || record.mode}</Badge>
                <Badge variant={record.status === 'completed' ? 'success' : 'warning'}>
                  {record.status === 'completed' ? '完成' : record.status}
                </Badge>
                {record.isFavorite && <Badge variant="warning">⭐ 收藏</Badge>}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                生成时间：{formattedDate}
              </div>
              {record.generationTime && (
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  耗时：{formatTime(record.generationTime / 1000)}
                </div>
              )}
            </div>

            {/* 提示词 */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                提示词
              </h3>
              <div className="max-h-32 overflow-auto rounded border border-gray-200 bg-gray-50 p-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                {record.prompt}
              </div>
            </div>

            {/* 反向提示词 */}
            {record.negativePrompt && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  反向提示词
                </h3>
                <div className="max-h-24 overflow-auto rounded border border-gray-200 bg-gray-50 p-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                  {record.negativePrompt}
                </div>
              </div>
            )}

            {/* LoRA 模型 */}
            {parsedLoras.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  LoRA 模型
                </h3>
                <div className="space-y-2">
                  {parsedLoras.map((lora, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between rounded border border-gray-200 bg-gray-50 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
                    >
                      <span className="font-mono text-gray-900 dark:text-gray-100">{lora.name}</span>
                      <Badge variant="info">weight: {lora.weight}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 生成参数 */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                生成参数
              </h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                  <span className="text-gray-600 dark:text-gray-400">采样器</span>
                  <div className="font-medium text-gray-900 dark:text-gray-100">{record.sampler}</div>
                </div>
                <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                  <span className="text-gray-600 dark:text-gray-400">步数</span>
                  <div className="font-medium text-gray-900 dark:text-gray-100">{record.steps}</div>
                </div>
                <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                  <span className="text-gray-600 dark:text-gray-400">CFG Scale</span>
                  <div className="font-medium text-gray-900 dark:text-gray-100">{record.cfgScale}</div>
                </div>
                <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                  <span className="text-gray-600 dark:text-gray-400">Seed</span>
                  <div className="font-medium text-gray-900 dark:text-gray-100">{metadata?.seed || '-'}</div>
                </div>
                <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                  <span className="text-gray-600 dark:text-gray-400">分辨率</span>
                  <div className="font-medium text-gray-900 dark:text-gray-100">
                    {record.width} × {record.height}
                  </div>
                </div>
                {metadata?.guidance !== undefined && (
                  <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                    <span className="text-gray-600 dark:text-gray-400">Guidance</span>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{metadata.guidance}</div>
                  </div>
                )}
                {metadata?.eta !== undefined && (
                  <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                    <span className="text-gray-600 dark:text-gray-400">Eta</span>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{metadata.eta}</div>
                  </div>
                )}
                {metadata?.rng && (
                  <div className="rounded border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
                    <span className="text-gray-600 dark:text-gray-400">RNG</span>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{metadata.rng}</div>
                  </div>
                )}
              </div>
            </div>

            {/* 模型信息 */}
            {(metadata?.textEncoder || metadata?.unetModel || metadata?.vaeModel || metadata?.modelName) && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  模型信息
                </h3>
                <div className="min-w-0 grid grid-cols-2 gap-2 text-sm" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
                  {metadata.modelName && (
                    <ModelInfoItem label="Model" value={metadata.modelName} />
                  )}
                  {metadata.textEncoder && (
                    <ModelInfoItem label="Text Encoder" value={metadata.textEncoder} />
                  )}
                  {metadata.unetModel && (
                    <ModelInfoItem label="UNet" value={metadata.unetModel} />
                  )}
                  {metadata.vaeModel && (
                    <ModelInfoItem label="VAE" value={metadata.vaeModel} />
                  )}
                </div>
              </div>
            )}

            {/* 其他参数 */}
            {(metadata?.clipSkip || metadata?.version) && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  其他参数
                </h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {metadata.clipSkip && (
                    <InfoItem label="Clip Skip" value={String(metadata.clipSkip)} />
                  )}
                  {metadata.version && (
                    <InfoItem label="Version" value={metadata.version} />
                  )}
                </div>
              </div>
            )}

            {/* 错误信息 */}
            {record.errorMessage && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-red-600 dark:text-red-400">
                  错误信息
                </h3>
                <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
                  {record.errorMessage}
                </div>
              </div>
            )}

            {/* 输出路径 */}
            {record.outputPath && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  输出路径
                </h3>
                <Tooltip content={record.outputPath} placement="top" showOnlyOverflow>
                  <div className="truncate rounded border border-gray-200 bg-gray-50 p-2 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">
                    {record.outputPath}
                  </div>
                </Tooltip>
              </div>
            )}

            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
