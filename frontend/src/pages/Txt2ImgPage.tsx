import { type FC, useState, useEffect, useMemo } from 'react';

import { ControlNetPanel } from '../features/controlnet/components/ControlNetPanel';
import {
  ParameterPanel,
  type GenerationParams,
} from '../features/generation/components/ParameterPanel';
import { BasicParamsGroup } from '../features/generation/components/ParameterPanel/BasicParamsGroup';
import { BatchGroup } from '../features/generation/components/ParameterPanel/BatchGroup';
import { DimensionsGroup } from '../features/generation/components/ParameterPanel/DimensionsGroup';
import { LivePreviewControl } from '../features/generation/components/LivePreviewControl';
import { LoraConfigGroup } from '../features/generation/components/ParameterPanel/LoraConfigGroup';
import { QuantizationGroup } from '../features/generation/components/ParameterPanel/QuantizationGroup';
import { PerformanceEstimateCard } from '../features/generation/components/PerformanceEstimateCard';
import { PromptEditor } from '../features/generation/components/PromptEditor';
import { useCircularDefaults } from '../features/generation/hooks/useCircularDefaults';
import { useGenerate } from '../features/generation/hooks/useGenerate';
import { usePerformanceEstimate, type EstimateParams } from '../features/generation/hooks/usePerformanceEstimate';
import { usePreview } from '../features/generation/hooks/usePreview';
import { HighNoisePanel, type HighNoiseConfig } from '../features/highnoise/components/HighNoisePanel';
import { HistoryPage as HistoryPageComponent } from '../features/history/pages/HistoryPage';
import { useControlNetModels } from '../features/models/hooks/useControlNetModels';
import { useCurrentModel } from '../features/models/hooks/useCurrentModel';
import { usePhotoMakerModels } from '../features/models/hooks/usePhotoMakerModels';
import { ModelsPage as ModelsPageComponent } from '../features/models/pages/ModelsPage';
import { PhotoMakerPanel, type PhotoMakerConfig } from '../features/photomaker/components/PhotoMakerPanel';
import { PromptHelper } from '../features/photomaker/components/PromptHelper';
import { PresetsPage as PresetsPageComponent } from '../features/presets/pages/PresetsPage';
import { QueuePage as QueuePageComponent } from '../features/queue/pages/QueuePage';
import { ReferenceImageUploader, type ReferenceImage } from '../features/reference/components/ReferenceImageUploader';
import { SettingsPage as SettingsPageComponent } from '../features/settings/pages/SettingsPage';
import { Badge } from '../shared/components/ui/Badge';
import { Button } from '../shared/components/ui/Button';
import { Spinner } from '../shared/components/ui/Spinner';
import { useSettingsStore } from '../shared/stores/settingsStore';
import { formatDuration } from '../shared/utils/timeFormatter';

