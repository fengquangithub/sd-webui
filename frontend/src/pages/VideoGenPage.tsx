import { type FC, useState, useEffect } from 'react';

import {
  ParameterPanel,
  type GenerationParams,
} from '../features/generation/components/ParameterPanel';
import PerformanceEstimateCard from '../features/generation/components/PerformanceEstimateCard';
import { PromptEditor } from '../features/generation/components/PromptEditor';
import { useCircularDefaults } from '../features/generation/hooks/useCircularDefaults';
import { usePerformanceEstimate } from '../features/generation/hooks/usePerformanceEstimate';
import { HighNoisePanel, type HighNoiseConfig } from '../features/highnoise/components/HighNoisePanel';
import { useCurrentModel } from '../features/models/hooks/useCurrentModel';
import { FrameGallery } from '../features/video/components/FrameGallery';
import { VideoParameterPanel } from '../features/video/components/VideoParameterPanel';
import { VideoPlayer } from '../features/video/components/VideoPlayer';
import { useVideoGenerate } from '../features/video/hooks/useVideoGenerate';
import { checkVideoModelConfig, getVideoModelUnsupportedMessage, isVideoModel } from '../features/video/utils/modelCheck';
import { Badge } from '../shared/components/ui/Badge';
import { Button } from '../shared/components/ui/Button';
import { ProgressBar } from '../shared/components/ui/ProgressBar';
import { Spinner } from '../shared/components/ui/Spinner';
import { useSettingsStore } from '../shared/stores/settingsStore';

