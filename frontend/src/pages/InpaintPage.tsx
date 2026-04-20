import { type FC, useState, useCallback, useRef, useEffect } from 'react';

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
import { MaskEditorModal } from '@shared/components/image/MaskEditorModal';
import { Badge } from '@shared/components/ui/Badge';
import { Button } from '@shared/components/ui/Button';
import { Slider } from '@shared/components/ui/Slider';
import { Spinner } from '@shared/components/ui/Spinner';
import { useSettingsStore } from '@shared/stores/settingsStore';

import { ControlNetPanel } from '../features/controlnet/components/ControlNetPanel';
import { LivePreviewControl } from '../features/generation/components/LivePreviewControl';
import { PerformanceEstimateCard } from '../features/generation/components/PerformanceEstimateCard';
import { usePerformanceEstimate } from '../features/generation/hooks/usePerformanceEstimate';
import { useControlNetModels } from '../features/models/hooks/useControlNetModels';

/**
 * 图像修复页面
 *
 * 功能：
 * - 上传原始图片
 * - 绘制蒙版选择修复区域
 * - 输入提示词描述修复内容
 * - 对蒙版区域进行局部重绘
 */
export const InpaintPage: FC = () => {
  // 图片状态
  const [inputImage, setInputImage] = useState<{ file: File; url: string } | null>(null);
  const [hasMask, setHasMask] = useState(false);  // ✅ 只存布尔值

  // ✅ 使用 useCurrentModel hook 获取当前模型（与 index.tsx 保持一致）
  const { currentModel, loading: loadingModel } = useCurrentModel();

  // ControlNet 模型列表
  const { controlNetModels } = useControlNetModels();

  console.log('Current Model:', currentModel)

  // 提示词状态
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');

  // 从全局 Store 获取默认参数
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

  // 修复强度
  const [denoisingStrength, setDenoisingStrength] = useState(0.75);

  // 蒙版模式：'separate'(分离) | 'merged'(合并)
  const [maskMode, setMaskMode] = useState<'separate' | 'merged'>('separate');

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
    mode: 'inpaint',
    enablePreview,
    onComplete: (data) => {
      console.log('[Inpaint] 任务完成:', data);
      if (data.outputImages && data.outputImages.length > 0) {
        const outputPath = data.outputImages[0].path;
        setOutputImage(`/api/v1/files/output/${outputPath.split('/').pop()}`);
      }
    },
    onError: (errorMessage) => {
      console.error('[Inpaint] 任务失败:', errorMessage);
    },
    onProgress: (p) => {
      console.log('[Inpaint] 进度更新:', p);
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

  // 性能预估
  const { estimate, loading: estimating, error: estimateError, refreshEstimate } = usePerformanceEstimate(
    currentModel && !isGenerating
      ? {
          mode: 'inpaint',
          modelPath: currentModel.path,
          steps: params.steps,
          width: params.width,
          height: params.height,
          batchSize: params.batchSize,
          batchCount: params.batchCount,
        }
      : null,
    true,
    500
  );

  // 画笔大小
  const [brushSize, setBrushSize] = useState(30);

  // 模式切换
  const [showMaskEditor, setShowMaskEditor] = useState(false);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null); // ✅ 只保存 Canvas 引用
  const previewCanvasRef = useRef<HTMLCanvasElement>(null); // ✅ 保存预览 Canvas，不要 toDataURL

  /**
   * 处理图片上传
   */
  const handleImageUpload = useCallback((file: File, url: string) => {
    setInputImage({ file, url });
    setOutputImage(null);
    setError(null);
    setHasMask(false);  // ✅ 改为 setHasMask
    // ❌ 不再自动打开编辑器，只有点击按钮才打开
    // setShowMaskEditor(true);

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
   * 清除蒙版
   */
  const clearMask = useCallback(() => {
    setHasMask(false);  // ✅ 只更新布尔值
    maskCanvasRef.current = null;  // ✅ 清除 Canvas 引用
    previewCanvasRef.current = null;  // ✅ 清除预览 Canvas 引用
  }, []);

  /**
   * 导出蒙版并上传
   */
  const exportAndUploadMask = useCallback(async (): Promise<string | null> => {
    if (!maskCanvasRef.current) {
      return null;
    }

    // ✅ 直接使用 maskCanvasRef，不要从 previewCanvas 获取
    const canvas = maskCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    // ✅ 将红色蒙版转换为黑白二值图
    // 获取 ImageData
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // 遍历每个像素，将红色蒙版转换为黑白
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];

      // 检测是否是红色（R 通道明显大于 G 和 B）
      // 或者只要有红色成分就认为是蒙版区域
      const isMaskArea = r > 200 && g < 100 && b < 100;

      if (isMaskArea || a > 0) {
        // 蒙版区域：黑色 (0, 0, 0)
        data[i] = 0;     // R
        data[i + 1] = 0; // G
        data[i + 2] = 0; // B
        data[i + 3] = 255; // Alpha 设为完全不透明
      } else {
        // 非蒙版区域：白色 (255, 255, 255)
        data[i] = 255;     // R
        data[i + 1] = 255; // G
        data[i + 2] = 255; // B
        data[i + 3] = 255; // Alpha 设为完全不透明
      }
    }

    // 将转换后的数据放回 Canvas
    ctx.putImageData(imageData, 0, 0);

    // ✅ 在真正需要时才 toDataURL
    const dataUrl = canvas.toDataURL('image/png');

    // 将 base64 转换为 blob
    const blob = await fetch(dataUrl).then(r => r.blob());

    // 上传蒙版
    return new Promise((resolve) => {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }

        const formData = new FormData();
        formData.append('file', blob, 'mask.png');

        try {
          const response = await fetch('/api/v1/files/upload', {
            method: 'POST',
            body: formData,
          });

          const data = await response.json();
          resolve(data.success ? data.data.url : null);
        } catch (err) {
          console.error('上传蒙版失败:', err);
          resolve(null);
        }
      }, 'image/png');
    });
  }, []);

  /**
   * 合并蒙版到原图（半透明红色遮罩）
   */
  const mergeMaskToImage = useCallback(async (): Promise<string | null> => {
    if (!maskCanvasRef.current || !inputImage) {
      return null;
    }

    const maskCanvas = maskCanvasRef.current;
    const maskCtx = maskCanvas.getContext('2d');
    if (!maskCtx) {
      return null;
    }

    // 创建临时canvas用于合并
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = maskCanvas.width;
    tempCanvas.height = maskCanvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) {
      return null;
    }

    // 1. 绘制原图
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = inputImage.url;

    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    tempCtx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);

    // 2. 获取蒙版数据并绘制半透明红色遮罩
    const maskImageData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    const maskData = maskImageData.data;

    // 创建遮罩层
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = tempCanvas.width;
    overlayCanvas.height = tempCanvas.height;
    const overlayCtx = overlayCanvas.getContext('2d');
    if (!overlayCtx) {
      return null;
    }

    // 遍历蒙版像素，绘制半透明红色
    for (let i = 0; i < maskData.length; i += 4) {
      const r = maskData[i];
      const g = maskData[i + 1];
      const b = maskData[i + 2];
      const a = maskData[i + 3];

      // 检测是否是红色蒙版区域（与exportAndUploadMask中的逻辑一致）
      const isMaskArea = r > 200 && g < 100 && b < 100;

      if (isMaskArea || a > 0) {
        // 蒙版区域：绘制半透明红色（rgba(255, 0, 0, 0.5)）
        overlayCtx.fillStyle = 'rgba(255, 0, 0, 0.5)';
        const x = (i / 4) % maskCanvas.width;
        const y = Math.floor((i / 4) / maskCanvas.width);
        overlayCtx.fillRect(x, y, 1, 1);
      }
    }

    // 3. 将遮罩层叠加到原图上
    tempCtx.drawImage(overlayCanvas, 0, 0);

    // 4. 导出为base64
    const dataUrl = tempCanvas.toDataURL('image/png');

    // 5. 上传合并后的图片
    const blob = await fetch(dataUrl).then(r => r.blob());
    const formData = new FormData();
    formData.append('file', blob, 'merged_input.png');

    try {
      const response = await fetch('/api/v1/files/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (data.success) {
        return data.data.url;
      }
      return null;
    } catch (error) {
      console.error('Failed to upload merged image:', error);
      return null;
    }
  }, [inputImage]);

  /**
   * 处理作为新的原图
   */
  const handleUseAsNewInput = useCallback(async () => {
    if (!outputImage) {
      return;
    }

    try {
      // 1. 获取输出图片的 blob
      const imageUrl = outputImage.startsWith('/api')
        ? outputImage
        : `/api/v1/files/output/${outputImage.split('/').pop()}`;

      const response = await fetch(imageUrl);
      const blob = await response.blob();

      // 2. 创建 File 对象
      const fileName = `inpaint_result_${Date.now()}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      // 3. 上传到 uploads 目录
      const formData = new FormData();
      formData.append('file', file, fileName);

      const uploadResponse = await fetch('/api/v1/files/upload', {
        method: 'POST',
        body: formData,
      });

      const uploadResult = await uploadResponse.json();

      if (!uploadResult.success) {
        throw new Error(uploadResult.error || '上传失败');
      }

      // 4. 设置左侧参考图为上传后的图片 URL
      setInputImage({ file, url: uploadResult.data.url });

      // 5. 清空输出和蒙版
      setOutputImage(null);
      setHasMask(false);

      console.log('[InpaintPage] 已将修复结果设置为新的原图:', uploadResult.data.url);
    } catch (err) {
      console.error('[InpaintPage] 作为新的原图失败:', err);
      setError('设置为新原图失败：' + (err instanceof Error ? err.message : '未知错误'));
    }
  }, [outputImage]);

  /**
   * 处理生成
   */
  const handleGenerate = useCallback(async () => {
    if (!inputImage) {
      alert('请先上传图片');
      return;
    }

    if (!hasMask) {  // ✅ 改为 hasMask
      alert('请绘制蒙版选择修复区域');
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

      let inputImagePath = inputImage.url;
      let maskImagePath: string | undefined;

      if (maskMode === 'merged') {
        // 合并模式：将蒙版叠加到原图
        const mergedImageUrl = await mergeMaskToImage();
        if (!mergedImageUrl) {
          throw new Error('蒙版合并失败');
        }
        inputImagePath = mergedImageUrl;
        // 不设置 maskImagePath
      } else {
        // 分离模式：分别上传原图和蒙版
        maskImagePath = await exportAndUploadMask();
        if (!maskImagePath) {
          throw new Error('蒙版导出失败');
        }
      }

      const response = await fetch('/api/v1/generate/inpaint', {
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
          inputImagePath,  // 可能是原图或合并后的图
          maskImagePath,   // 分离模式下有值，合并模式下为undefined
          denoisingStrength,
          enablePreview,  // 预览开关
          previewInterval,  // 预览间隔
          previewMethod,  // 预览方法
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
      console.log('[Inpaint] 任务已创建:', newTaskId);

      // ✅ 使用 startTask 设置任务 ID，会自动保存到全局 Store
      startTask(newTaskId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '生成失败';
      console.error('[Inpaint] 生成错误:', errorMessage);
      alert(errorMessage);
    }
  }, [inputImage, hasMask, prompt, negativePrompt, denoisingStrength, params, currentModel, maskMode, enablePreview, previewInterval, previewMethod, taesdPreviewOnly, previewNoisy, controlNetEnabled, controlNetModelPath, controlNetImagePath, controlNetStrength, controlNetCanny, mergeMaskToImage, exportAndUploadMask, startTask]);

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
            图像修复 (Inpainting)
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            涂抹需要修复的区域，输入提示词描述修复内容，AI 将智能填充蒙版区域
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 左侧：输入区域 */}
          <div className="space-y-4">
            {/* 图片上传 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                原始图片
              </label>
              {inputImage ? (
                <div className="relative">
                  {/* 底层：原图 */}
                  <img
                    src={inputImage.url}
                    alt="Input"
                    className="max-h-96 w-full object-contain"
                  />

                  {/* 上层：蒙版预览（如果有）*/}
                  <canvas
                    ref={previewCanvasRef}
                    className="absolute inset-0 max-h-96 w-full object-contain pointer-events-none"
                    style={{
                      zIndex: 1,
                      display: hasMask ? 'block' : 'none'
                    }}
                  />

                  {/* 编辑按钮 */}
                  <button
                    onClick={() => setShowMaskEditor(true)}
                    className="absolute right-2 top-2 rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700"
                    style={{ pointerEvents: 'auto', zIndex: 10 }}
                  >
                    编辑蒙版
                  </button>

                  {/* 移除按钮 */}
                  <button
                    onClick={() => {
                      setInputImage(null);
                      setHasMask(false);
                      previewCanvasRef.current = null;  // ✅ 清除预览 Canvas 引用
                      setShowMaskEditor(false);
                    }}
                    className="absolute right-2 -top-8 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                    title="移除图片"
                    style={{ zIndex: 10 }}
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

            {/* 蒙版状态显示 */}
            {hasMask && (  // ✅ 改为 hasMask
              <div className="rounded-lg bg-green-50 p-3 dark:bg-green-900/20">
                <div className="flex items-center gap-2 text-sm text-green-800 dark:text-green-200">
                  <span>✓</span>
                  <span>蒙版已绘制，可以开始生成</span>
                </div>
              </div>
            )}

            {/* 提示词编辑器 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                正向提示词（描述修复后的内容）
              </label>
              <PromptEditor
                value={prompt}
                onChange={setPrompt}
                disabled={isGenerating}
                placeholder="例如：蓝天白云，干净的墙面，完整的物体"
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
                placeholder="不希望出现的内容，例如：瑕疵，污渍，破损"
              />
            </div>

            {/* 修复强度 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                修复强度：{(denoisingStrength * 100).toFixed(0)}%
              </label>
              <Slider
                value={denoisingStrength}
                onChange={setDenoisingStrength}
                min={0.1}
                max={1.0}
                step={0.05}
              />
              <div className="mt-2 flex justify-between text-xs text-gray-500">
                <span>保守</span>
                <span>激进</span>
              </div>
            </div>

            {/* 蒙版模式选择 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  蒙版模式
                </label>
                <select
                  value={maskMode}
                  onChange={(e) => setMaskMode(e.target.value as 'separate' | 'merged')}
                  disabled={isGenerating || loadingModel}
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
                >
                  <option value="separate">分离模式（传mask参数）</option>
                  <option value="merged">合并模式（蒙版叠加到原图）</option>
                </select>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {maskMode === 'separate'
                    ? '分别上传原图和蒙版图，适用于支持mask的模型'
                    : '将红色蒙版叠加到原图上，适用于不支持mask的模型'}
                </p>
              </div>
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
                  disabled={!inputImage || !hasMask || !prompt.trim() || !currentModel || loadingModel}  // ✅ 改为 hasMask
                  className="flex-1 py-3 text-lg"
                >
                  开始修复
                </Button>
              ) : (
                <Button onClick={handleAbort} variant="danger" className="flex-1 py-3 text-lg">
                  中止修复
                </Button>
              )}
            </div>

            {/* 错误提示 */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">
                      修复失败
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
                  修复结果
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
                      className="h-2 rounded-full bg-green-500 transition-all duration-300"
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

              {/* 结果展示 */}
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
                      alt="Inpaint result"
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
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={handleUseAsNewInput}
                    >
                      作为新的原图
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-900">
                  <div className="text-center text-gray-400 dark:text-gray-500">
                    <div className="mb-4 text-6xl">🖌️</div>
                    <p className="text-lg">暂无修复结果</p>
                    <p className="mt-2 text-sm">绘制蒙版并点击开始修复</p>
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
              />
            )}

            {/* 使用说明 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                使用指南
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <li className="flex items-start">
                  <span className="mr-2 text-green-500">•</span>
                  <span>用画笔涂抹需要修复或替换的区域</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-green-500">•</span>
                  <span>红色半透明区域表示将被 AI 重绘的部分</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-green-500">•</span>
                  <span>提示词描述你希望修复后呈现的效果</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-green-500">•</span>
                  <span>修复强度越高，AI 发挥空间越大</span>
                </li>
              </ul>
            </div>

            {/* 应用场景 */}
            <div className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                应用场景
              </h3>
              <div className="flex flex-wrap gap-2">
                {[
                  '移除水印',
                  '修复老照片',
                  '替换物体',
                  '添加元素',
                  '修饰人像',
                  '清理杂物',
                ].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-green-100 px-3 py-1.5 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 蒙版编辑器弹窗 */}
      <MaskEditorModal
        visible={showMaskEditor}
        imageUrl={inputImage?.url || ''}
        maskData={maskCanvasRef.current || undefined}  // ✅ 直接传递 Canvas 引用
        brushSize={brushSize}
        disabled={isGenerating}
        onClose={() => setShowMaskEditor(false)}
        onConfirm={(offscreenCanvas) => {
          // ✅ 直接保存 Canvas 引用，不要获取 ImageData
          maskCanvasRef.current = offscreenCanvas;

          // ✅ 在现有的 previewCanvasRef 上绘制预览
          const previewCanvas = previewCanvasRef.current;
          if (!previewCanvas) {
            return;
          }

          previewCanvas.width = offscreenCanvas.width;
          previewCanvas.height = offscreenCanvas.height;
          previewCanvas.style.opacity = '0.5';
          const ctx = previewCanvas.getContext('2d');

          ctx.drawImage(offscreenCanvas, 0, 0);

          setHasMask(true);
          setShowMaskEditor(false);
        }}
      />
    </div>
  );
};

export default InpaintPage;
