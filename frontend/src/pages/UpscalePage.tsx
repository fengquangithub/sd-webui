import { type FC, useState, useCallback, useEffect, useMemo } from 'react';

import { upscaleModelService, type AvailableUpscaleModel } from '@/services/upscaleModelService';
import { ImagePreview } from '@components/image/ImagePreview';
import { ImageUploader } from '@components/image/ImageUploader';
import { PerformanceEstimateCard } from '@features/generation/components/PerformanceEstimateCard';
import { usePerformanceEstimate } from '@features/generation/hooks/usePerformanceEstimate';
import { useTaskManagement } from '@features/generation/hooks/useTaskManagement';
import { Badge } from '@shared/components/ui/Badge';
import { Button } from '@shared/components/ui/Button';
import { Spinner } from '@shared/components/ui/Spinner';
import { useSettingsStore } from '@shared/stores/settingsStore';

/**
 * 超分辨率放大页面
 *
 * 功能：
 * - 上传待放大的图片
 * - 选择放大倍数（2x / 4x）
 * - 使用 Real-ESRGAN 模型进行超分辨率放大
 * - 前后对比查看效果
 */
export const UpscalePage: FC = () => {
  // 图片状态
  const [inputImage, setInputImage] = useState<{ file: File; url: string } | null>(null);

  // ✅ 从全局 Store 获取默认参数
  const { getSetting } = useSettingsStore();
  const defaultUpscaleFactor = getSetting('upscale.defaultFactor') as unknown as number || 2;
  const defaultModelType = getSetting('upscale.defaultModel') as string || 'realesrgan-x4';

  // 放大参数 - 从全局 Store 读取默认值
  const [upscaleFactor, setUpscaleFactor] = useState(defaultUpscaleFactor);
  const [modelType, setModelType] = useState<'realesrgan-x4' | 'realesrgan-x2' | 'realesrnet-x4'>(defaultModelType as any);

  // ✅ 新增：高级参数状态
  const [upscaleRepeats, setUpscaleRepeats] = useState(1);
  const [upscaleTileSize, setUpscaleTileSize] = useState(128);

  // ✅ 使用统一的任务管理 Hook
  const {
    taskId,
    isGenerating,
    progress,
    phase,
    phaseMessage,
    error,
    isConnected,
    startTask,
    abortTask,
    clearError: clearTaskError,
  } = useTaskManagement({
    mode: 'upscale',
    enablePreview: false,
    onComplete: (data) => {
      console.log('[Upscale] 任务完成:', data);
      const outputPath = data.outputImages?.[0]?.path;
      if (outputPath) {
        setOutputImage(outputPath);
      }
      setShowComparison(true);
    },
    onError: (errorMessage) => {
      console.error('[Upscale] 任务失败:', errorMessage);
    },
    onProgress: (p) => {
      console.log('[Upscale] 进度更新:', p);
    },
  });

  const [outputImage, setOutputImage] = useState<string | null>(null);

  // 对比模式
  const [showComparison, setShowComparison] = useState(false);
  const [comparisonPosition, setComparisonPosition] = useState(50);

  // 图片尺寸状态
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);

  // 超分模型状态
  const [upscaleScale, setUpscaleScale] = useState<'2x' | '4x'>('2x'); // 分类选择
  const [selectedModelId, setSelectedModelId] = useState<string>(''); // 选中的模型 ID
  const [availableModels, setAvailableModels] = useState<AvailableUpscaleModel[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [downloadingModel, setDownloadingModel] = useState<string | null>(null);
  // 展开/收起和自定义路径状态
  const [expandedModelId, setExpandedModelId] = useState<string | null>(null);
  const [customPathInput, setCustomPathInput] = useState<string>('');
  const [savingCustomPath, setSavingCustomPath] = useState<string | null>(null);
  // 高级参数折叠状态
  const [advancedParamsCollapsed, setAdvancedParamsCollapsed] = useState(true);
  // Toast 通知状态
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // 获取选中的模型信息
  const selectedModel = useMemo(() => {
    if (!selectedModelId) {
      return null;
    }
    return availableModels.find(m => m.id === selectedModelId);
  }, [availableModels, selectedModelId]);

  // 性能预估 - 使用超分专用参数
  const { estimate, loading: estimating, error: estimateError, refreshEstimate } = usePerformanceEstimate(
    selectedModel && imageDimensions
      ? {
          mode: 'upscale' as const,
          inputWidth: imageDimensions.width,
          inputHeight: imageDimensions.height,
          scaleFactor: upscaleScale === '4x' ? 4 : 2,
          upscaleRepeats,
          upscaleTileSize,
          modelPath: selectedModel.localPath,
          modelFileSize: selectedModel.fileSize,
        }
      : null,
    true,
    500
  );

  /**
   * 处理继续放大
   */
  const handleContinueUpscale = useCallback(async () => {
    if (!outputImage) {
      return;
    }

    try {
      // 1. 提取文件名并构造后端接口 URL
      const filename = outputImage.split('/').pop();

      const imageUrl = outputImage.startsWith('/api')
        ? outputImage
        : `/api/v1/files/output/${filename}`;

      // 2. 获取图片 Blob
      const response = await fetch(imageUrl);
      const blob = await response.blob();

      // 3. 转换为 File 对象（用于前端 UI 展示兼容性）
      const newFile = new File([blob], `upscaled_${Date.now()}.png`, { type: 'image/png' });

      // 4. 更新输入图片状态
      // 使用 outputs 接口 URL，以便后端能正确解析路径，同时满足前端 ImageUploader 的 File 类型要求
      setInputImage({ file: newFile, url: imageUrl });
      setOutputImage(null);
      setShowComparison(false);
      setError(null);

      // 读取新图片尺寸
      const img = new Image();
      img.onload = () => {
        setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = imageUrl;
    } catch (err) {
      console.error('继续放大失败:', err);
      setError('无法加载上一步结果，请重新上传');
    }
  }, [outputImage]);

  /**
   * 处理图片上传
   */
  const handleImageUpload = useCallback((file: File, url: string) => {
    setInputImage({ file, url });
    setOutputImage(null);
    setError(null);
    setShowComparison(false);
    setImageDimensions(null);

    // 读取图片尺寸
    const img = new Image();
    img.onload = () => {
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;
  }, []);

  // 加载超分模型列表
  useEffect(() => {
    loadUpscaleModels();
  }, []);

  const loadUpscaleModels = async () => {
    setLoadingModels(true);
    try {
      const models = await upscaleModelService.getAvailableModels();
      setAvailableModels(models);
    } catch (error) {
      console.error('加载超分模型失败:', error);
    } finally {
      setLoadingModels(false);
    }
  };

  // 根据缩放比例过滤模型
  const filteredModels = useMemo(() => {
    return upscaleModelService.filterModelsByScale(availableModels, upscaleScale);
  }, [availableModels, upscaleScale]);

  // 下载模型
  const handleDownloadModel = async (model: AvailableUpscaleModel) => {
    setDownloadingModel(model.id);
    try {
      // 使用 window.open 在新标签页打开下载链接
      window.open(model.downloadUrl, '_blank');
    } finally {
      setDownloadingModel(null);
    }
  };

  // Toast 通知
  const showNotification = (message: string, type: 'success' | 'error') => {
    setToastMessage(message);
    setToastType(type);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // 切换展开/收起
  const toggleExpandModel = useCallback((modelId: string) => {
    setExpandedModelId(prev => {
      const isCollapsing = prev === modelId;
      if (isCollapsing) {
        setCustomPathInput('');
        return null;
      }

      // 展开时，如果是已下载的模型，自动填充路径
      const model = availableModels.find(m => m.id === modelId);
      if (model?.localPath) {
        setCustomPathInput(model.localPath);
      } else {
        setCustomPathInput('');
      }
      return modelId;
    });
  }, [availableModels]);

  // 处理文件选择
  const handleFileSelect = useCallback((modelId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      // 获取文件的完整路径
      const filePath = (files[0] as any).path || (files[0] as any).webkitRelativePath || files[0].name;
      setCustomPathInput(filePath);
    }
  }, []);

  // 保存自定义路径
  const handleSaveCustomPath = useCallback(async (modelId: string) => {
    if (!customPathInput.trim()) {
      showNotification('请输入模型路径', 'error');
      return;
    }

    setSavingCustomPath(modelId);
    try {
      const success = await upscaleModelService.saveCustomModelPath(modelId, customPathInput.trim());
      if (success) {
        showNotification('模型路径已保存', 'success');
        setExpandedModelId(null);
        setCustomPathInput('');
        // 重新加载模型列表以更新状态
        await loadUpscaleModels();
      } else {
        showNotification('保存失败，请检查路径是否正确', 'error');
      }
    } catch (err) {
      showNotification('保存模型路径时出错', 'error');
    } finally {
      setSavingCustomPath(null);
    }
  }, [customPathInput]);

  // 提示信息状态（普通 JS 变量，页面会话期间只提示一次）
  let hasShownHint = false;

  /**
   * 处理生成
   */
  const handleGenerate = useCallback(async () => {
    if (!inputImage) {
      alert('请先上传图片');
      return;
    }

    // ✅ 根据 upscaleScale 计算放大因子
    const factor = upscaleScale === '4x' ? 4 : 2;

    // ✅ 根据 selectedModelId 获取模型路径
    let upscaleModelPath: string | undefined;
    if (selectedModelId) {
      const selectedModel = availableModels.find(m => m.id === selectedModelId);
      if (selectedModel?.localPath) {
        upscaleModelPath = selectedModel.localPath;
      }
    }

    console.log(availableModels, selectedModelId,'111111111111')

    // ✅ 如果没有选中模型，根据 upscaleScale 选择第一个可用的默认模型
    if (!upscaleModelPath) {
      const defaultModel = availableModels.find(m =>
        upscaleScale === '4x'
          ? m.scale === '4x' && m.isAvailable
          : m.scale === '2x' && m.isAvailable
      );
      if (defaultModel?.localPath) {
        upscaleModelPath = defaultModel.localPath;
      }
    }

    if (!upscaleModelPath) {
      alert('请先选择或下载超分模型');
      return;
    }

    console.log('[Upscale] 准备提交任务:', {
      upscaleFactor: factor,
      upscaleScale,
      upscaleModelPath,
      selectedModelId,
    });

    try {
      setOutputImage(null);

      const response = await fetch('/api/v1/generate/upscale', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputImagePath: inputImage.url,
          upscaleFactor: factor, // ✅ 使用计算后的放大因子
          upscaleModelPath, // ✅ 传递完整的模型文件路径
          upscaleRepeats, // ✅ 新增
          upscaleTileSize, // ✅ 新增
          // 预览参数保留给后端，后续可能支持实时预览
          enablePreview: false,
          previewInterval: 1,
          previewMethod: 'proj',
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '放大失败');
      }

      const { taskId: newTaskId } = data.data;
      console.log('[Upscale] 任务已创建:', newTaskId);

      // ✅ 使用 startTask 设置任务 ID，会自动保存到全局 Store
      startTask(newTaskId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '放大失败';
      console.error('[Upscale] 生成错误:', errorMessage);
      alert(errorMessage);
    }
  }, [inputImage, upscaleScale, selectedModelId, availableModels, upscaleRepeats, upscaleTileSize, startTask]);

  /**
   * 中止生成
   */
  const handleAbort = useCallback(async () => {
    await abortTask();
  }, [abortTask]);

  /**
   * 清除错误
   */
  const handleClearError = useCallback(() => {
    clearTaskError();
  }, [clearTaskError]);

  /**
   * 下载结果
   */
  const handleDownload = useCallback(() => {
    if (!outputImage) {return;}

    const link = document.createElement('a');
    link.href = outputImage.startsWith('/api') ? outputImage : `/api/v1/files/output/${outputImage.split('/').pop()}`;
    link.download = `upscaled_${Date.now()}.png`;
    link.click();
  }, [outputImage]);

  return (
    <div className="h-full overflow-auto bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl">
        {/* 标题 */}
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900 dark:text-gray-100">
            超分辨率放大 (Upscale)
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            使用 AI 模型对图片进行无损放大，提升分辨率和细节质量
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 左侧：输入区域 */}
          <div className="space-y-4">
            {/* 图片上传 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                待放大图片
              </label>
              {inputImage ? (
                <div className="relative">
                  <ImagePreview
                    imageUrl={inputImage.url}
                    className="max-h-64"
                    hasShownHint={hasShownHint}
                    onHintShown={() => { hasShownHint = true; }}
                  />
                  <button
                    onClick={() => setInputImage(null)}
                    className="absolute right-2 top-2 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                    title="移除图片"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <ImageUploader
                  onUpload={handleImageUpload}
                  maxSize={50}
                  disabled={isGenerating}
                  showBrowser={true}
                />
              )}
            </div>

            {/* 放大倍数分类选择 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-3 block text-sm font-medium text-gray-700 dark:text-gray-300">
                放大倍数
              </label>
              <div className="flex gap-3">
                <button
                  onClick={() => { setUpscaleScale('2x'); setSelectedModelId(''); }}
                  className={`flex-1 rounded-lg border-2 py-4 text-center transition-all ${
                    upscaleScale === '2x'
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300'
                      : 'border-gray-200 hover:border-gray-300 dark:border-gray-700'
                  }`}
                >
                  <div className="text-2xl font-bold">2x</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">快速放大</div>
                </button>
                <button
                  onClick={() => { setUpscaleScale('4x'); setSelectedModelId(''); }}
                  className={`flex-1 rounded-lg border-2 py-4 text-center transition-all ${
                    upscaleScale === '4x'
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300'
                      : 'border-gray-200 hover:border-gray-300 dark:border-gray-700'
                  }`}
                >
                  <div className="text-2xl font-bold">4x</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">高精度放大</div>
                </button>
              </div>
            </div>

            {/* 模型选择列表 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-3 block text-sm font-medium text-gray-700 dark:text-gray-300">
                放大模型
              </label>

              {loadingModels ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size="md" />
                  <span className="ml-2 text-sm text-gray-500">加载中...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredModels.map((model) => (
                    <div
                      key={model.id}
                      className={`cursor-pointer rounded-lg border-2 p-4 transition-all ${
                        model.isAvailable && selectedModelId === model.id
                          ? 'border-blue-500 bg-blue-50 hover:border-blue-600 dark:border-blue-400 dark:bg-blue-900/20'
                          : model.isAvailable
                            ? 'border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600'
                            : 'cursor-not-allowed border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        {/* 左侧：模型信息 */}
                        <div className="flex-1">
                          <button
                            onClick={() => model.isAvailable && setSelectedModelId(model.id)}
                            disabled={!model.isAvailable}
                            className="w-full text-left"
                          >
                            <div className={`font-medium ${
                              model.isAvailable && selectedModelId === model.id
                                ? 'text-blue-700 dark:text-blue-300'
                                : model.isAvailable
                                  ? 'text-gray-900 dark:text-gray-100'
                                  : 'text-gray-500 dark:text-gray-400'
                            }`}>
                              {model.name}
                            </div>
                            <div className={`text-xs ${
                              model.isAvailable && selectedModelId === model.id
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-gray-500 dark:text-gray-400'
                            }`}>
                              {model.description}
                            </div>
                          </button>
                        </div>

                        {/* 右侧：操作按钮 */}
                        <div className="flex items-center gap-2">
                          {/* 状态标签 */}
                          <Badge variant={model.isAvailable ? 'success' : 'warning'}>
                            {model.isAvailable ? '已下载' : '未下载'}
                          </Badge>

                          {/* 展开/收起按钮（所有模型都显示） */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpandModel(model.id);
                            }}
                            className={`rounded-lg p-2 transition-colors ${
                              expandedModelId === model.id
                                ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-400 dark:hover:bg-gray-600'
                            }`}
                            title="指定模型路径"
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              {expandedModelId === model.id ? (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                              ) : (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              )}
                            </svg>
                          </button>

                          {/* 下载按钮（仅未下载时显示） */}
                          {!model.isAvailable && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadModel(model);
                              }}
                              disabled={downloadingModel === model.id}
                              className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-50"
                              title="下载模型"
                            >
                              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 展开区域：自定义路径输入 */}
                      {expandedModelId === model.id && (
                        <div className="mt-3 border-t border-gray-200 pt-3 dark:border-gray-700">
                          <div className="space-y-2">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                              指定模型路径（如果下载后重命名了文件，请在此指定）
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={customPathInput}
                                onChange={(e) => setCustomPathInput(e.target.value)}
                                placeholder="输入模型文件完整路径，如：/Users/name/models/RealESRGAN.pth"
                                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                              />
                              <input
                                type="file"
                                id={`file-select-${model.id}`}
                                accept=".pth"
                                onChange={(e) => handleFileSelect(model.id, e)}
                                className="hidden"
                              />
                              <label
                                htmlFor={`file-select-${model.id}`}
                                className="rounded-lg bg-gray-200 px-3 py-2 text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 cursor-pointer"
                                title="浏览文件"
                              >
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                                </svg>
                              </label>
                              <button
                                onClick={() => handleSaveCustomPath(model.id)}
                                disabled={savingCustomPath === model.id || !customPathInput.trim()}
                                className="rounded-lg bg-green-600 px-3 py-2 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                title="保存路径"
                              >
                                {savingCustomPath === model.id ? (
                                  <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                ) : (
                                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 高级参数设置 */}
            <div className="rounded-lg bg-white shadow dark:bg-gray-800">
              <button
                onClick={() => setAdvancedParamsCollapsed(!advancedParamsCollapsed)}
                className="flex w-full items-center justify-between p-4"
              >
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  高级参数
                </span>
                <svg
                  className={`h-5 w-5 text-gray-500 transition-transform ${
                    advancedParamsCollapsed ? '' : 'rotate-180'
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {!advancedParamsCollapsed && (
                <div className="border-t border-gray-200 px-4 pb-4 dark:border-gray-700">
                  <div className="space-y-3 pt-3">
                    {/* upscale-repeats */}
                    <div>
                      <label className="mb-1 block text-xs text-gray-600 dark:text-gray-400">
                        重复次数 (upscale-repeats)
                      </label>
                      <input
                        type="number"
                        value={upscaleRepeats}
                        onChange={(e) => setUpscaleRepeats(Math.max(1, parseInt(e.target.value) || 1))}
                        min={1}
                        max={10}
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                      />
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">ESRGAN 上采样器运行次数，增加可提高质量但耗时更长</p>
                    </div>

                    {/* upscale-tile-size */}
                    <div>
                      <label className="mb-1 block text-xs text-gray-600 dark:text-gray-400">
                        Tile 大小 (upscale-tile-size)
                      </label>
                      <input
                        type="number"
                        value={upscaleTileSize}
                        onChange={(e) => setUpscaleTileSize(Math.max(64, parseInt(e.target.value) || 128))}
                        min={64}
                        max={512}
                        step={64}
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                      />
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">ESRGAN 上采样的 tile 大小，较小值可减少内存占用</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 信息提示 */}
            <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
              <h4 className="mb-2 text-sm font-medium text-blue-800 dark:text-blue-200">
                💡 放大说明
              </h4>
              <ul className="space-y-1 text-xs text-blue-700 dark:text-blue-300">
                <li>• 支持 PNG、JPG、WEBP 格式</li>
                <li>• 建议原图尺寸不低于 256x256</li>
                <li>• 4x 放大需要更多时间和内存</li>
                <li>• 动漫/插画建议使用 RealESRGAN x4</li>
                <li>• 真实照片建议使用 RealESRNet x4</li>
              </ul>
            </div>

            {/* 生成按钮 */}
            <div className="flex gap-3">
              {!isGenerating ? (
                <Button
                  onClick={handleGenerate}
                  disabled={!inputImage}
                  className="flex-1 py-3 text-lg"
                >
                  开始放大
                </Button>
              ) : (
                <Button onClick={handleAbort} variant="danger" className="flex-1 py-3 text-lg">
                  中止放大
                </Button>
              )}
            </div>

            {/* 错误提示 */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">
                      放大失败
                    </h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                  </div>
                  <button
                    onClick={handleClearError}
                    className="text-red-500 hover:text-red-700 dark:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 右侧：结果预览 */}
          <div className="space-y-4">
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                  放大结果
                </h2>
                {isGenerating && (
                  <Badge variant="info">
                    <Spinner size="sm" className="mr-1" />
                    {progress}%
                  </Badge>
                )}
              </div>

              {/* 进度条 */}
              {isGenerating && (
                <div className="mb-4">
                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div
                      className="h-2 rounded-full bg-purple-500 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  {/* 阶段提示 */}
                  {phaseMessage && (
                    <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                      {phaseMessage}
                    </p>
                  )}
                </div>
              )}

              {/* 生成中状态 - 显示毛玻璃遮罩效果 */}
              {isGenerating && inputImage ? (
                <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-700">
                  {/* 待放大图片占位 */}
                  <img
                    src={inputImage.url}
                    alt="Upscaling in progress"
                    className="h-full w-full object-contain"
                  />
                  {/* 毛玻璃遮罩 */}
                  <div className="absolute inset-0 bg-black/40 backdrop-blur-md dark:bg-black/50" />
                  {/* 生成中提示 - 右上角 */}
                  <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 backdrop-blur-sm dark:bg-black/40">
                    <div className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />
                    <span className="text-xs font-medium text-white">正在放大...</span>
                  </div>
                </div>
              ) : showComparison && inputImage && outputImage ? (
                <div className="space-y-4">
                  {/* 滑块对比组件 */}
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-700">
                    {/* 原图（底层） */}
                    <img
                      src={inputImage.url}
                      alt="Original"
                      className="absolute inset-0 h-full w-full object-contain"
                      style={{ clipPath: `inset(0 ${100 - comparisonPosition}% 0 0)` }}
                    />

                    {/* 放大图（上层） */}
                    <img
                      src={outputImage.startsWith('/api') ? outputImage : `/api/v1/files/output/${outputImage.split('/').pop()}`}
                      alt="Upscaled"
                      className="absolute inset-0 h-full w-full object-contain"
                      style={{ clipPath: `inset(0 0 0 ${comparisonPosition}%)` }}
                    />

                    {/* 对比滑块 */}
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={comparisonPosition}
                      onChange={(e) => setComparisonPosition(Number(e.target.value))}
                      className="absolute inset-0 z-10 h-full w-full cursor-ew-resize opacity-0"
                    />

                    {/* 对比指示线 */}
                    <div
                      className="pointer-events-none absolute bottom-0 top-0 z-5 w-0.5 bg-white shadow-lg"
                      style={{ left: `${comparisonPosition}%` }}
                    >
                      <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-md">
                        <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
                        </svg>
                      </div>
                    </div>

                    {/* 标签 */}
                    <div className="absolute left-2 top-2 rounded bg-black/50 px-2 py-1 text-xs text-white">
                      原图
                    </div>
                    <div className="absolute right-2 top-2 rounded bg-black/50 px-2 py-1 text-xs text-white">
                      放大 {upscaleScale === '4x' ? '4' : '2'}x
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex gap-2">
                    <Button onClick={handleDownload} variant="primary" size="sm" className="flex-1">
                      下载放大图
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleContinueUpscale}
                    >
                      继续放大
                    </Button>
                  </div>

                  {/* 信息统计 */}
                  <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700/50">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">原图尺寸:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-gray-100">
                          {imageDimensions ? `${imageDimensions.width}×${imageDimensions.height}` : '加载中...'}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">放大后:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-gray-100">
                          {imageDimensions ? `${imageDimensions.width * (upscaleScale === '4x' ? 4 : 2)}×${imageDimensions.height * (upscaleScale === '4x' ? 4 : 2)}` : '加载中...'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-900">
                  <div className="text-center text-gray-400 dark:text-gray-500">
                    <div className="mb-4 text-6xl">🔍</div>
                    <p className="text-lg">暂无放大结果</p>
                    <p className="mt-2 text-sm">上传图片并点击开始放大</p>
                  </div>
                </div>
              )}
            </div>

            {/* 性能预估卡片 */}
            {!isGenerating && (
              <PerformanceEstimateCard
                estimate={estimate}
                loading={estimating}
                error={estimateError}
                onRefresh={refreshEstimate}
              />
            )}

            {/* 应用场景 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                应用场景
              </h3>
              <div className="flex flex-wrap gap-2">
                {[
                  '老照片修复',
                  '低清图变高清',
                  '动漫图放大',
                  '打印输出',
                  '细节增强',
                  'AI 图扩图',
                ].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-purple-100 px-3 py-1.5 text-xs text-purple-800 dark:bg-purple-900/30 dark:text-purple-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Toast 通知 */}
        {showToast && (
          <div className="fixed bottom-4 right-4 z-50">
            <div className={`rounded-lg px-4 py-3 shadow-lg ${
              toastType === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
            }`}>
              {toastMessage}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UpscalePage;