export const VideoGenPage: FC = () => {
  // 提示词状态
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');

  // 当前模型
  const { currentModel, loading: loadingModel } = useCurrentModel();

  // 检测是否为 Wan2.2 系列模型（双引擎架构）
  const isWan22Model = currentModel?.name?.toLowerCase().includes('wan') &&
                       (currentModel.name.toLowerCase().includes('2.2') ||
                        currentModel.name.toLowerCase().includes('22'));

  // High Noise 配置状态
  const [highNoiseConfig, setHighNoiseConfig] = useState<HighNoiseConfig>({
    enabled: false,
    highNoiseSteps: 10,
    lowNoiseSteps: 10,
    highNoiseSeed: undefined,
  });

  // ✅ 从全局 Store 获取默认参数
  const { getSetting } = useSettingsStore();
  const defaultSampler = (getSetting('generation.defaultSampler') as string) || 'dpm++_2m';
  const defaultSteps = (getSetting('generation.defaultSteps') as unknown as number) || 20;
  const defaultCfgScale = (getSetting('generation.defaultCfgScale') as unknown as number) || 7;
  const defaultWidth = (getSetting('generation.defaultWidth') as unknown as number) || 512;
  const defaultHeight = (getSetting('generation.defaultHeight') as unknown as number) || 512;

  // 循环填充默认值 - 使用复用 Hook
  const circularDefaults = useCircularDefaults();

  // 错误消息
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 基础参数状态 - 从全局 Store 读取默认值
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

  // 视频专属参数
  const [videoFrames, setVideoFrames] = useState(24);
  const [fps, setFps] = useState(24);
  const [endImagePath, setEndImagePath] = useState('');
  const [controlVideoPath, setControlVideoPath] = useState('');

  // 检查模型是否支持视频生成
  const isSupportedVideoModel = isVideoModel(currentModel);
  const unsupportedMessage = getVideoModelUnsupportedMessage(currentModel);
  const configErrorMessage = checkVideoModelConfig(currentModel);

  // 使用性能预估 Hook
  const estimateParams = currentModel && isSupportedVideoModel ? {
    mode: 'video' as const,
    modelPath: currentModel.path,
    steps: params.steps,
    width: params.width,
    height: params.height,
    batchSize: params.batchSize,
    batchCount: params.batchCount,
    videoFrames,
    fps,
    vaePath: currentModel.vaePath,
    llmPath: currentModel.llmPath,
    separatedArchitecture: currentModel.architectureType === 'separated',
  } : null;

  const { estimate, loading: estimating, error: estimateError, refreshEstimate } = usePerformanceEstimate(
    estimateParams,
    true,
    500
  );

  // 使用视频生成 Hook
  const {
    isGenerating,
    progress,
    phase,
    phaseMessage,
    error,
    taskId,
    isConnected,
    videoOutput,
    generate,
    abort,
    clearError,
  } = useVideoGenerate();

  // 保存草稿到 localStorage
  useEffect(() => {
    const draft = {
      prompt,
      negativePrompt,
      params,
      videoFrames,
      fps,
      endImagePath,
      controlVideoPath,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem('video-gen-draft', JSON.stringify(draft));
  }, [prompt, negativePrompt, params, videoFrames, fps, endImagePath, controlVideoPath]);

  // 从 localStorage 加载草稿
  useEffect(() => {
    const savedDraft = localStorage.getItem('video-gen-draft');
    if (savedDraft) {
      try {
        const {
          prompt: savedPrompt,
          negativePrompt: savedNegativePrompt,
          params: savedParams,
          videoFrames: savedVideoFrames,
          fps: savedFps,
          endImagePath: savedEndImagePath,
          controlVideoPath: savedControlVideoPath,
        } = JSON.parse(savedDraft);
        if (savedPrompt) setPrompt(savedPrompt);
        if (savedNegativePrompt) setNegativePrompt(savedNegativePrompt);
        if (savedParams) setParams(savedParams);
        if (savedVideoFrames) setVideoFrames(savedVideoFrames);
        if (savedFps) setFps(savedFps);
        if (savedEndImagePath) setEndImagePath(savedEndImagePath);
        if (savedControlVideoPath) setControlVideoPath(savedControlVideoPath);
      } catch (error) {
        console.error('加载草稿失败:', error);
      }
    }
  }, []);

  // 处理生成
  const handleGenerate = async () => {
    setErrorMessage(null);

    if (!prompt.trim()) {
      setErrorMessage('请输入提示词');
      return;
    }

    if (!currentModel) {
      setErrorMessage('请先选择模型');
      return;
    }

    // 检查模型是否支持视频生成
    if (!isSupportedVideoModel) {
      setErrorMessage(unsupportedMessage || '当前模型不支持视频生成');
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }

    // 检查分离模型是否配置完整
    if (configErrorMessage) {
      setErrorMessage(configErrorMessage);
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }

    try {
      await generate({
        prompt,
        negativePrompt,
        modelPath: currentModel.path,
        separatedArchitecture: currentModel.architectureType === 'separated',
        vaePath: currentModel.vaePath,
        llmPath: currentModel.llmPath,
        ...params,
        videoFrames,
        fps,
        endImagePath: endImagePath || undefined,
        controlVideoPath: controlVideoPath || undefined,
        // High Noise 参数
        highNoiseConfig: isWan22Model && highNoiseConfig.enabled ? {
          enabled: true,
          highNoiseSteps: highNoiseConfig.highNoiseSteps,
          lowNoiseSteps: highNoiseConfig.lowNoiseSteps,
          highNoiseSeed: highNoiseConfig.highNoiseSeed,
        } : undefined,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '视频生成失败';
      setErrorMessage(errorMessage);
    }
  };

  // 处理取消
  const handleCancel = () => {
    abort();
    setErrorMessage(null);
  };

  // 获取视频URL
  const getVideoUrl = () => {
    if (!videoOutput?.outputVideoPath) {
      return '';
    }
    const fileName = videoOutput.outputVideoPath.split('/').pop() || '';
    return `/api/v1/files/output/${fileName}`;
  };

  // 获取帧序列URLs
  const getFrameUrls = () => {
    if (!videoOutput?.framePaths) {
      return [];
    }
    return videoOutput.framePaths.map((path, index) => {
      const fileName = path.split('/').pop() || '';
      return {
        id: `frame_${index}`,
        url: `/api/v1/files/output/${fileName}`,
        index,
      };
    });
  };

  return (
    <div className="bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl p-6">
        {/* 标题 */}
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900 dark:text-gray-100">
            视频生成 (Video Generation)
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            输入提示词，配置视频参数，生成 AI 视频
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 左侧：输入区域 */}
          <div className="space-y-4">
            {/* 正向提示词 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                正向提示词
              </label>
              <PromptEditor
                value={prompt}
                onChange={setPrompt}
                disabled={isGenerating || loadingModel}
                placeholder="描述你想生成的视频内容，例如：一个美丽的女孩在花园中漫步"
              />
            </div>

            {/* 负向提示词 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                负向提示词
              </label>
              <textarea
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                disabled={isGenerating || loadingModel}
                placeholder="不想要的内容，例如：模糊、低质量、变形"
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700"
              />
            </div>

            {/* 视频参数面板 */}
            <VideoParameterPanel
              videoFrames={videoFrames}
              fps={fps}
              endImagePath={endImagePath}
              controlVideoPath={controlVideoPath}
              onVideoFramesChange={setVideoFrames}
              onFpsChange={setFps}
              onEndImagePathChange={setEndImagePath}
              onControlVideoPathChange={setControlVideoPath}
            />

            {/* High Noise 双阶段采样面板 - 视频生成页面始终显示 */}
            <HighNoisePanel
              config={highNoiseConfig}
              onChange={setHighNoiseConfig}
              disabled={isGenerating}
              isSupported={isWan22Model}
            />

            {/* 基础参数面板 */}
            <ParameterPanel
              params={params}
              onChange={setParams}
              disabled={isGenerating || loadingModel || !isSupportedVideoModel}
              showHighNoise={false}
              currentModel={currentModel ? { name: currentModel.name, architectureType: currentModel.architectureType } : undefined}
            />

            {/* 性能预估卡片 */}
            {!isGenerating && isSupportedVideoModel && currentModel && (
              <PerformanceEstimateCard
                estimate={estimate}
                loading={estimating}
                error={estimateError}
                onRefresh={refreshEstimate}
              />
            )}

            {/* 生成按钮 */}
            <div className="space-y-2">
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || loadingModel || !currentModel || !isSupportedVideoModel}
                className="w-full"
                variant="primary"
                size="lg"
              >
                {isGenerating ? (
                  <>
                    <Spinner size="sm" />
                    生成中... {progress}%
                  </>
                ) : (
                  '生成视频'
                )}
              </Button>

              {isGenerating && (
                <Button onClick={handleCancel} className="w-full" variant="secondary">
                  中止生成
                </Button>
              )}
            </div>

            {/* 错误提示 */}
            {errorMessage && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-700 dark:bg-red-900/20 dark:text-red-400">
                {errorMessage}
              </div>
            )}

            {/* 任务信息 */}
            {taskId && (
              <div className="space-y-2">
                <Badge variant="info" className="w-full justify-center">
                  任务 ID: {taskId.slice(0, 12)}...
                </Badge>
                {!isConnected && isGenerating && (
                  <Badge variant="warning" className="w-full justify-center">
                    SSE 连接断开，正在重新连接...
                  </Badge>
                )}
              </div>
            )}
          </div>

          {/* 右侧：输出区域 */}
          <div className="space-y-4">
            {/* 标题栏 */}
            <div className="flex items-center justify-between rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                生成结果
              </h2>
              {isGenerating && (
                <Badge variant="info">生成中</Badge>
              )}
              {videoOutput && videoOutput.status === 'completed' && (
                <Badge variant="success">已完成</Badge>
              )}
            </div>

            {/* 进度条 */}
            {isGenerating && (
              <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
                <ProgressBar value={progress} label={`生成进度: ${progress}%`} />
                {phaseMessage && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{phaseMessage}</p>
                )}
              </div>
            )}

            {/* 内容区 */}
            <div className="min-h-[400px] rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              {!videoOutput && !isGenerating && !isSupportedVideoModel && currentModel && (
                /* EmptyState: 模型不支持 */
                <div className="flex h-[400px] flex-col items-center justify-center text-gray-500 dark:text-gray-400">
                  <div className="mb-4 text-8xl">⚠️</div>
                  <p className="text-lg font-medium text-orange-600 dark:text-orange-400">当前模型不支持视频生成</p>
                  <p className="mt-2 max-w-md text-center text-sm">{unsupportedMessage}</p>
                  <p className="mt-4 text-xs text-gray-400">请在模型管理页面选择 Wan 系列或其他视频生成模型</p>
                </div>
              )}

              {!videoOutput && !isGenerating && isSupportedVideoModel && (
                /* EmptyState: 未生成 */
                <div className="flex h-[400px] flex-col items-center justify-center text-gray-500 dark:text-gray-400">
                  <div className="mb-4 text-8xl">🎬</div>
                  <p className="text-lg font-medium">暂无视频</p>
                  <p className="mt-2 text-sm">配置参数后点击"生成视频"开始创作</p>
                </div>
              )}

              {isGenerating && !videoOutput && (
                /* PreviewState: 生成中（暂无实时预览） */
                <div className="flex h-[400px] flex-col items-center justify-center text-gray-500 dark:text-gray-400">
                  <Spinner size="lg" />
                  <p className="mt-4 text-lg font-medium">正在生成视频...</p>
                  <p className="mt-2 text-sm">这可能需要几分钟时间</p>
                </div>
              )}

              {videoOutput && videoOutput.status === 'completed' && (
                /* 完成状态 */
                <div className="space-y-4">
                  {/* 如果有视频文件，显示播放器 */}
                  {videoOutput.outputVideoPath && (
                    <div>
                      <h3 className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">
                        生成的视频
                      </h3>
                      <VideoPlayer
                        videoUrl={getVideoUrl()}
                        posterUrl={
                          videoOutput.framePaths && videoOutput.framePaths.length > 0
                            ? `/api/v1/files/output/${videoOutput.framePaths[0].split('/').pop()}`
                            : undefined
                        }
                      />
                    </div>
                  )}

                  {/* 如果有帧序列，显示画廊 */}
                  {videoOutput.framePaths && videoOutput.framePaths.length > 0 && (
                    <div>
                      <h3 className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">
                        帧序列 ({videoOutput.framePaths.length} 帧)
                      </h3>
                      <FrameGallery frames={getFrameUrls()} />
                    </div>
                  )}

                  {/* 生成时间 */}
                  {videoOutput.generationTime && (
                    <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600 dark:bg-gray-900 dark:text-gray-400">
                      生成耗时: {(videoOutput.generationTime / 1000).toFixed(1)} 秒
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