export const Txt2ImgPage: FC = () => {
  // 提示词状态
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');

  // 当前模型
  const { currentModel, loading: loadingModel } = useCurrentModel();

  // PhotoMaker 模型列表
  const { photoMakerModels } = usePhotoMakerModels();

  // ControlNet 模型列表
  const { controlNetModels } = useControlNetModels();

  // ✅ 从全局 Store 获取默认参数和待应用参数
  const { getSetting, settings, pendingGenerationParams, updatePendingGenerationParams } = useSettingsStore();
  const defaultSampler = getSetting('generation.defaultSampler') as string || 'dpm++_2m';
  const defaultSteps = getSetting('generation.defaultSteps') as unknown as number || 20;
  const defaultCfgScale = getSetting('generation.defaultCfgScale') as unknown as number || 7;
  const defaultWidth = getSetting('generation.defaultWidth') as unknown as number || 512;
  const defaultHeight = getSetting('generation.defaultHeight') as unknown as number || 512;

  // 循环填充默认值 - 使用复用 Hook
  const circularDefaults = useCircularDefaults();

  // 错误消息
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  // 高级选项显示
  const [showAdvanced, setShowAdvanced] = useState(false);

  // 预览功能状态 - 从全局 Store 获取默认值
  const defaultPreviewEnabled = getSetting('preview.enabled') === 'true';
  const defaultPreviewInterval = Number(getSetting('preview.interval')) || 1;
  const defaultPreviewMethod = getSetting('preview.method') as string || 'proj';
  const [enablePreview, setEnablePreview] = useState(defaultPreviewEnabled);
  const [previewInterval, setPreviewInterval] = useState(defaultPreviewInterval);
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

  // PhotoMaker 状态
  const [photoMakerConfig, setPhotoMakerConfig] = useState<PhotoMakerConfig>({
    modelPath: '',
    idImagesDir: '',
    styleStrength: 1.0,
  });

  // Reference Images 状态
  const [referenceImages, setReferenceImages] = useState<ReferenceImage[]>([]);
  const [increaseRefIndex, setIncreaseRefIndex] = useState(true);
  const [disableAutoResizeRefImage, setDisableAutoResizeRefImage] = useState(false);

  // High Noise 状态
  const [highNoiseConfig, setHighNoiseConfig] = useState<HighNoiseConfig>({
    enabled: false,
    highNoiseSteps: 10,
    lowNoiseSteps: 10,
  });

  // 从 localStorage 加载草稿
  useEffect(() => {
    const savedDraft = localStorage.getItem('txt2img-draft');
    if (savedDraft) {
      try {
        const { prompt: savedPrompt, negativePrompt: savedNegativePrompt, params: savedParams } =
          JSON.parse(savedDraft);
        if (savedPrompt) {
          setPrompt(savedPrompt);
        }
        if (savedNegativePrompt) {
          setNegativePrompt(savedNegativePrompt);
        }
        // if (savedParams) setParams(savedParams);
      } catch (error) {
        console.error('加载草稿失败:', error);
      }
    }
  }, []);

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

  // ✅ 监听 Metadata 参数应用
  useEffect(() => {
    if (pendingGenerationParams && Object.keys(pendingGenerationParams).length > 0) {
      console.log('📥 [Txt2ImgPage] 收到待应用的 Metadata 参数:', pendingGenerationParams);

      // 合并新参数到现有参数
      setParams((prev) => ({
        ...prev,
        ...pendingGenerationParams,
      })); // eslint-disable-line react-hooks/set-state-in-effect

      // 清空全局状态,避免重复应用
      updatePendingGenerationParams(null);

      console.log('✅ [Txt2ImgPage] 参数已应用');
    }
  }, [pendingGenerationParams, updatePendingGenerationParams]);

  // 保存草稿到 localStorage
  useEffect(() => {
    const draft = {
      prompt,
      negativePrompt,
      params,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem('txt2img-draft', JSON.stringify(draft));
  }, [prompt, negativePrompt, params]);

  // 使用生成 Hook
  const {
    isGenerating,
    progress,
    phase,
    phaseMessage,
    timingInfo,
    error,
    images,
    generate,
    abort,
    clearError,
    clearResults,
    taskId,
    isConnected, // ✅ SSE 连接状态
  } = useGenerate({
      onComplete: (imgs) => {
        console.log('生成完成:', imgs);
      },
      onError: (err) => {
        console.error('生成错误:', err);
      },
      onProgress: (p) => {
        console.log('进度:', p);
      },
    });

  // 使用 useMemo 缓存性能优化参数，避免每次渲染都创建新对象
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
  }), [settings]);

  // 使用 useMemo 缓存性能预估参数，避免每次渲染都创建新对象
  const estimateParams = useMemo<EstimateParams | null>(() => {
    return currentModel && !isGenerating
      ? {
          mode: 'txt2img' as const,
          modelPath: currentModel.path,
          steps: params.steps,
          width: params.width,
          height: params.height,
          batchSize: params.batchSize,
          batchCount: params.batchCount,
          sampler: params.sampler,
          cfgScale: params.cfgScale,
          // 新增: LoRA 配置
          loraConfig: params.loraConfig?.map(lora => ({
            modelPath: lora.modelPath,
            weight: lora.weight,
            fileSize: (lora as any).fileSize, // 如果有的话
          })) || [],
          // 新增: ControlNet 配置
          controlNet: controlNetEnabled && controlNetModelPath ? {
            modelPath: controlNetModelPath,
            strength: controlNetStrength,
            canny: controlNetCanny,
            // 从缓存的模型列表中查找 fileSize
            fileSize: controlNetModels.find(m => m.path === controlNetModelPath)?.fileSize,
          } : undefined,
          // 新增: PhotoMaker 配置
          photoMaker: photoMakerConfig.modelPath ? {
            modelPath: photoMakerConfig.modelPath,
            idImagesDir: photoMakerConfig.idImagesDir,
            styleStrength: photoMakerConfig.styleStrength,
            fileSize: photoMakerModels.find(m => m.path === photoMakerConfig.modelPath)?.fileSize,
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
    controlNetEnabled,
    controlNetModelPath,
    controlNetStrength,
    controlNetCanny,
    controlNetImagePath,
    photoMakerConfig,
    perfOptimization,
    controlNetModels,
    photoMakerModels,
  ]);

  // 使用性能预估 Hook
  const { estimate, loading: estimating, error: estimateError, refreshEstimate, initialLoading } = usePerformanceEstimate(
    estimateParams,
    true,
    500
  );

  // 使用预览hook - 直接使用taskId
  const { previewUrl, isConnected: isPreviewConnected } = usePreview({
    enabled: enablePreview,
    taskId: taskId,
  });

  // 处理生成
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setErrorMessage('请输入提示词');
      return;
    }

    if (!currentModel) {
      setErrorMessage('请先在模型管理页面加载一个模型');
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }

    // 检查分离模型是否配置完整
    if (currentModel.architectureType === 'separated') {
      if (!currentModel.vaePath || !currentModel.llmPath) {
        setErrorMessage('该模型为分离模型，请在模型管理中配置 VAE 和 LLM 路径');
        setTimeout(() => setErrorMessage(null), 3000);
        return;
      }
    }

    // 如果启用了 PhotoMaker,检查模型类型
    if (photoMakerConfig.modelPath && photoMakerConfig.idImagesDir) {
      const isSDXL = currentModel.architectureType === 'sdxl' ||
                     currentModel.name.toLowerCase().includes('sdxl');

      if (!isSDXL) {
        setErrorMessage('PhotoMaker 仅支持 SDXL 模型,请切换模型后重试');
        setTimeout(() => setErrorMessage(null), 3000);
        return;
      }
    }

    try {
      await generate({
        prompt,
        negativePrompt,
        modelPath: currentModel.path,
        // 根据模型架构类型传递参数
        separatedArchitecture: currentModel.architectureType === 'separated',
        vaePath: currentModel.vaePath,
        llmPath: currentModel.llmPath,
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
        // PhotoMaker 参数
        photoMaker: photoMakerConfig.modelPath && photoMakerConfig.idImagesDir ? photoMakerConfig : undefined,
        // Reference Images 参数
        referenceImages: referenceImages.length > 0 ? referenceImages.map(img => ({ path: img.path, index: img.index })) : undefined,
        increaseRefIndex,
        disableAutoResizeRefImage,
        // High Noise 参数
        highNoiseConfig: highNoiseConfig.enabled ? highNoiseConfig : undefined,
      });
    } catch (err) {
      console.error('生成失败:', err);
    }
  };

  return (
    <div className="bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl p-6">
        {/* 标题 */}
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900 dark:text-gray-100">
            文生图 (Text to Image)
          </h1>
          <p className="text-gray-600 dark:text-gray-400">输入提示词，调整参数，生成 AI 图像</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 左侧：输入区域 */}
          <div className="space-y-4">
            {/* PhotoMaker 提示词助手 */}
            {photoMakerConfig.modelPath && photoMakerConfig.idImagesDir && (
              <PromptHelper
                prompt={prompt}
                onPromptChange={setPrompt}
                photoMakerEnabled={true}
              />
            )}

            {/* 正向提示词 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                正向提示词
              </label>
              <PromptEditor
                value={prompt}
                onChange={setPrompt}
                disabled={isGenerating || loadingModel}
                placeholder="描述你想生成的图像，例如：一个美丽的女孩，蓝天白云，高质量"
              />
            </div>

            {/* 负向提示词 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                负向提示词
              </label>
              <PromptEditor
                value={negativePrompt}
                onChange={setNegativePrompt}
                disabled={isGenerating || loadingModel}
                placeholder="输入不希望出现在图像中的内容，例如：低质量，模糊，畸形"
              />
            </div>

            {/* 基础参数 */}
            <BasicParamsGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating || loadingModel}
            />

            {/* 图像尺寸 */}
            <DimensionsGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating || loadingModel}
            />

            {/* 批量生成 */}
            <BatchGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating || loadingModel}
            />

            {/* LoRA 配置和预设 */}
            <LoraConfigGroup
              params={params}
              onChange={setParams}
              onPromptChange={setPrompt}
              onNegativePromptChange={setNegativePrompt}
              disabled={isGenerating || loadingModel}
            />

            {/* 量化参数 */}
            <QuantizationGroup
              params={params}
              onChange={setParams}
              disabled={isGenerating || loadingModel}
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

            {/* PhotoMaker 面板 */}
            <PhotoMakerPanel
              config={photoMakerConfig}
              onChange={setPhotoMakerConfig}
              disabled={isGenerating}
              availableModels={photoMakerModels.map((m) => ({ name: m.name, path: m.path }))}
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

            {/* Reference Images 上传器 - 仅在 Flux 模型时显示 */}
            {currentModel?.architectureType === 'flux' && (
              <ReferenceImageUploader
                images={referenceImages}
                onChange={setReferenceImages}
                increaseRefIndex={increaseRefIndex}
                disableAutoResize={disableAutoResizeRefImage}
                onIncreaseRefIndexChange={setIncreaseRefIndex}
                onDisableAutoResizeChange={setDisableAutoResizeRefImage}
                disabled={isGenerating}
              />
            )}

            {/* High Noise 双阶段采样面板 - 仅在 Flux/SD3/Wan 模型时显示 */}
            {(currentModel?.architectureType === 'flux' ||
              currentModel?.architectureType === 'sd3' ||
              currentModel?.architectureType === 'dit') && (
              <HighNoisePanel
                config={highNoiseConfig}
                onChange={setHighNoiseConfig}
                disabled={isGenerating}
              />
            )}

            {/* 生成按钮 */}
            <div className="flex gap-3">
              {!isGenerating ? (
                <Button
                  onClick={handleGenerate}
                  disabled={!prompt.trim() || !currentModel || loadingModel}
                  className="flex-1 py-3 text-lg"
                >
                  开始生成
                </Button>
              ) : (
                <Button onClick={abort} variant="danger" className="flex-1 py-3 text-lg">
                  中止生成
                </Button>
              )}
            </div>

            {/* 错误提示 */}
            {(error || errorMessage) && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">
                      生成失败
                    </h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{errorMessage || error}</p>
                  </div>
                  <button
                    onClick={() => {
                      clearError();
                      setErrorMessage(null);
                    }}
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
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">生成结果</h2>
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
                      {phaseMessage || '生成中'} {progress}%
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

              {/* 图像预览 */}
              {enablePreview && previewUrl && images.length === 0 ? (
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
                    <div className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                    <span className="text-xs font-medium text-white">
                      实时预览 {isConnected ? '已连接' : '未连接'}
                    </span>
                  </div>
                  {/* 时间统计 - 遮罩下方 */}
                  {timingInfo && Object.keys(timingInfo).length > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4 backdrop-blur-sm">
                      <div className="grid grid-cols-2 gap-2 text-xs text-white">
                        {timingInfo.modelLoadTime && (
                          <div>⏱️ 模型加载：{formatDuration(timingInfo.modelLoadTime)}</div>
                        )}
                        {timingInfo.promptProcessTime && (
                          <div>⏱️ 提示词处理：{formatDuration(timingInfo.promptProcessTime)}</div>
                        )}
                        {timingInfo.samplingTime && (
                          <div>⏱️ 采样：{formatDuration(timingInfo.samplingTime)}</div>
                        )}
                        {timingInfo.decodingTime && (
                          <div>⏱️ 解码：{formatDuration(timingInfo.decodingTime)}</div>
                        )}
                        {timingInfo.savingTime && (
                          <div>⏱️ 保存：{formatDuration(timingInfo.savingTime)}</div>
                        )}
                        {timingInfo.totalTime && (
                          <div className="col-span-2 font-semibold">🎯 总耗时：{formatDuration(timingInfo.totalTime)}</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : images.length > 0 ? (
                <div className="space-y-4">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className="aspect-square overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-700"
                    >
                      <img
                        src={img.url}
                        alt={`Generated ${img.id}`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  ))}

                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" className="flex-1">
                      下载
                    </Button>
                    <Button variant="secondary" size="sm" className="flex-1">
                      PNG Info
                    </Button>
                    <Button variant="secondary" size="sm" className="flex-1">
                      分享
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-900">
                  <div className="text-center text-gray-400 dark:text-gray-500">
                    <div className="mb-4 text-6xl">🎨</div>
                    <p className="text-lg">暂无生成结果</p>
                    <p className="mt-2 text-sm">输入提示词并点击开始生成</p>
                  </div>
                </div>
              )}

              {/* 时间统计 - 生成完成后也显示 */}
              {timingInfo && Object.keys(timingInfo).length > 0 && (
                <div className="mt-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-900">
                  <h3 className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">
                    ⏱️ 生成时间统计
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-400">
                    {timingInfo.modelLoadTime && (
                      <div>• 模型加载：{formatDuration(timingInfo.modelLoadTime)}</div>
                    )}
                    {timingInfo.promptProcessTime && (
                      <div>• 提示词处理：{formatDuration(timingInfo.promptProcessTime)}</div>
                    )}
                    {timingInfo.samplingTime && (
                      <div>• 采样：{formatDuration(timingInfo.samplingTime)}</div>
                    )}
                    {timingInfo.decodingTime && (
                      <div>• 解码：{formatDuration(timingInfo.decodingTime)}</div>
                    )}
                    {timingInfo.savingTime && (
                      <div>• 保存：{formatDuration(timingInfo.savingTime)}</div>
                    )}
                    {timingInfo.totalTime && (
                      <div className="col-span-2 mt-2 border-t border-gray-200 pt-2 font-semibold text-gray-900 dark:border-gray-700 dark:text-gray-100">
                        🎯 总耗时：{formatDuration(timingInfo.totalTime)}
                      </div>
                    )}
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

            {/* 快速提示词建议 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                提示词建议
              </h3>
              <div className="flex flex-wrap gap-2">
                {[
                  '高质量的',
                  '精细的',
                  '杰作',
                  '最佳品质',
                  '超现实主义',
                  '赛博朋克',
                  '奇幻风格',
                  '写实风格',
                ].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setPrompt((prev) => (prev ? `${prev}, ${tag}` : tag))}
                    disabled={isGenerating}
                    className="rounded-full bg-gray-100 px-3 py-1.5 text-xs transition-colors hover:bg-gray-200 disabled:opacity-50 dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// 重新导出完整实现的页面组件
export { Img2ImgPage } from './Img2ImgPage';
export { InpaintPage } from './InpaintPage';
export { UpscalePage } from './UpscalePage';

export const ModelsPage: FC = () => <ModelsPageComponent />;

export const HistoryPage: FC = () => <HistoryPageComponent />;

export const PresetsPage: FC = () => <PresetsPageComponent />;

export const QueuePage: FC = () => <QueuePageComponent />;

export const SettingsPage: FC = () => <SettingsPageComponent />;
