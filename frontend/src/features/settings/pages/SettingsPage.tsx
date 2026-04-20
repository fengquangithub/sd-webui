import { type FC, useState, useEffect } from 'react';

import { Switch } from '@/shared/components/ui/Switch';
import { useSettingsStore } from '@/shared/stores/settingsStore';
import { useTheme } from '@hooks/useTheme';

import { useSettings } from '../hooks/useSettings';

// 扩展 HTMLInputElement 以支持 webkitdirectory 属性
declare module 'react' {
  interface InputHTMLAttributes<T> extends HTMLAttributes<T> {
    webkitdirectory?: string;
  }
}

/**
 * 设置页面 - 系统配置管理
 */
export const SettingsPage: FC = () => {
  const { setTheme } = useTheme();
  const [isSaving, setIsSaving] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // ✅ 从全局 Zustand Store 加载设置
  const { settings: globalSettings, loadSettings, loaded, updateSettings } = useSettingsStore();

  // 表单状态 - 初始值从全局 Store 加载
  const getInitialSettings = () => {
    // 优先从全局 Store 加载
    if (loaded && globalSettings) {
      return {
        modelDir: globalSettings['paths.modelDir'] || './models',
        outputDir: globalSettings['paths.outputDir'] || './data/outputs',
        sdCppPath: globalSettings['paths.sdCppPath'] || '',
        vaeModelDir: globalSettings['paths.vaeModelDir'] || '',
        taeModelDir: globalSettings['paths.taeModelDir'] || '',
        loraDir: globalSettings['paths.loraDir'] || './loras',
        upscaleModelDir: globalSettings['paths.upscaleModelDir'] || './upscale-models',
        textEncoderDir: globalSettings['paths.textEncoderDir'] || './text_encoder',
        controlnetDir: globalSettings['paths.controlnetDir'] || './controlnet',
        photoMakerDir: globalSettings['paths.photoMakerDir'] || './photo-maker-models',
        threads: Number(globalSettings['performance.threads']) || 4,
        maxMemory: Number(globalSettings['performance.maxMemory']) || 8192,
        batchSize: Number(globalSettings['performance.defaultBatchSize']) || 1,
        theme: globalSettings['ui.theme'] || 'system',
        language: globalSettings['ui.language'] || 'zh-CN',
        defaultMode: globalSettings['ui.defaultMode'] || 'txt2img',
        sampler: globalSettings['generation.defaultSampler'] || 'euler_a',
        scheduler: globalSettings['generation.defaultScheduler'] || '',
        steps: Number(globalSettings['generation.defaultSteps']) || 20,
        cfgScale: Number(globalSettings['generation.defaultCfgScale']) || 7.5,
        width: Number(globalSettings['generation.defaultWidth']) || 512,
        height: Number(globalSettings['generation.defaultHeight']) || 512,
        selectedModel: globalSettings['model.selectedModel'] || '',
        previewEnabled: globalSettings['preview.enabled'] === 'true' || false,
        previewMethod: globalSettings['preview.method'] || 'proj',
        previewInterval: Number(globalSettings['preview.interval']) || 1,
        previewPath: globalSettings['preview.path'] || '',
        previewTaesdOnly: globalSettings['preview.taesdPreviewOnly'] === 'true' || false,
        previewNoisy: globalSettings['preview.previewNoisy'] === 'true' || false,
      };
    }

    // 默认值
    return {
      modelDir: './models',
      outputDir: './data/outputs',
      sdCppPath: '',
      vaeModelDir: '',
      taeModelDir: '',
      loraDir: './loras',
      upscaleModelDir: './upscale-models',
      textEncoderDir: './text_encoder',
      controlnetDir: './controlnet',
      photoMakerDir: './photo-maker-models',
      threads: 4,
      maxMemory: 8192,
      batchSize: 1,
      theme: 'system',
      language: 'zh-CN',
      defaultMode: 'txt2img',
      sampler: 'euler_a',
      scheduler: '',
      steps: 20,
      cfgScale: 7.5,
      width: 512,
      height: 512,
      selectedModel: '',
      previewEnabled: false, // 预览功能默认关闭
      previewMethod: 'proj', // 预览方法默认为 proj
      previewInterval: 1, // 预览间隔默认为1步
      previewPath: '', // 预览路径默认为空（使用输出目录）
      previewTaesdOnly: false, // TAESD Preview Only 默认关闭
      previewNoisy: false, // Preview Noisy 默认关闭
    };
  };

  const [settings, setSettings] = useState(getInitialSettings);

  // 性能优化设置状态
  const [performanceOptimization, setPerformanceOptimization] = useState({
    offloadToCpu: false,
    mmap: true,
    fa: false,
    autoRecommend: true,
    clipOnCpu: false,
    vaeOnCpu: false,
    controlNetCpu: false,
    vaeTiling: false,
    vaeTileSize: '512',
    vaeRelativeTileSize: false,
    vaeTileOverlap: 64,
    cacheMode: 'disabled' as 'disabled' | 'easycache' | 'ucache' | 'dbcache' | 'taylorseer' | 'cache-dit' | 'spectrum',
    cacheOption: '',
    scmMask: '',
    scmPolicy: '',
    circular: false,
    circularX: false,
    circularY: false,
    diffusionFa: false,
    diffusionConvDirect: false,
    vaeConvDirect: false,
    forceSdxlVaeConvScale: false,
  });

  // 页面加载时从全局 Store 同步设置
  useEffect(() => {
    if (loaded && globalSettings) {
      const syncedSettings = {
        ...settings,
        modelDir: globalSettings['paths.modelDir'] || settings.modelDir,
        outputDir: globalSettings['paths.outputDir'] || settings.outputDir,
        sdCppPath: globalSettings['paths.sdCppPath'] || settings.sdCppPath,
        vaeModelDir: globalSettings['paths.vaeModelDir'] || settings.vaeModelDir,
        loraDir: globalSettings['paths.loraDir'] || settings.loraDir,
        upscaleModelDir: globalSettings['paths.upscaleModelDir'] || settings.upscaleModelDir,
        textEncoderDir: globalSettings['paths.textEncoderDir'] || settings.textEncoderDir,
        controlnetDir: globalSettings['paths.controlnetDir'] || settings.controlnetDir,
        photoMakerDir: globalSettings['paths.photoMakerDir'] || settings.photoMakerDir,
        threads: Number(globalSettings['performance.threads']) || settings.threads,
        maxMemory: Number(globalSettings['performance.maxMemory']) || settings.maxMemory,
        batchSize: Number(globalSettings['performance.defaultBatchSize']) || settings.batchSize,
        theme: globalSettings['ui.theme'] || settings.theme,
        language: globalSettings['ui.language'] || settings.language,
        defaultMode: globalSettings['ui.defaultMode'] || settings.defaultMode,
        sampler: globalSettings['generation.defaultSampler'] || settings.sampler,
        steps: Number(globalSettings['generation.defaultSteps']) || settings.steps,
        cfgScale: Number(globalSettings['generation.defaultCfgScale']) || settings.cfgScale,
        width: Number(globalSettings['generation.defaultWidth']) || settings.width,
        height: Number(globalSettings['generation.defaultHeight']) || settings.height,
        selectedModel: globalSettings['model.selectedModel'] || settings.selectedModel,
        previewEnabled: globalSettings['preview.enabled'] === 'true' || false,
        previewMethod: globalSettings['preview.method'] || 'proj',
        previewInterval: Number(globalSettings['preview.interval']) || 1,
        previewPath: globalSettings['preview.path'] || '',
        previewTaesdOnly: globalSettings['preview.taesdPreviewOnly'] === 'true' || false,
        previewNoisy: globalSettings['preview.previewNoisy'] === 'true' || false,
      };

      setSettings(syncedSettings);

      // 同步性能优化设置
      setPerformanceOptimization({
        offloadToCpu: globalSettings['performanceOptimization.offloadToCpu'] === 'true' || false,
        mmap: globalSettings['performanceOptimization.mmap'] !== 'false', // 默认true
        fa: globalSettings['performanceOptimization.fa'] === 'true' || false,
        autoRecommend: globalSettings['performanceOptimization.autoRecommend'] !== 'false', // 默认true
        clipOnCpu: globalSettings['performanceOptimization.clipOnCpu'] === 'true' || false,
        vaeOnCpu: globalSettings['performanceOptimization.vaeOnCpu'] === 'true' || false,
        controlNetCpu: globalSettings['performanceOptimization.controlNetCpu'] === 'true' || false,
        vaeTiling: globalSettings['performanceOptimization.vaeTiling'] === 'true' || false,
        vaeTileSize: globalSettings['performanceOptimization.vaeTileSize'] || '512',
        vaeRelativeTileSize: globalSettings['performanceOptimization.vaeRelativeTileSize'] === 'true' || false,
        vaeTileOverlap: Number(globalSettings['performanceOptimization.vaeTileOverlap']) || 64,
        cacheMode: (globalSettings['performanceOptimization.cacheMode'] as 'disabled' | 'easycache' | 'ucache' | 'dbcache' | 'taylorseer' | 'cache-dit' | 'spectrum') || 'disabled',
        cacheOption: globalSettings['performanceOptimization.cacheOption'] || '',
        scmMask: globalSettings['performanceOptimization.scmMask'] || '',
        scmPolicy: globalSettings['performanceOptimization.scmPolicy'] || '',
        circular: globalSettings['performanceOptimization.circular'] === 'true' || false,
        circularX: globalSettings['performanceOptimization.circularX'] === 'true' || false,
        circularY: globalSettings['performanceOptimization.circularY'] === 'true' || false,
        diffusionFa: globalSettings['performanceOptimization.diffusionFa'] === 'true' || false,
        diffusionConvDirect: globalSettings['performanceOptimization.diffusionConvDirect'] === 'true' || false,
        vaeConvDirect: globalSettings['performanceOptimization.vaeConvDirect'] === 'true' || false,
        forceSdxlVaeConvScale: globalSettings['performanceOptimization.forceSdxlVaeConvScale'] === 'true' || false,
      });

      console.log('[SettingsPage] 设置已从全局 Store 同步');
    }
  }, [loaded, globalSettings]);

  // 使用自定义 Hook 管理模型扫描和设置保存
  const {
    availableModels,
    loadingModels,
    errorModels,
    scanModelDirectory: scanModels,
    saving: hookSaving,
    saveSettings: hookSaveSettings,
  } = useSettings();

  // 合并 saving 状态
  const saving = isSaving || hookSaving;

  // 显示提示
  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // 处理文件/文件夹选择 - 返回事件处理器
  const handleFileSelect = (field: keyof typeof settings) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) {
      return;
    }

    // 对于目录选择，获取文件夹的相对路径
    const isDirectory = String(field).endsWith('Dir') || field === 'modelDir';
    let relativePath: string;

    if (isDirectory && files[0].webkitRelativePath) {
      // 从 webkitRelativePath 提取根目录路径（去掉文件名）
      // 例如："models/stable-diffusion/xxx.gguf" -> "models/stable-diffusion"
      const parts = files[0].webkitRelativePath.split('/');
      relativePath = parts.slice(0, -1).join('/');
    } else {
      // 文件选择，使用完整路径
      relativePath = files[0].webkitRelativePath || files[0].name;
    }

    // 更新设置
    setSettings(prev => ({
      ...prev,
      [field]: relativePath,
    }));

    const fieldName = {
      modelDir: '模型目录',
      outputDir: '输出目录',
      sdCppPath: 'SD-CPP 路径',
      vaeModelDir: 'VAE 模型目录',
      loraDir: 'LoRA 目录',
      textEncoderDir: 'TextEncoder 目录',
    }[field] || field;

    showNotification(`${fieldName} 已更新`, 'success');

    // 如果是模型目录，选择后自动扫描
    if (field === 'modelDir') {
      await scanCurrentDirectory('modelDir');
    }
  };

  // 扫描当前输入的目录路径
  const scanCurrentDirectory = async (field: keyof typeof settings) => {
    const dirPath = settings[field];
    if (!dirPath) {
      showNotification('请先输入目录路径', 'error');
      return;
    }

    try {
      if (field === 'modelDir') {
        await scanModels(dirPath as string);
        showNotification(`扫描到 ${String(availableModels.length)} 个模型文件`, 'success');
      }
    } catch (error) {
      console.error('扫描失败:', error);
    }
  };

  // 处理输入变化
  const handleInputChange = (field: keyof typeof settings) => async (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setSettings(prev => ({ ...prev, [field]: value }));

    // 当模型目录改变时，扫描该目录
    if (field === 'modelDir' && value) {
      try {
        await scanModels(value);
      } catch (error) {
        console.error('Failed to scan model directory:', error);
        // 错误已在 Hook 中处理
      }
    }
  };

  // 表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      // 应用到主题
      if (settings.theme !== 'system') {
        setTheme(settings.theme as 'light' | 'dark');
      }

      // 保存到后端 API
      const settingsToSave = {
        'paths.modelDir': settings.modelDir,
        'paths.outputDir': settings.outputDir,
        'paths.sdCppPath': settings.sdCppPath,
        'paths.vaeModelDir': settings.vaeModelDir,
        'paths.taeModelDir': settings.taeModelDir,
        'paths.loraDir': settings.loraDir,
        'paths.upscaleModelDir': settings.upscaleModelDir,
        'paths.textEncoderDir': settings.textEncoderDir,
        'paths.controlnetDir': settings.controlnetDir,
        'paths.photoMakerDir': settings.photoMakerDir,
        'performance.threads': String(settings.threads),
        'performance.maxMemory': String(settings.maxMemory),
        'performance.defaultBatchSize': String(settings.batchSize),
        'performanceOptimization.offloadToCpu': String(performanceOptimization.offloadToCpu),
        'performanceOptimization.mmap': String(performanceOptimization.mmap),
        'performanceOptimization.fa': String(performanceOptimization.fa),
        'performanceOptimization.autoRecommend': String(performanceOptimization.autoRecommend),
        'performanceOptimization.clipOnCpu': String(performanceOptimization.clipOnCpu),
        'performanceOptimization.vaeOnCpu': String(performanceOptimization.vaeOnCpu),
        'performanceOptimization.controlNetCpu': String(performanceOptimization.controlNetCpu),
        'performanceOptimization.vaeTiling': String(performanceOptimization.vaeTiling),
        'performanceOptimization.vaeTileSize': performanceOptimization.vaeTileSize,
        'performanceOptimization.vaeRelativeTileSize': String(performanceOptimization.vaeRelativeTileSize),
        'performanceOptimization.vaeTileOverlap': String(performanceOptimization.vaeTileOverlap),
        'performanceOptimization.cacheMode': performanceOptimization.cacheMode,
        'performanceOptimization.cacheOption': performanceOptimization.cacheOption,
        'performanceOptimization.scmMask': performanceOptimization.scmMask,
        'performanceOptimization.scmPolicy': performanceOptimization.scmPolicy,
        'performanceOptimization.circular': String(performanceOptimization.circular),
        'performanceOptimization.circularX': String(performanceOptimization.circularX),
        'performanceOptimization.circularY': String(performanceOptimization.circularY),
        'performanceOptimization.diffusionFa': String(performanceOptimization.diffusionFa),
        'performanceOptimization.diffusionConvDirect': String(performanceOptimization.diffusionConvDirect),
        'performanceOptimization.vaeConvDirect': String(performanceOptimization.vaeConvDirect),
        'performanceOptimization.forceSdxlVaeConvScale': String(performanceOptimization.forceSdxlVaeConvScale),
        'ui.theme': settings.theme,
        'ui.language': settings.language,
        'ui.defaultMode': settings.defaultMode,
        'generation.defaultSampler': settings.sampler,
        'generation.defaultSteps': String(settings.steps),
        'generation.defaultCfgScale': String(settings.cfgScale),
        'generation.defaultWidth': String(settings.width),
        'generation.defaultHeight': String(settings.height),
        'model.selectedModel': settings.selectedModel,
        'preview.enabled': String(settings.previewEnabled),
        'preview.method': settings.previewMethod || 'proj',
        'preview.interval': String(settings.previewInterval),
        'preview.path': settings.previewPath,
        'preview.taesdPreviewOnly': String(settings.previewTaesdOnly),
        'preview.previewNoisy': String(settings.previewNoisy),
      };

      // 先调用 API 保存设置
      await hookSaveSettings(settingsToSave);

      // ✅ 保存成功后，更新全局 Zustand Store
      await updateSettings(settingsToSave);

      // 同时保存到 localStorage 作为缓存
      localStorage.setItem('app-settings', JSON.stringify(settings));

      showNotification('设置已成功保存！', 'success');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : '保存失败，请重试';
      showNotification(errorMessage, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // 重置设置
  const handleReset = () => {
    // eslint-disable-next-line no-alert
    if (window.confirm('确定要重置为默认设置吗？')) {
      // 重置为默认值
      setSettings({
        modelDir: './models',
        outputDir: './data/outputs',
        sdCppPath: '',
        vaeModelDir: '',
        taeModelDir: '',
        loraDir: './loras',
        upscaleModelDir: './upscale-models',
        textEncoderDir: './text_encoder',
        controlnetDir: './controlnet',
        photoMakerDir: './photo-maker-models',
        threads: 4,
        maxMemory: 8192,
        batchSize: 1,
        theme: 'system',
        language: 'zh-CN',
        defaultMode: 'txt2img',
        sampler: 'euler',
        scheduler: '',
        steps: 20,
        cfgScale: 7.5,
        width: 512,
        height: 512,
        selectedModel: '',
        previewEnabled: false,
        previewMethod: 'proj',
        previewInterval: 1,
        previewPath: '',
        previewTaesdOnly: false,
        previewNoisy: false,
      });

      // 重置性能优化设置
      setPerformanceOptimization({
        offloadToCpu: false,
        mmap: true,
        fa: false,
        autoRecommend: true,
        clipOnCpu: false,
        vaeOnCpu: false,
        controlNetCpu: false,
        vaeTiling: false,
        vaeTileSize: '512',
        vaeRelativeTileSize: false,
        vaeTileOverlap: 64,
        cacheMode: 'disabled',
        cacheOption: 'reuse',
        scmMask: '',
        scmPolicy: '',
        circular: false,
        circularX: false,
        circularY: false,
      });

      showNotification('已重置为默认设置', 'success');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col overflow-y-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">系统设置</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">配置系统参数和默认值</p>
      </div>

      <div className="space-y-6">
        {/* 路径设置 */}
        <div className="rounded-lg bg-white p-6 shadow dark:bg-gray-800">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">路径设置</h2>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                模型目录
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.modelDir}
                  onChange={(e) => {
                    setSettings(prev => ({ ...prev, modelDir: e.target.value }));
                    // 手动输入时也触发扫描
                    if (e.target.value) {
                      scanModels(e.target.value);
                    }
                  }}
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  placeholder="输入模型目录路径"
                />
                <input
                  type="file"
                  id="modelDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      // 获取完整路径并显示
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, modelDir: rootDir }));
                      showNotification('模型目录已更新', 'success');
                    //   scanModels(rootDir);
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="modelDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">包含所有扩散模型的文件夹（如 sd-v1-5.ckpt, anything-v5.safetensors 等）</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                输出目录
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.outputDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, outputDir: e.target.value }))}
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  placeholder="输入输出目录路径"
                />
                <input
                  type="file"
                  id="outputDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, outputDir: rootDir }));
                      showNotification('输出目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="outputDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                stable-diffusion.cpp 路径
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.sdCppPath}
                  onChange={(e) => setSettings(prev => ({ ...prev, sdCppPath: e.target.value }))}
                  placeholder="留空使用内置版本"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="sdCppPath-file"
                  accept=".exe,.app,.bin,.sh"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const path = files[0].webkitRelativePath || files[0].name;
                      setSettings(prev => ({ ...prev, sdCppPath: path }));
                      showNotification('SD-CPP 路径已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="sdCppPath-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">留空使用内置版本</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                VAE 模型目录（可选）
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.vaeModelDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, vaeModelDir: e.target.value }))}
                  placeholder="包含所有 VAE 模型的文件夹"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="vaeModelDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, vaeModelDir: rootDir }));
                      showNotification('VAE 模型目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="vaeModelDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">包含所有 VAE 模型的文件夹，支持 .safetensors, .ckpt, .pt, .bin 格式</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                TAE 模型目录 (TAESD)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.taeModelDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, taeModelDir: e.target.value }))}
                  placeholder="包含所有 TAE 模型的文件夹"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="taeModelDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, taeModelDir: rootDir }));
                      showNotification('TAE 模型目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="taeModelDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">包含所有 TAE (TAESD) 模型的文件夹，支持 .safetensors, .pth 格式。优先于 VAE 使用。</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                LoRA 模型目录
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.loraDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, loraDir: e.target.value }))}
                  placeholder="包含所有 LoRA 模型的文件夹"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="loraDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, loraDir: rootDir }));
                      showNotification('LoRA 模型目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="loraDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">支持 .safetensors 和 .ckpt 格式的 LoRA 文件</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                TextEncoder 文件夹路径
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.textEncoderDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, textEncoderDir: e.target.value }))}
                  placeholder="包含 clip_l.safetensors, clip_g.safetensors 等"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="textEncoderDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, textEncoderDir: rootDir }));
                      showNotification('TextEncoder 目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="textEncoderDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">SDXL 模型需要，包含 CLIP-L、CLIP-G 等文本编码器模型</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                超分模型目录
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.upscaleModelDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, upscaleModelDir: e.target.value }))}
                  placeholder="包含所有超分模型的文件夹"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="upscaleModelDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, upscaleModelDir: rootDir }));
                      showNotification('超分模型目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="upscaleModelDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">支持 .pth 格式的 Real-ESRGAN 模型文件</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                ControlNet 模型目录
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.controlnetDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, controlnetDir: e.target.value }))}
                  placeholder="包含 ControlNet 模型的文件夹"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="controlnetDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, controlnetDir: rootDir }));
                      showNotification('ControlNet 模型目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="controlnetDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">支持 .safetensors 和 .pth 格式的 ControlNet 模型文件</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                PhotoMaker 模型目录
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.photoMakerDir}
                  onChange={(e) => setSettings(prev => ({ ...prev, photoMakerDir: e.target.value }))}
                  placeholder="包含 PhotoMaker 模型的文件夹"
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
                <input
                  type="file"
                  id="photoMakerDir-file"
                  webkitdirectory=""
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const relativePath = files[0].webkitRelativePath;
                      const rootDir = relativePath.split('/')[0];
                      setSettings(prev => ({ ...prev, photoMakerDir: rootDir }));
                      showNotification('PhotoMaker 模型目录已更新', 'success');
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="photoMakerDir-file"
                  className="rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                >
                  浏览
                </label>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">支持 .safetensors 和 .gguf 格式的 PhotoMaker 模型文件</p>
            </div>
          </div>
        </div>

        {/* 性能设置 */}
        <div className="rounded-lg bg-white p-6 shadow dark:bg-gray-800">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">性能设置</h2>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                线程数
              </label>
              <input
                type="number"
                value={settings.threads}
                onChange={handleInputChange('threads')}
                min={1}
                max={16}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                最大内存 (MB)
              </label>
              <input
                type="number"
                value={settings.maxMemory}
                onChange={handleInputChange('maxMemory')}
                min={1024}
                max={16384}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认批次大小
              </label>
              <input
                type="number"
                value={settings.batchSize}
                onChange={handleInputChange('batchSize')}
                min={1}
                max={4}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* 界面设置 */}
        <div className="rounded-lg bg-white p-6 shadow dark:bg-gray-800">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">界面设置</h2>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                主题
              </label>
              <select
                value={settings.theme}
                onChange={handleInputChange('theme')}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="light">浅色</option>
                <option value="dark">暗色</option>
                <option value="system">跟随系统</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                语言
              </label>
              <select
                value={settings.language}
                onChange={handleInputChange('language')}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="zh-CN">简体中文</option>
                <option value="en-US">English</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认模式
              </label>
              <select
                value={settings.defaultMode}
                onChange={handleInputChange('defaultMode')}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="txt2img">文生图</option>
                <option value="img2img">图生图</option>
              </select>
            </div>
          </div>
        </div>

        {/* 生成默认值 */}
        <div className="rounded-lg bg-white p-6 shadow dark:bg-gray-800">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">生成默认值</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认采样器
              </label>
              <select
                value={settings.sampler}
                onChange={handleInputChange('sampler')}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="euler_a">Euler a</option>
                <option value="euler">Euler</option>
                <option value="heun">Heun</option>
                <option value="dpm2">DPM2</option>
                <option value="dpm2_a">DPM2 a</option>
                <option value="dpm++_2s_a">DPM++ 2S a</option>
                <option value="dpm++_2m">DPM++ 2M</option>
                <option value="dpm++_2m_sde">DPM++ 2M SDE</option>
                <option value="dpm++_3m_sde">DPM++ 3M SDE</option>
                <option value="dpm_fast">DPM Fast</option>
                <option value="dpm_adaptive">DPM Adaptive</option>
                <option value="lcm">LCM</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认调度器
              </label>
              <select
                value={settings.scheduler}
                onChange={handleInputChange('scheduler')}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="">默认 (discrete)</option>
                <option value="discrete">Discrete</option>
                <option value="karras">Karras</option>
                <option value="exponential">Exponential</option>
                <option value="ays">AYS</option>
                <option value="gits">GITS</option>
                <option value="smoothstep">Smoothstep</option>
                <option value="sgm_uniform">SGM Uniform</option>
                <option value="simple">Simple</option>
                <option value="kl_optimal">KL Optimal</option>
                <option value="lcm">LCM</option>
                <option value="bong_tangent">Bong Tangent</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认步数
              </label>
              <input
                type="number"
                value={settings.steps}
                onChange={handleInputChange('steps')}
                min={1}
                max={150}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认 CFG Scale
              </label>
              <input
                type="number"
                value={settings.cfgScale}
                onChange={handleInputChange('cfgScale')}
                min={1}
                max={30}
                step={0.5}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  宽度
                </label>
                <input
                  type="number"
                  value={settings.width}
                  onChange={handleInputChange('width')}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  高度
                </label>
                <input
                  type="number"
                  value={settings.height}
                  onChange={handleInputChange('height')}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 预览功能设置 */}
        <div className="rounded-lg bg-white p-6 shadow dark:bg-gray-800">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">预览功能设置</h2>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                启用实时预览（默认）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, previewEnabled: !prev.previewEnabled }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.previewEnabled ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.previewEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {settings.previewEnabled ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                开启后，文生图、图生图、图像修复页面将显示预览开关和实时预览功能
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                默认预览间隔（步数）
              </label>
              <input
                type="number"
                value={settings.previewInterval}
                onChange={(e) => setSettings(prev => ({ ...prev, previewInterval: Number(e.target.value) }))}
                min={1}
                max={100}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                placeholder="1"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                每多少步去噪更新一次预览，默认1表示每步都更新。数值越大，预览更新越慢但性能越好
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                预览方法
              </label>
              <select
                value={settings.previewMethod || 'proj'}
                onChange={(e) => setSettings(prev => ({ ...prev, previewMethod: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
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
            <div className="my-4 border-t border-gray-200 dark:border-gray-700" />

            {/* 预览增强选项 */}
            <div className="space-y-4">
              {/* TAESD Preview Only */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    TAESD Preview Only
                  </label>
                  <Switch
                    checked={settings.previewTaesdOnly || false}
                    onChange={(checked) => setSettings(prev => ({ ...prev, previewTaesdOnly: checked }))}
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  仅用TAESD解码预览，不用于最终图像生成
                </p>
              </div>

              {/* Preview Noisy */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Preview Noisy
                  </label>
                  <Switch
                    checked={settings.previewNoisy || false}
                    onChange={(checked) => setSettings(prev => ({ ...prev, previewNoisy: checked }))}
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  预览去噪输入而非输出
                </p>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                预览文件保存路径（可选）
              </label>
              <input
                type="text"
                value={settings.previewPath}
                onChange={(e) => setSettings(prev => ({ ...prev, previewPath: e.target.value }))}
                placeholder="留空则使用输出目录"
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                预览图片的保存位置，默认为空时使用输出目录
              </p>
            </div>
          </div>
        </div>

        {/* 性能优化设置 */}
        <div className="rounded-lg bg-white p-6 shadow dark:bg-gray-800">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">性能优化</h2>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                CPU Offload（卸载到CPU）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, offloadToCpu: !prev.offloadToCpu }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.offloadToCpu ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.offloadToCpu ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.offloadToCpu ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                将部分计算卸载到CPU，降低显存占用，但会降低生成速度。适合显存不足的场景
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                MMAP（内存映射）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, mmap: !prev.mmap }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.mmap ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.mmap ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.mmap ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                使用内存映射加载模型文件，减少内存占用并加快模型加载速度（推荐开启）
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Flash Attention（快速注意力）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, fa: !prev.fa }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.fa ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.fa ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.fa ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                使用Flash Attention加速注意力计算，需要硬件支持。可显著提升生成速度
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                CLIP 保持在 CPU（低显存模式）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, clipOnCpu: !prev.clipOnCpu }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.clipOnCpu ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.clipOnCpu ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.clipOnCpu ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                将CLIP文本编码器保持在CPU内存中，降低显存占用。适合显存不足的场景
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                VAE 保持在 CPU（低显存模式）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, vaeOnCpu: !prev.vaeOnCpu }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.vaeOnCpu ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.vaeOnCpu ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.vaeOnCpu ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                将VAE解码器保持在CPU内存中，降低显存占用。适合显存不足的场景
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                ControlNet 保持在 CPU（低显存模式）
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, controlNetCpu: !prev.controlNetCpu }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.controlNetCpu ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.controlNetCpu ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.controlNetCpu ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                将ControlNet模型保持在CPU内存中，降低显存占用。适合显存不足的场景
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Diffusion Flash Attention (扩散模型快速注意力)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, diffusionFa: !prev.diffusionFa }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.diffusionFa ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.diffusionFa ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.diffusionFa ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                仅Diffusion模型使用Flash Attention，适用于特定模型架构
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Diffusion Conv Direct (扩散模型直接卷积)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, diffusionConvDirect: !prev.diffusionConvDirect }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.diffusionConvDirect ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.diffusionConvDirect ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.diffusionConvDirect ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Diffusion模型使用直接卷积优化
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                VAE Conv Direct (VAE直接卷积)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, vaeConvDirect: !prev.vaeConvDirect }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.vaeConvDirect ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.vaeConvDirect ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.vaeConvDirect ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                VAE使用直接卷积优化
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Force SDXL VAE Conv Scale (强制SDXL VAE卷积缩放)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, forceSdxlVaeConvScale: !prev.forceSdxlVaeConvScale }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.forceSdxlVaeConvScale ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.forceSdxlVaeConvScale ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.forceSdxlVaeConvScale ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                强制SDXL VAE使用conv scale，适用于特定场景
              </p>
            </div>

            {/* VAE Tiling 配置 */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/50">
              <div className="mb-3 flex items-center justify-between">
                <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  VAE Tiling（分块处理）
                </label>
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, vaeTiling: !prev.vaeTiling }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.vaeTiling ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.vaeTiling ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {performanceOptimization.vaeTiling && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
                      Tile Size（像素）
                    </label>
                    <input
                      type="text"
                      value={performanceOptimization.vaeTileSize}
                      onChange={(e) => setPerformanceOptimization(prev => ({ ...prev, vaeTileSize: e.target.value }))}
                      placeholder="512"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      单个 tile 的大小，如 "512" 或 "512x512"
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                      Relative Tile Size（相对尺寸）
                    </label>
                    <button
                      type="button"
                      onClick={() => setPerformanceOptimization(prev => ({ ...prev, vaeRelativeTileSize: !prev.vaeRelativeTileSize }))}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        performanceOptimization.vaeRelativeTileSize ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                          performanceOptimization.vaeRelativeTileSize ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
                      Tile Overlap（重叠像素）
                    </label>
                    <input
                      type="number"
                      value={performanceOptimization.vaeTileOverlap}
                      onChange={(e) => setPerformanceOptimization(prev => ({ ...prev, vaeTileOverlap: Number(e.target.value) }))}
                      placeholder="64"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      tile 之间的重叠区域，减少拼接痕迹
                    </p>
                  </div>
                </div>
              )}

              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                将大图像分块处理以降低显存占用，适合生成高分辨率图像
              </p>
            </div>

            {/* 缓存优化配置 */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/50">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                缓存优化（Cache Optimization）
              </h3>

              <div className="space-y-4">
                {/* Cache Mode */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                    缓存模式 (Cache Mode)
                  </label>
                  <select
                    value={performanceOptimization.cacheMode}
                    onChange={(e) => setPerformanceOptimization({ ...performanceOptimization, cacheMode: e.target.value as 'disabled' | 'easycache' | 'ucache' | 'dbcache' | 'taylorseer' | 'cache-dit' | 'spectrum' })}
                    className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  >
                    <option value="disabled">禁用 (Disabled)</option>
                    <option value="easycache">EasyCache (DiT)</option>
                    <option value="ucache">UCache (UNET)</option>
                    <option value="dbcache">DBCache (DiT block-level)</option>
                    <option value="taylorseer">TaylorSeer (DiT block-level)</option>
                    <option value="cache-dit">Cache-DiT (DiT block-level)</option>
                    <option value="spectrum">Spectrum (Chebyshev+Taylor)</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    选择缓存方法，不同模型架构支持不同的缓存方式
                  </p>
                </div>

                {/* Cache Option */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                    缓存选项 (Cache Option)
                  </label>
                  <input
                    type="text"
                    value={performanceOptimization.cacheOption}
                    onChange={(e) => setPerformanceOptimization({ ...performanceOptimization, cacheOption: e.target.value })}
                    placeholder="例如: threshold=0.25 或 w=0.4,window=2"
                    className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  />
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    键值对格式 (key=value)，多个用逗号分隔。示例: "threshold=0.25" 或 "w=0.4,window=2"
                  </p>
                </div>

                {/* SCM Mask */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                    SCM 步骤掩码 (SCM Mask)
                  </label>
                  <input
                    type="text"
                    value={performanceOptimization.scmMask}
                    onChange={(e) => setPerformanceOptimization({ ...performanceOptimization, scmMask: e.target.value })}
                    placeholder="例如: 1,1,1,0,0,1,0,0,1,0"
                    className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  />
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Cache-DiT 的 SCM 步骤掩码，逗号分隔的 0/1（1=计算，0=可缓存）
                  </p>
                </div>

                {/* SCM Policy */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                    SCM 策略 (SCM Policy)
                  </label>
                  <select
                    value={performanceOptimization.scmPolicy}
                    onChange={(e) => setPerformanceOptimization({ ...performanceOptimization, scmPolicy: e.target.value })}
                    className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  >
                    <option value="">默认 (dynamic)</option>
                    <option value="dynamic">Dynamic</option>
                    <option value="static">Static</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    SCM 策略：动态或静态
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                启用模型权重缓存优化，可加速重复加载并降低内存占用。所有页面默认使用此全局配置
              </p>
            </div>

            {/* 循环填充配置 */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/50">
              <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                循环填充（Circular Padding）
              </h3>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Circular（卷积循环填充）
                    </label>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      为卷积层启用循环填充，适用于传统 UNet 架构
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPerformanceOptimization(prev => ({ ...prev, circular: !prev.circular }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      performanceOptimization.circular ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        performanceOptimization.circular ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      CircularX（X轴 RoPE 循环包裹）
                    </label>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      仅在宽度方向启用 RoPE 循环包裹，适用于 DiT 架构
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPerformanceOptimization(prev => ({ ...prev, circularX: !prev.circularX }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      performanceOptimization.circularX ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        performanceOptimization.circularX ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      CircularY（Y轴 RoPE 循环包裹）
                    </label>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      仅在高度方向启用 RoPE 循环包裹，适用于 DiT 架构
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPerformanceOptimization(prev => ({ ...prev, circularY: !prev.circularY }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      performanceOptimization.circularY ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        performanceOptimization.circularY ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                控制图像边界的处理方式。Circular 适用于 UNet，CircularX/Y 适用于使用 RoPE 位置编码的 DiT 架构。各页面可覆盖此全局设置
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                自动推荐配置
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPerformanceOptimization(prev => ({ ...prev, autoRecommend: !prev.autoRecommend }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    performanceOptimization.autoRecommend ? 'bg-purple-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      performanceOptimization.autoRecommend ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {performanceOptimization.autoRecommend ? '已启用' : '已禁用'}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                根据系统硬件配置自动推荐最优性能设置（检测GPU显存、CPU核心数等）
              </p>
            </div>
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="flex justify-end gap-2 pb-4">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="rounded-lg bg-gray-200 px-6 py-2 text-gray-800 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            重置
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-lg bg-blue-500 px-6 py-2 text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? '保存中...' : '保存设置'}
          </button>
        </div>
      </div>

      {/* Toast 提示 - 右上角 */}
      {showToast && (
        <div className="fixed top-4 right-4 z-50 animate-in fade-in slide-in-from-top-2 duration-300">
          <div
            className={`rounded-lg px-6 py-4 shadow-xl ${
              toastType === 'success'
                ? 'bg-green-500 text-white'
                : 'bg-red-500 text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              {toastType === 'success' && (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
              {toastType === 'error' && (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
              <span className="font-medium">{toastMessage}</span>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
