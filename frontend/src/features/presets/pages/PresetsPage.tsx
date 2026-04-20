import { type FC, useState, useEffect } from 'react';

import { Tooltip } from '@/shared/components/ui/Tooltip';

import { presetApi } from '../../../services/presetService';
import { PresetFormModal } from '../components/PresetFormModal';
import { generatePresetCover } from '../utils/generatePresetCover';

import type { Preset, PresetCreate } from '@shared/types/lora';

/**
 * 预设管理页面
 */
export const PresetsPage: FC = () => {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<Preset | null>(null);

  // 加载预设列表
  const loadPresets = async () => {
    try {
      setLoading(true);
      const data = await presetApi.getPresets(category === 'all' ? undefined : category, searchTerm);
      setPresets(data);
    } catch (error) {
      console.error('加载预设失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPresets();
  }, [category, searchTerm]);

  // 删除预设
  const handleDelete = async (preset: Preset) => {
    // 检查是否为内置预设
    const builtInNames = ['动漫风格', '摄影风格', '油画风格', '水彩风格', '赛博朋克', '奇幻风景', '人像摄影', '概念艺术'];
    if (builtInNames.includes(preset.name)) {
      alert('内置预设不可删除');
      return;
    }

    if (!confirm('确定要删除这个预设吗？')) return;

    try {
      await presetApi.deletePreset(preset.id);
      await loadPresets();
      alert('删除成功');
    } catch (error: any) {
      alert(error.response?.data?.error || '删除失败');
    }
  };

  // 应用预设
  const handleApply = async (preset: Preset) => {
    try {
      const config = await presetApi.applyPreset(preset.id);

      // 将配置存储到 localStorage，供生成页面使用
      localStorage.setItem('appliedPreset', JSON.stringify(config));

      // 跳转到文生图页面
      window.location.href = '/txt2img';
    } catch (error: any) {
      alert(error.response?.data?.error || '应用预设失败');
    }
  };

  // 保存预设（新建或编辑）
  const handleSave = async (presetData: PresetCreate) => {
    if (editingPreset) {
      await presetApi.updatePreset(editingPreset.id, presetData);
      alert('更新成功');
    } else {
      await presetApi.createPreset(presetData);
      alert('创建成功');
    }
    setFormOpen(false);
    setEditingPreset(null);
    await loadPresets();
  };

  // 打开编辑模态框
  const handleEdit = (preset: Preset) => {
    setEditingPreset(preset);
    setFormOpen(true);
  };

  // 打开新建模态框
  const handleCreate = () => {
    setEditingPreset(null);
    setFormOpen(true);
  };

  // 导出预设
  const handleExport = async () => {
    try {
      const data = await presetApi.exportPresets();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `presets_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      alert('导出成功');
    } catch (error) {
      alert('导出失败');
    }
  };

  // 导入预设
  const handleImport = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e: any) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const text = await file.text();
        const presetsData = JSON.parse(text);

        if (!Array.isArray(presetsData)) {
          alert('文件格式不正确');
          return;
        }

        const result = await presetApi.importPresets(presetsData);
        alert(`导入成功，共导入 ${result.importedCount} 个预设`);
        await loadPresets();
      } catch (error) {
        alert('导入失败');
      }
    };
    input.click();
  };

  // 分类筛选按钮
  const categories = [
    { value: 'all', label: '全部' },
    { value: 'style', label: '风格' },
    { value: 'subject', label: '主题' },
    { value: 'custom', label: '自定义' },
  ];

  return (
    <div className="h-full p-6">
      {/* 标题栏 */}
      <div className="mb-6 flex shrink-0 items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">预设管理</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            管理和应用生成参数预设模板
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleCreate}
            className="rounded-lg bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
          >
            新建预设
          </button>
          <button
            onClick={handleImport}
            className="rounded-lg bg-gray-200 px-4 py-2 text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            导入预设
          </button>
          <button
            onClick={handleExport}
            className="rounded-lg bg-gray-200 px-4 py-2 text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            导出预设
          </button>
        </div>
      </div>

      {/* 搜索和筛选 */}
      <div className="mb-6 flex shrink-0 gap-4">
        <input
          type="text"
          placeholder="搜索预设..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 rounded-lg border border-gray-300 px-4 py-2 dark:border-gray-600 dark:bg-gray-800"
        />
        
        <div className="flex gap-2">
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setCategory(cat.value)}
              className={`rounded-lg px-4 py-2 ${
                category === cat.value
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-200 text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 预设卡片网格 */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center">
            <div className="text-gray-500">加载中...</div>
          </div>
        ) : presets.length === 0 ? (
          <div className="flex items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-800">
            <div className="text-center text-gray-500">
              <p>暂无预设</p>
              <p className="mt-2 text-sm">点击"新建预设"创建您的第一个预设</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {presets.map((preset) => {
            // 生成或获取封面图片
            const coverImage = preset.coverImage || generatePresetCover({
              name: preset.name,
              description: preset.description,
              category: preset.category,
              parameters: preset.parameters,
            });

            return (
              <div
                key={preset.id}
                className="flex h-auto flex-col overflow-hidden rounded-xl bg-white shadow transition-all hover:shadow-lg dark:bg-gray-800"
              >
                {/* 封面图片区域 */}
                <div className="relative h-36 w-full shrink-0 overflow-hidden">
                  <img
                    src={coverImage}
                    alt={preset.name}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                  {/* 分类标签 */}
                  <div className="absolute left-2 top-2">
                    <span
                      className={`rounded px-2 py-1 text-xs font-medium ${
                        preset.category === 'style'
                          ? 'bg-blue-500 text-white'
                          : preset.category === 'subject'
                            ? 'bg-green-500 text-white'
                            : 'bg-orange-500 text-white'
                      }`}
                    >
                      {preset.category === 'style' ? '风格' : preset.category === 'subject' ? '主题' : '自定义'}
                    </span>
                  </div>
                </div>

                {/* 信息区域 */}
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                    {preset.name}
                  </h3>

                  {preset.modelName && (
                    <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                      模型: {preset.modelName}
                    </p>
                  )}

                  <Tooltip content={preset.description || '无描述'} placement="top" hideDelay={100}>
                    <p className="mb-2 line-clamp-2 text-sm text-gray-600 dark:text-gray-400">
                      {preset.description || '无描述'}
                    </p>
                  </Tooltip>

                  {preset.loraConfig && preset.loraConfig.length > 0 && (
                    <div className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                      LoRA: {preset.loraConfig.length} 个
                    </div>
                  )}

                  {/* 参数摘要 */}
                  <div className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                    {preset.parameters.sampler} · {preset.parameters.steps}步 · {preset.parameters.width}x{preset.parameters.height}
                  </div>

                  {/* 操作按钮 - 固定在底部 */}
                  <div className="mt-auto flex gap-2 pt-2">
                    <button
                      onClick={() => handleApply(preset)}
                      className="flex-1 rounded bg-blue-500 px-3 py-2 text-sm text-white hover:bg-blue-600"
                    >
                      应用
                    </button>
                    <button
                      onClick={() => handleEdit(preset)}
                      className="rounded bg-gray-200 px-3 py-2 text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                    >
                      编辑
                    </button>
                    {/* 系统预设不显示删除按钮 */}
                    {!['动漫风格', '摄影风格', '油画风格', '水彩风格', '赛博朋克', '奇幻风景', '人像摄影', '概念艺术'].includes(preset.name) && (
                      <button
                        onClick={() => handleDelete(preset)}
                        className="rounded bg-red-500 px-3 py-2 text-sm text-white hover:bg-red-600"
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* 预设表单模态框 */}
      <PresetFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingPreset(null);
        }}
        onSave={handleSave}
        preset={editingPreset || undefined}
        title={editingPreset ? '编辑预设' : '新建预设'}
      />
    </div>
  );
};
