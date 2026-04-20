import React, { useState, useEffect, useCallback, useRef } from 'react';

import { LoraSelector } from '@/features/lora/components/LoraSelector';
import { useModels } from '@/features/models/hooks/useModels';
import { loraService } from '@/services/loraService';
import { HistoryImageBrowserDialog } from '@/shared/components/image/HistoryImageBrowserDialog';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Slider } from '@/shared/components/ui/Slider';

import type { LoraConfig, LoraModel, Preset, PresetCreate } from '@shared/types/lora';

export interface PresetFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (preset: PresetCreate) => Promise<void>;
  preset?: Preset;
  title: string;
}

const SAMPLERS = [
  { value: 'euler_a', label: 'Euler a', description: '快速且质量良好' },
  { value: 'euler', label: 'Euler', description: '速度快，适合快速测试' },
  { value: 'heun', label: 'Heun', description: '质量较好，速度适中' },
  { value: 'dpm2', label: 'DPM2', description: '高质量，速度较慢' },
  { value: 'dpm2_a', label: 'DPM2 a', description: 'DPM2 的改进版本' },
  { value: 'dpm++_2s_a', label: 'DPM++ 2S a', description: '平衡速度和质量' },
  { value: 'dpm++_2m', label: 'DPM++ 2M', description: '推荐用于大多数场景' },
  { value: 'dpm++_sde', label: 'DPM++ SDE', description: '高质量，速度较慢' },
  { value: 'dpm++_2m_sde', label: 'DPM++ 2M SDE', description: '平衡速度和质量' },
];

/**
 * 预设表单模态框
 */
