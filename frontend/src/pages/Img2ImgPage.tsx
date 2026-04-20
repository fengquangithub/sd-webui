import { type FC, useState, useCallback, useMemo, useEffect } from 'react';

import { DenoisingControl } from '@components/image/DenoisingControl';
import { ImagePreview } from '@components/image/ImagePreview';
import { ImageUploader } from '@components/image/ImageUploader';
import { ParameterPanel, type GenerationParams } from '@features/generation/components/ParameterPanel';
import { BasicParamsGroup } from '@features/generation/components/ParameterPanel/BasicParamsGroup';
import { BatchGroup } from '@features/generation/components/ParameterPanel/BatchGroup';
import { DimensionsGroup } from '@features/generation/components/ParameterPanel/DimensionsGroup';
import { LoraConfigGroup } from '@features/generation/components/ParameterPanel/LoraConfigGroup';
import { QuantizationGroup } from '@features/generation/components/ParameterPanel/QuantizationGroup';
import { PromptEditor } from '@features/generation/components/PromptEditor';
import { useCircularDefaults } from '@features/generation/hooks/useCircularDefaults';
import { useTaskManagement } from '@features/generation/hooks/useTaskManagement';
import { useCurrentModel } from '@features/models/hooks/useCurrentModel';
import { Badge } from '@shared/components/ui/Badge';
import { Button } from '@shared/components/ui/Button';
import { Spinner } from '@shared/components/ui/Spinner';
import { useSettingsStore } from '@shared/stores/settingsStore';

import { ControlNetPanel } from '../features/controlnet/components/ControlNetPanel';
import { LivePreviewControl } from '../features/generation/components/LivePreviewControl';
import { PerformanceEstimateCard } from '../features/generation/components/PerformanceEstimateCard';
import { usePerformanceEstimate } from '../features/generation/hooks/usePerformanceEstimate';
import { useControlNetModels } from '../features/models/hooks/useControlNetModels';

/**
 * 图生图页面
 *
 * 功能：
 * - 上传初始图片
 * - 调整去噪强度
 * - 输入提示词
 * - 生成变体图片
 */
