import axios from 'axios';
import React, { useState } from 'react';

import { Button } from '../../../shared/components/ui/Button';
import { Slider } from '../../../shared/components/ui/Slider';
import { Switch } from '../../../shared/components/ui/Switch';

export interface PhotoMakerConfig {
  modelPath: string;
  idImagesDir: string;
  idEmbedPath?: string;
  styleStrength: number;
}

export interface PhotoMakerPanelProps {
  config: PhotoMakerConfig;
  onChange: (config: PhotoMakerConfig) => void;
  disabled?: boolean;
  availableModels?: Array<{ name: string; path: string }>;
  currentModel?: {
    name: string;
    architectureType?: string;
  };
}

/**
 * PhotoMaker 配置面板
 * 用于保持生成图像与参考人物的一致性
 */
export const PhotoMakerPanel: React.FC<PhotoMakerPanelProps> = ({
  config,
  onChange,
  disabled = false,
  availableModels = [],
  currentModel,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [uploadedIdImages, setUploadedIdImages] = useState<Array<{ name: string; url: string; path: string }>>([]);
  const [uploadingIdImages, setUploadingIdImages] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(true);

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  // 检测当前模型是否为 SDXL
  const isSDXLModel = currentModel?.architectureType === 'sdxl' ||
                      currentModel?.name.toLowerCase().includes('sdxl');

  const isPhotoMakerSupported = isSDXLModel;
  const showWarning = !isPhotoMakerSupported && enabled;
  const isDisabled = disabled || !isPhotoMakerSupported;

  const updateField = <K extends keyof PhotoMakerConfig>(field: K, value: PhotoMakerConfig[K]) => {
    onChange({ ...config, [field]: value });
  };

  // 处理ID图像目录选择
  const handleSelectIdImagesDir = async () => {
    try {
      // TODO: 实现文件选择对话框
      // 目前使用文本输入框作为替代方案
      const dirPath = window.prompt('请输入ID图像目录路径:');
      if (dirPath) {
        updateField('idImagesDir', dirPath);
      }
    } catch (error) {
      console.error('选择ID图像目录失败:', error);
      alert('选择目录失败');
    }
  };

  // 处理PhotoMaker模型选择
  const handleSelectModel = async () => {
    try {
      // TODO: 实现文件选择对话框
      const modelPath = window.prompt('请输入PhotoMaker模型路径:');
      if (modelPath) {
        updateField('modelPath', modelPath);
      }
    } catch (error) {
      console.error('选择PhotoMaker模型失败:', error);
      alert('选择模型失败');
    }
  };

  // 生成ID嵌入（可选功能）
  const handleGenerateIdEmbed = async () => {
    if (!config.idImagesDir) {
      console.warn('请先指定ID图像目录');
      return;
    }

    console.warn('PMV2 ID 嵌入生成功能开发中,敬请期待!\n\n此功能需要 Python 环境和 face_detect.py 脚本支持。');
  };

  // 处理 ID 图像上传
  const handleIdImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) {
      return;
    }

    if (files.length > 5) {
      console.warn('最多只能上传 5 张 ID 图像');
      return;
    }

    setUploadingIdImages(true);
    try {
      const timestamp = Date.now();
      const uploadedPaths: string[] = [];
      const previews: Array<{ name: string; url: string; path: string }> = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) {
          continue;
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('subdir', `photomaker/id_images/${timestamp}`);

        const response = await axios.post('/api/v1/files/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (response.data.success) {
          const filePath = response.data.data.path;
          uploadedPaths.push(filePath);
          previews.push({
            name: file.name,
            url: URL.createObjectURL(file),
            path: filePath,
          });
        }
      }

      if (uploadedPaths.length > 0) {
        // 设置 ID 图像目录为上传目录
        const idImagesDir = uploadedPaths[0].substring(0, uploadedPaths[0].lastIndexOf('/'));
        updateField('idImagesDir', idImagesDir);
        setUploadedIdImages(previews);
      }
    } catch (error) {
      console.error('上传 ID 图像失败:', error);
      console.warn('上传失败,请重试');
    } finally {
      setUploadingIdImages(false);
    }
  };

  // 移除已上传的图像
  const handleRemoveIdImage = (index: number) => {
    const newImages = [...uploadedIdImages];
    URL.revokeObjectURL(newImages[index].url);
    newImages.splice(index, 1);
    setUploadedIdImages(newImages);

    // 如果没有图像了,清空目录
    if (newImages.length === 0) {
      updateField('idImagesDir', '');
    }
  };

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
      {/* 标题栏 - 可点击折叠 */}
      <button
        type="button"
        onClick={toggleCollapse}
        className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">PhotoMaker 人像一致性</span>
        <span
          className={`transform transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
        >
          ▼
        </span>
      </button>

      {/* 内容区域 */}
      {!isCollapsed && (
        <div className="p-4">
          {/* Switch 开关 */}
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              启用 PhotoMaker
            </span>
            <Switch
              checked={enabled}
              onChange={setEnabled}
              size="md"
            />
          </div>

          {enabled && (
            <div className="mt-4 space-y-4">
          {/* SDXL 模型警告 */}
          {!isPhotoMakerSupported && (
            <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-900/20">
              <div className="flex items-start gap-2">
                <span className="text-orange-600 dark:text-orange-400">⚠️</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
                    PhotoMaker 仅支持 SDXL 模型
                  </p>
                  <p className="mt-1 text-xs text-orange-700 dark:text-orange-400">
                    当前模型 "{currentModel?.name}" 不是 SDXL 架构,PhotoMaker 功能已禁用。
                    请切换到 SDXL 模型以使用此功能。
                  </p>
                </div>
              </div>
            </div>
          )}

          {isPhotoMakerSupported && (
            <>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                通过参考人物图像保持生成结果的人像一致性
              </div>

              {/* PhotoMaker 模型路径 */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  PhotoMaker 模型
                </label>
                {availableModels.length > 0 ? (
                  <>
                    <select
                      value={config.modelPath}
                      onChange={(e) => updateField('modelPath', e.target.value)}
                      disabled={isDisabled}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    >
                      <option value="">请选择 PhotoMaker 模型</option>
                      {availableModels.map((model) => (
                        <option key={model.path} value={model.path}>
                          {model.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      从模型管理列表中选择 PhotoMaker 模型
                    </p>
                  </>
                ) : (
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-4 dark:border-orange-800 dark:bg-orange-900/20">
                    <p className="text-sm text-orange-700 dark:text-orange-400">
                      暂无可用的 PhotoMaker 模型，请先在「模型管理」页面扫描 PhotoMaker 模型
                    </p>
                  </div>
                )}
              </div>

              {/* ID 图像目录 */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  ID 图像目录
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.idImagesDir}
                    onChange={(e) => updateField('idImagesDir', e.target.value)}
                    placeholder="例如: /path/to/id_images"
                    disabled={isDisabled}
                    className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleSelectIdImagesDir}
                    disabled={isDisabled}
                  >
                    浏览
                  </Button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  包含参考人物图像的目录（支持多张图像）
                </p>
              </div>

              {/* ID 图像上传区域 */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  上传 ID 图像 (1-5 张)
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleIdImagesUpload}
                  disabled={isDisabled || uploadingIdImages}
                  className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                />

                {/* 预览缩略图 */}
                {uploadedIdImages.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {uploadedIdImages.map((img, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={img.url}
                          alt={img.name}
                          className="w-16 h-16 object-cover rounded-lg border border-gray-300 dark:border-gray-600"
                        />
                        <button
                          onClick={() => handleRemoveIdImage(index)}
                          disabled={isDisabled}
                          className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {uploadingIdImages && (
                  <p className="text-xs text-blue-600 dark:text-blue-400">上传中...</p>
                )}
              </div>

              {/* ID 嵌入路径（可选） */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  ID 嵌入路径（可选）
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.idEmbedPath || ''}
                    onChange={(e) => updateField('idEmbedPath', e.target.value || undefined)}
                    placeholder="例如: /path/to/id_embed.pt"
                    disabled={isDisabled}
                    className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleGenerateIdEmbed}
                    disabled={isDisabled || isUploading || !config.idImagesDir}
                  >
                    {isUploading ? '生成中...' : '生成嵌入'}
                  </Button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  预生成的ID嵌入文件，可加速生成过程（可选）
                </p>
              </div>

              {/* 风格强度 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    风格强度
                  </label>
                  <span className="text-xs text-gray-700 dark:text-gray-300">
                    {config.styleStrength.toFixed(1)}
                  </span>
                </div>
                <Slider
                  value={config.styleStrength}
                  onChange={(value) => updateField('styleStrength', value)}
                  min={0}
                  max={2}
                  step={0.1}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  控制参考人物特征的保留程度（0.0-2.0，默认 1.0）
                </p>
              </div>

              {/* 使用说明 - 保持绿色样式 */}
              <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                <p className="mb-1 font-medium">💡 使用提示:</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>ID图像目录应包含1-5张清晰的人物正面照片</li>
                  <li>建议在提示词中加入人物描述以增强效果</li>
                  <li>风格强度越高，生成结果越接近参考人物</li>
                  <li>首次使用时建议从默认值1.0开始调整</li>
                </ul>
              </div>
            </>
          )}
            </div>
          )}

          {!enabled && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              启用 PhotoMaker 以使用参考人物图像保持生成结果的人像一致性
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default PhotoMakerPanel;