export const PresetFormModal: React.FC<PresetFormModalProps> = ({
  open,
  onClose,
  onSave,
  preset,
  title,
}) => {
  const { models } = useModels();
  const [loraModels, setLoraModels] = useState<LoraModel[]>([]);

  // 表单状态
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('style');
  const [modelId, setModelId] = useState<number | undefined>(undefined);
  const [loraConfig, setLoraConfig] = useState<LoraConfig[]>([]);
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [sampler, setSampler] = useState('dpm++_2m');
  const [steps, setSteps] = useState(20);
  const [cfgScale, setCfgScale] = useState(7);
  const [seed, setSeed] = useState(-1);
  const [width, setWidth] = useState(512);
  const [height, setHeight] = useState(512);
  const [coverImage, setCoverImage] = useState('');

  // 加载状态
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // 本地上传状态
  const [uploading, setUploading] = useState(false);
  const [showHistoryBrowser, setShowHistoryBrowser] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载 LoRA 模型列表
  useEffect(() => {
    if (open) {
      loraService.getLoraModels().then(setLoraModels).catch(console.error);
    }
  }, [open]);

  // 初始化表单数据（编辑模式）
  useEffect(() => {
    if (preset && open) {
      setName(preset.name);
      setDescription(preset.description || '');
      setCategory(preset.category || 'style');
      setModelId(preset.modelId);
      setLoraConfig(preset.loraConfig || []);
      setPrompt(preset.prompt);
      setNegativePrompt(preset.negativePrompt || '');
      setSampler(preset.parameters?.sampler || 'dpm++_2m');
      setSteps(preset.parameters?.steps || 20);
      setCfgScale(preset.parameters?.cfgScale || 7);
      setSeed(preset.parameters?.seed || -1);
      setWidth(preset.parameters?.width || 512);
      setHeight(preset.parameters?.height || 512);
      setCoverImage(preset.coverImage || '');
    } else if (!preset && open) {
      // 新建模式，重置表单
      setName('');
      setDescription('');
      setCategory('style');
      setModelId(undefined);
      setLoraConfig([]);
      setPrompt('');
      setNegativePrompt('');
      setSampler('dpm++_2m');
      setSteps(20);
      setCfgScale(7);
      setSeed(-1);
      setWidth(512);
      setHeight(512);
      setCoverImage('');
    }
    setErrors({});
  }, [preset, open]);

  // 本地上传处理 - 将文件转换为 Base64
  const handleLocalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      // TODO: 替换为 Toast 通知组件
      // eslint-disable-next-line no-alert
      alert('请选择图片文件');
      return;
    }

    // 验证文件大小（最大 5MB）
    if (file.size > 5 * 1024 * 1024) {
      // TODO: 替换为 Toast 通知组件
      // eslint-disable-next-line no-alert
      alert('图片大小不能超过 5MB');
      return;
    }

    setUploading(true);

    // 读取文件并转换为 Base64
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setCoverImage(base64);
      setUploading(false);
    };
    reader.onerror = () => {
      // TODO: 替换为 Toast 通知组件
      // eslint-disable-next-line no-alert
      alert('读取文件失败');
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  // 从历史记录选择图片
  const handleSelectFromHistory = (imageUrl: string) => {
    setCoverImage(imageUrl);
    setShowHistoryBrowser(false);
  };

  // 表单验证
  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = '预设名称不能为空';
    }

    if (!prompt.trim()) {
      newErrors.prompt = '提示词不能为空';
    }

    if (width < 64 || width > 2048) {
      newErrors.width = '宽度必须在 64-2048 之间';
    }

    if (height < 64 || height > 2048) {
      newErrors.height = '高度必须在 64-2048 之间';
    }

    if (steps < 1 || steps > 150) {
      newErrors.steps = '步数必须在 1-150 之间';
    }

    if (cfgScale < 0 || cfgScale > 30) {
      newErrors.cfgScale = 'CFG Scale 必须在 0-30 之间';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [name, prompt, width, height, steps, cfgScale]);

  // 保存处理
  const handleSave = async () => {
    if (!validate()) {
      return;
    }

    try {
      setLoading(true);
      const presetData: PresetCreate = {
        name: name.trim(),
        description: description.trim() || undefined,
        category,
        modelId,
        loraConfig: loraConfig.length > 0 ? loraConfig : undefined,
        prompt: prompt.trim(),
        negativePrompt: negativePrompt.trim() || undefined,
        parameters: {
          sampler,
          steps,
          cfgScale,
          seed,
          width,
          height,
        },
        coverImage: coverImage.trim() || undefined,
      };

      await onSave(presetData);
      onClose();
    } catch (error) {
      console.error('保存预设失败:', error);
      // TODO: 替换为 Toast 通知组件
      // eslint-disable-next-line no-alert
      alert('保存失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  // ESC 键关闭
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleEsc);
    }

    return () => {
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题 */}
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 表单内容 */}
        <div className="space-y-4">
          {/* 基本信息 */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">基本信息</h4>
            <Input
              label="预设名称"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入预设名称"
              error={errors.name}
              required
            />

            <Input
              label="描述"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述这个预设的特点"
            />

            <Select
              label="分类"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'style', label: '风格' },
                { value: 'subject', label: '主题' },
                { value: 'custom', label: '自定义' },
              ]}
            />
          </div>

          {/* 模型选择 */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">扩散模型</h4>
            <Select
              value={modelId?.toString() || ''}
              onChange={(e) => setModelId(e.target.value ? parseInt(e.target.value) : undefined)}
              options={[
                { value: '', label: '不指定模型（使用当前加载的模型）' },
                ...models.map((model) => ({
                  value: model.id.toString(),
                  label: `${model.name} (${(model.fileSize / (1024 * 1024 * 1024)).toFixed(2)} GB)`,
                })),
              ]}
            />
          </div>

          {/* LoRA 配置 */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">LoRA 配置</h4>
            <LoraSelector
              value={loraConfig}
              onChange={setLoraConfig}
              availableLoras={loraModels}
              maxCount={5}
            />
          </div>

          {/* 提示词 */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">提示词</h4>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                正向提示词 <span className="text-red-500">*</span>
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="描述你想要生成的画面"
                rows={3}
                className={`w-full rounded-lg border bg-white px-3 py-2 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.prompt ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                }`}
              />
              {errors.prompt && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.prompt}</p>}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                负向提示词
              </label>
              <textarea
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="描述你不想要的内容"
                rows={2}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* 生成参数 */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">生成参数</h4>
            <Select
              label="采样器"
              value={sampler}
              onChange={(e) => setSampler(e.target.value)}
              options={SAMPLERS.map((s) => ({ value: s.value, label: s.label }))}
            />

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  采样步数
                </label>
                <span className="text-sm text-gray-600 dark:text-gray-400">{steps}</span>
              </div>
              <Slider value={steps} min={1} max={150} step={1} onChange={setSteps} />
              {errors.steps && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.steps}</p>}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  CFG Scale
                </label>
                <span className="text-sm text-gray-600 dark:text-gray-400">{cfgScale}</span>
              </div>
              <Slider value={cfgScale} min={0} max={30} step={0.5} onChange={setCfgScale} />
              {errors.cfgScale && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.cfgScale}</p>}
            </div>

            <Input
              label="种子 (-1 表示随机)"
              type="number"
              value={seed}
              onChange={(e) => setSeed(parseInt(e.target.value) || -1)}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Input
                  label="宽度"
                  type="number"
                  value={width}
                  onChange={(e) => setWidth(parseInt(e.target.value) || 512)}
                  error={errors.width}
                />
              </div>
              <div>
                <Input
                  label="高度"
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(parseInt(e.target.value) || 512)}
                  error={errors.height}
                />
              </div>
            </div>
          </div>

          {/* 封面图片 */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">封面图片</h4>

            {/* 图片预览 */}
            {coverImage && (
              <div className="relative rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                <img
                  src={coverImage}
                  alt="封面预览"
                  className="w-full h-40 object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
                <button
                  onClick={() => setCoverImage('')}
                  className="absolute right-2 top-2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"
                  title="清除图片"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                {uploading ? '上传中...' : '📁 本地上传'}
              </button>
              <button
                onClick={() => setShowHistoryBrowser(true)}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                🖼️ 从历史记录选择
              </button>
            </div>

            {/* URL 输入 */}
            <Input
              label="或输入图片 URL（可选）"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="输入图片 URL"
            />

            {/* 隐藏的文件输入 */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLocalUpload}
              className="hidden"
            />

            <p className="text-xs text-gray-500 dark:text-gray-400">
              支持本地上传（最大 5MB，自动转 Base64）、历史记录选择或 URL 输入。留空将自动生成渐变背景卡片
            </p>
          </div>

          {/* 历史记录图片浏览器 */}
          <HistoryImageBrowserDialog
            open={showHistoryBrowser}
            onClose={() => setShowHistoryBrowser(false)}
            onSelect={handleSelectFromHistory}
          />
        </div>

        {/* 底部按钮 */}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? '保存中...' : '保存'}
          </Button>
        </div>
      </div>
    </div>
  );
};