export const Img2ImgPage: FC = () => {
  // ✅ 获取当前激活的模型
  const { currentModel } = useCurrentModel();

  // ControlNet 模型列表
  const { controlNetModels } = useControlNetModels();

  // 图片状态
  const [inputImage, setInputImage] = useState<{ file: File; url: string } | null>(null);

  // 提示词状态
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');

  // ✅ 从全局 Store 获取默认参数
  const { getSetting } = useSettingsStore();
  const defaultSampler = getSetting('generation.defaultSampler') as string || 'dpm++_2m';
  const defaultSteps = getSetting('generation.defaultSteps') as unknown as number || 20;
  const defaultCfgScale = getSetting('generation.defaultCfgScale') as unknown as number || 7;
  const defaultWidth = getSetting('generation.defaultWidth') as unknown as number || 512;
  const defaultHeight = getSetting('generation.defaultHeight') as unknown as number || 512;
  const defaultPreviewEnabled = getSetting('preview.enabled') === 'true';
  const defaultPreviewInterval = Number(getSetting('preview.interval')) || 1;

  // 循环填充默认值 - 使用复用 Hook
  const circularDefaults = useCircularDefaults();

  // 参数状态 - 从全局 Store 读取默认值
  const [params, setParams] = useState<GenerationParams>({
    steps: Number(defaultSteps) || 20,
    cfgScale: Number(defaultCfgScale) || 7,
    seed: -1,
    width: Number(defaultWidth) || 512,
    height: Number(defaultHeight) || 512,
    sampler: defaultSampler,
    batchCount: 1,
    batchSize: 1,
    circular: circularDefaults.circular,
    circularX: circularDefaults.circularX,
    circularY: circularDefaults.circularY,
  });

  // 去噪强度
  const [denoisingStrength, setDenoisingStrength] = useState(0.75);

  // 预览功能状态 - 从全局 Store 获取默认值
  const [enablePreview, setEnablePreview] = useState(defaultPreviewEnabled);
  const [previewInterval, setPreviewInterval] = useState(defaultPreviewInterval);
  const defaultPreviewMethod = getSetting('preview.method') as string || 'proj';
  const [previewMethod, setPreviewMethod] = useState(defaultPreviewMethod);

  // 预览增强选项 - 从系统设置获取默认值
  const defaultTaesdPreviewOnly = getSetting('preview.taesdPreviewOnly') === 'true' || false;
  const defaultPreviewNoisyValue = getSetting('preview.previewNoisy') === 'true' || false;
  const [taesdPreviewOnly, setTaesdPreviewOnly] = useState(defaultTaesdPreviewOnly);
  const [previewNoisy, setPreviewNoisy] = useState(defaultPreviewNoisyValue);

  // ControlNet 状态
  const [controlNetEnabled, setControlNetEnabled] = useState(false);
  const [controlNetModelPath, setControlNetModelPath] = useState('');
  const [controlNetImagePath, setControlNetImagePath] = useState('');
  const [controlNetStrength, setControlNetStrength] = useState(0.9);
  const [controlNetCanny, setControlNetCanny] = useState(false);

  // 性能优化参数 - 从全局 Store 获取默认值
  const perfOptimization = useMemo(() => ({
    offloadToCpu: getSetting('performanceOptimization.offloadToCpu') === 'true',
    fa: getSetting('performanceOptimization.fa') === 'true',
    diffusionFa: getSetting('performanceOptimization.diffusionFa') === 'true',
    diffusionConvDirect: getSetting('performanceOptimization.diffusionConvDirect') === 'true',
    vaeConvDirect: getSetting('performanceOptimization.vaeConvDirect') === 'true',
    clipOnCpu: getSetting('performanceOptimization.clipOnCpu') === 'true',
    vaeOnCpu: getSetting('performanceOptimization.vaeOnCpu') === 'true',
    controlNetCpu: getSetting('performanceOptimization.controlNetCpu') === 'true',
    cacheMode: getSetting('performanceOptimization.cacheMode') || 'disabled',
  }), [getSetting]);

  // ✅ 使用统一的任务管理 Hook
  const {
    taskId,
    isGenerating,
    progress,
    phase,
    phaseMessage,
    error,
    previewUrl,
    isConnected,
    isPreviewConnected,
    startTask,
    abortTask,
    clearError: clearTaskError,
  } = useTaskManagement({
    mode: 'img2img',
    enablePreview,
    onComplete: (data) => {
      console.log('[Img2Img] 任务完成:', data);
      if (data.outputImages && data.outputImages.length > 0) {
        const outputPath = data.outputImages[0].path;
        setOutputImage(`/api/v1/files/output/${outputPath.split('/').pop()}`);
      }
    },
    onError: (errorMessage) => {
      console.error('[Img2Img] 任务失败:', errorMessage);
    },
    onProgress: (p) => {
      console.log('[Img2Img] 进度更新:', p);
    },
  });

  const [outputImage, setOutputImage] = useState<string | null>(null);

  // 应用预设配置
  useEffect(() => {
    const appliedPreset = localStorage.getItem('appliedPreset');
    if (appliedPreset) {
      try {
        const config = JSON.parse(appliedPreset);

        // 应用提示词
        if (config.prompt) {
          setPrompt(config.prompt); // eslint-disable-line react-hooks/set-state-in-effect
        }
        if (config.negativePrompt) {
          setNegativePrompt(config.negativePrompt); // eslint-disable-line react-hooks/set-state-in-effect
        }

        // 应用参数
        if (config.parameters) {
          setParams(prev => ({
            ...prev,
            ...config.parameters,
            loraConfig: config.loraConfig || prev.loraConfig,
          })); // eslint-disable-line react-hooks/set-state-in-effect
        }

        // 清除已应用的预设，避免重复应用
        localStorage.removeItem('appliedPreset');

        console.log('预设配置已应用:', config);
      } catch (error) {
        console.error('应用预设配置失败:', error);
      }
    }
  }, []);

  // 性能预估 - 与文生图保持一致的参数完整性
  const estimateParams = useMemo(() => {
    return currentModel && !isGenerating
      ? {
          mode: 'img2img' as const,
          modelPath: currentModel.path,
          steps: params.steps,
          width: params.width,
          height: params.height,
          batchSize: params.batchSize,
          batchCount: params.batchCount,
          denoisingStrength,
          sampler: params.sampler,
          cfgScale: params.cfgScale,
          // 新增: LoRA 配置
          loraConfig: params.loraConfig?.map(lora => ({
            modelPath: lora.modelPath,
            weight: lora.weight,
            fileSize: (lora as any).fileSize,
          })) || [],
          // 新增: ControlNet 配置
          controlNet: controlNetEnabled && controlNetModelPath ? {
            modelPath: controlNetModelPath,
            strength: controlNetStrength,
            canny: controlNetCanny,
            fileSize: controlNetModels.find(m => m.path === controlNetModelPath)?.fileSize,
          } : undefined,
          // 新增: 分离架构模型路径
          vaePath: currentModel.vaePath,
          llmPath: currentModel.llmPath,
          separatedArchitecture: currentModel.architectureType === 'separated',
          // 新增: 性能优化参数
          performanceOptimization: perfOptimization,
        }
      : null;
  }, [
    currentModel,
    isGenerating,
    params.steps,
    params.width,
    params.height,
    params.batchSize,
    params.batchCount,
    params.sampler,
    params.cfgScale,
    params.loraConfig,
    denoisingStrength,
    controlNetEnabled,
    controlNetModelPath,
    controlNetStrength,
    controlNetCanny,
    controlNetModels,
    perfOptimization,
  ]);

  const { estimate, loading: estimating, error: estimateError, refreshEstimate, initialLoading } = usePerformanceEstimate(
    estimateParams,
    true,
    500
  );

  /**
   * 处理图片上传
   */
  const handleImageUpload = useCallback((file: File, url: string) => {
    console.log('[Img2Img] handleImageUpload:', { file, url });
    setInputImage({ file, url });
    setOutputImage(null);
    setError(null);

    console.log('[Img2Img] 上传图片:', file);

    // 自动设置尺寸为图片尺寸
    const img = new Image();
    img.src = url;
    img.onload = () => {
      setParams(prev => ({
        ...prev,
        width: img.width,
        height: img.height,
      }));
    };
  }, []);

  /**
   * 处理生成
   */
  const handleGenerate = useCallback(async () => {
    if (!inputImage) {
      alert('请先上传图片');
      return;
    }

    if (!prompt.trim()) {
      alert('请输入提示词');
      return;
    }

    if (!currentModel) {
      alert('请先在模型管理页面加载一个模型');
      return;
    }

    // 检查分离模型是否配置完整
    if (currentModel.architectureType === 'separated') {
      if (!currentModel.vaePath || !currentModel.llmPath) {
        alert('该模型为分离模型，请在模型管理中配置 VAE 和 LLM 路径');
        return;
      }
    }

    try {
      setOutputImage(null);

      const response = await fetch('/api/v1/generate/img2img', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          negativePrompt,
          modelPath: currentModel.path,
          // 根据模型架构类型传递参数
          separatedArchitecture: currentModel.architectureType === 'separated',
          vaePath: currentModel.vaePath,
          llmPath: currentModel.llmPath,
          inputImagePath: inputImage.url,
          denoisingStrength,
          enablePreview,
          previewInterval,
          previewMethod,
          taesdPreviewOnly,
          previewNoisy,
          ...params,
          // ControlNet 参数
          controlNet: controlNetEnabled && controlNetModelPath && controlNetImagePath ? {
            modelPath: controlNetModelPath,
            imagePath: controlNetImagePath,
            strength: controlNetStrength,
            canny: controlNetCanny,
          } : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || '生成失败');
      }

      const { taskId: newTaskId } = data.data;
      console.log('[Img2Img] 任务已创建:', newTaskId);

      // ✅ 使用 startTask 设置任务 ID，会自动保存到全局 Store
      startTask(newTaskId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '生成失败';
      console.error('[Img2Img] 生成错误:', errorMessage);
      alert(errorMessage);
    }
  }, [inputImage, prompt, negativePrompt, denoisingStrength, params, currentModel, enablePreview, previewInterval, previewMethod, taesdPreviewOnly, previewNoisy, controlNetEnabled, controlNetModelPath, controlNetImagePath, controlNetStrength, controlNetCanny, startTask]);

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

  return (
    <div className="bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl">
        {/* 标题 */}
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900 dark:text-gray-100">
            图生图 (Image to Image)
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            上传参考图片，通过提示词和去噪强度控制生成变体
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 左侧：输入区域 */}
          <div className="space-y-4">
            {/* 图片上传 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                参考图片
              </label>
              {inputImage ? (
                <div className="relative">
                  <ImagePreview
                    imageUrl={inputImage.url}
                    className="max-h-64"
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

            {/* 去噪强度控制 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <DenoisingControl
                value={denoisingStrength}
                onChange={setDenoisingStrength}
                disabled={isGenerating}
              />
            </div>

            {/* 提示词编辑器 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                正向提示词
              </label>
              <PromptEditor
                value={prompt}
                onChange={setPrompt}
                disabled={isGenerating}
                placeholder="描述你想生成的效果，例如：赛博朋克风格，霓虹灯光，高质量"
              />
            </div>

            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                负向提示词
              </label>
              <PromptEditor
                value={negativePrompt}
                onChange={setNegativePrompt}
                disabled={isGenerating}
                placeholder="输入不希望出现的内容，例如：低质量，模糊，畸形"
              />
            </div>

            {/* 基础参数 */}
            <BasicParamsGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating}
            />

            {/* 图像尺寸 */}
            <DimensionsGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating}
            />

            {/* 批量生成 */}
            <BatchGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating}
            />

            {/* LoRA 配置和预设 */}
            <LoraConfigGroup
              params={params}
              onChange={setParams}
              onPromptChange={setPrompt}
              onNegativePromptChange={setNegativePrompt}
              disabled={isGenerating}
            />

            {/* 量化参数 */}
            <QuantizationGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating}
            />

            {/* 实时预览控制 */}
            <LivePreviewControl
              enablePreview={enablePreview}
              previewInterval={previewInterval}
              previewMethod={previewMethod}
              taesdPreviewOnly={taesdPreviewOnly}
              previewNoisy={previewNoisy}
              onEnablePreviewChange={setEnablePreview}
              onPreviewIntervalChange={setPreviewInterval}
              onPreviewMethodChange={setPreviewMethod}
              onTaesdPreviewOnlyChange={setTaesdPreviewOnly}
              onPreviewNoisyChange={setPreviewNoisy}
              disabled={isGenerating}
            />

            {/* ControlNet 面板 */}
            <ControlNetPanel
              enabled={controlNetEnabled}
              modelPath={controlNetModelPath}
              imagePath={controlNetImagePath}
              strength={controlNetStrength}
              canny={controlNetCanny}
              onEnabledChange={setControlNetEnabled}
              onModelPathChange={setControlNetModelPath}
              onImagePathChange={setControlNetImagePath}
              onStrengthChange={setControlNetStrength}
              onCannyChange={setControlNetCanny}
              availableModels={controlNetModels.map((model) => ({
                name: model.name,
                path: model.path,
              }))}
              currentModel={currentModel ? { name: currentModel.name, architectureType: currentModel.architectureType } : undefined}
            />

            {/* 参数面板 */}
            <ParameterPanel
              params={params}
              onChange={setParams}
              disabled={isGenerating}
              showHighNoise={false}
              currentModel={currentModel ? { name: currentModel.name, architectureType: currentModel.architectureType } : undefined}
            />

            {/* 生成按钮 */}
            <div className="flex gap-3">
              {!isGenerating ? (
                <Button
                  onClick={handleGenerate}
                  disabled={!inputImage || !prompt.trim()}
                  className="flex-1 py-3 text-lg"
                >
                  开始生成
                </Button>
              ) : (
                <Button onClick={handleAbort} variant="danger" className="flex-1 py-3 text-lg">
                  中止生成
                </Button>
              )}
            </div>

            {/* 错误提示 */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">
                      生成失败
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
                  生成结果
                </h2>
                <div className="flex items-center gap-2">
                  {/* ✅ SSE 连接状态指示器 */}
                  {isGenerating && (
                    <div
                      className={`h-2 w-2 rounded-full ${
                        isConnected ? 'bg-green-500' : 'bg-yellow-500'
                      }`}
                      title={isConnected ? 'SSE已连接' : 'SSE连接中...'}
                    />
                  )}
                  {isGenerating && (
                    <Badge variant="info">
                      <Spinner size="sm" className="mr-1" />
                      {progress}%
                    </Badge>
                  )}
                </div>
              </div>

              {/* 进度条 */}
              {isGenerating && (
                <div className="mb-4">
                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div
                      className="h-2 rounded-full bg-blue-500 transition-all duration-300"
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

              {/* 对比展示 */}
              {enablePreview && previewUrl && !outputImage ? (
                <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-700">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="h-full w-full object-contain"
                  />
                  {/* 毛玻璃遮罩 */}
                  <div className="absolute inset-0 bg-black/40 backdrop-blur-md dark:bg-black/50" />
                  {/* 实时预览连接状态 - 右上角 */}
                  <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 backdrop-blur-sm dark:bg-black/40">
                    <div className={`h-2 w-2 rounded-full ${isPreviewConnected && isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                    <span className="text-xs font-medium text-white">
                      实时预览 {(isPreviewConnected && isConnected) ? '已连接' : '未连接'}
                    </span>
                  </div>
                </div>
              ) : outputImage ? (
                <div className="space-y-4">
                  <div className="aspect-square overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-700">
                    <img
                      src={outputImage.startsWith('/api') ? outputImage : `/api/v1/files/output/${outputImage.split('/').pop()}`}
                      alt="Generated result"
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" className="flex-1">
                      下载
                    </Button>
                    <Button variant="secondary" size="sm" className="flex-1">
                      PNG Info
                    </Button>
                    <Button variant="secondary" size="sm" className="flex-1">
                      作为新的参考图
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-900">
                  <div className="text-center text-gray-400 dark:text-gray-500">
                    <div className="mb-4 text-6xl">🎨</div>
                    <p className="text-lg">暂无生成结果</p>
                    <p className="mt-2 text-sm">上传图片并点击开始生成</p>
                  </div>
                </div>
              )}
            </div>

            {/* 性能预估卡片 */}
            {!isGenerating && currentModel && (
              <PerformanceEstimateCard
                estimate={estimate}
                loading={estimating}
                error={estimateError}
                onRefresh={refreshEstimate}
                initialLoading={initialLoading}
              />
            )}

            {/* 使用说明 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                使用指南
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <li className="flex items-start">
                  <span className="mr-2 text-blue-500">•</span>
                  <span><strong>去噪强度 0.3-0.5</strong>：轻微改动，保持原图构图</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-blue-500">•</span>
                  <span><strong>去噪强度 0.5-0.7</strong>：中等改动，平衡原图和提示词</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-blue-500">•</span>
                  <span><strong>去噪强度 0.7-1.0</strong>：大幅改动，主要遵循提示词</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Img2ImgPage;
