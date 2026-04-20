import axios from 'axios';
import { useEffect, useState, type FC } from 'react';

import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { useSettingsStore } from '../../../shared/stores/settingsStore';
import { modelApi } from '../api/modelApi';
import { ControlNetModelCard } from '../components/ControlNetModelCard';
import { LlmModelCard } from '../components/LlmModelCard';
import { ModelCard } from '../components/ModelCard';
import { ModelConfigModal } from '../components/ModelConfigModal';
import { PhotoMakerModelCard } from '../components/PhotoMakerModelCard';
import ScrollableTabs from '../components/ScrollableTabs';
import { TaeModelCard } from '../components/TaeModelCard';
import { UpscaleModelCard } from '../components/UpscaleModelCard';
import { VaeModelCard } from '../components/VaeModelCard';
import { useControlNetModels } from '../hooks/useControlNetModels';
import { useLlmModels } from '../hooks/useLlmModels';
import { useModelDir } from '../hooks/useModelDir';
import { useModels } from '../hooks/useModels';
import { usePhotoMakerModels } from '../hooks/usePhotoMakerModels';
import { useTaeModels } from '../hooks/useTaeModels';
import { useUpscaleModels } from '../hooks/useUpscaleModels';
import { useVaeModels } from '../hooks/useVaeModels';

type TabType = 'diffusion' | 'vae' | 'tae' | 'llm' | 'lora' | 'upscale' | 'photomaker' | 'controlnet';

/**
 * 模型管理页面 - 四个标签页结构
 */
export const ModelsPage: FC = () => {
  // 标签页状态
  const [activeTab, setActiveTab] = useState<TabType>('diffusion');

  // 扩散模型
  const {
    models,
    loading: loadingModels,
    error: errorModels,
    pagination,
    fetchModels,
    scanModels,
    loadModel,
    unloadModel,
    setDefaultModel,
    deleteModel,
  } = useModels();

  // VAE 模型
  const {
    vaeModels,
    loading: loadingVae,
    error: errorVae,
    scanVaeModels,
    deleteVaeModel,
  } = useVaeModels();

  // LLM 模型
  const {
    llmModels,
    loading: loadingLlm,
    error: errorLlm,
    scanLlmModels,
    deleteLlmModel,
  } = useLlmModels();

  // 超分模型
  const {
    upscaleModels,
    loading: loadingUpscale,
    error: errorUpscale,
    fetchUpscaleModels,
    scanUpscaleModels,
    deleteUpscaleModel,
  } = useUpscaleModels();

  // PhotoMaker 模型
  const {
    photoMakerModels,
    loading: loadingPhotoMaker,
    error: errorPhotoMaker,
    fetchPhotoMakerModels,
    scanPhotoMakerModels,
    deletePhotoMakerModel,
  } = usePhotoMakerModels();

  // TAE 模型
  const {
    taeModels,
    loading: loadingTae,
    error: errorTae,
    scanTaeModels,
    deleteTaeModel,
  } = useTaeModels();

  // ControlNet 模型
  const {
    controlNetModels,
    loading: loadingControlNet,
    error: errorControlNet,
    fetchControlNetModels,
    scanControlNetModels,
    deleteControlNetModel,
  } = useControlNetModels();

  // LoRA 模型
  const [loraModels, setLoraModels] = useState<any[]>([]);
  const [loadingLora, setLoadingLora] = useState(false);
  const [errorLora, setErrorLora] = useState<string | null>(null);

  const { modelDir, setModelDir } = useModelDir();
  const { settings } = useSettingsStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [configuringModel, setConfiguringModel] = useState<any>(null);
  const [vaeDir, setVaeDir] = useState('');
  const [taeDir, setTaeDir] = useState('');
  const [llmDir, setLlmDir] = useState('');
  const [loraDir, setLoraDir] = useState('');
  const [upscaleDir, setUpscaleDir] = useState('');
  const [photoMakerDir, setPhotoMakerDir] = useState('');
  const [controlNetDir, setControlNetDir] = useState('');

  // 从系统设置加载VAE、LLM、LoRA、超分、PhotoMaker和ControlNet模型默认路径
  useEffect(() => {
    if (settings) {
      setVaeDir(settings['paths.vaeModelDir'] || '');
      setTaeDir(settings['paths.taeModelDir'] || '');
      setLlmDir(settings['paths.textEncoderDir'] || '');
      setLoraDir(settings['paths.loraDir'] || '');
      setUpscaleDir(settings['paths.upscaleModelDir'] || '');
      setPhotoMakerDir(settings['paths.photoMakerDir'] || './photo-maker-models');
      setControlNetDir(settings['paths.controlnetDir'] || './controlnet');
    }
  }, [settings]);

  // LoRA 相关函数
  const fetchLoraModels = async () => {
    try {
      setLoadingLora(true);
      setErrorLora(null);
      const response = await axios.get('/api/v1/lora/models');
      setLoraModels(response.data.data || []);
    } catch (err: any) {
      setErrorLora(err.response?.data?.error || '获取 LoRA 模型失败');
    } finally {
      setLoadingLora(false);
    }
  };

  const scanLoraModelsHandler = async (directory: string) => {
    try {
      setLoadingLora(true);
      setErrorLora(null);
      await axios.post('/api/v1/lora/models/scan', { directory });
      await fetchLoraModels();
    } catch (err: any) {
      setErrorLora(err.response?.data?.error || '扫描失败');
      throw err;
    } finally {
      setLoadingLora(false);
    }
  };

  const deleteLoraModelHandler = async (id: number) => {
    try {
      setLoadingLora(true);
      setErrorLora(null);
      await axios.delete(`/api/v1/lora/models/${id}`);
      await fetchLoraModels();
    } catch (err: any) {
      setErrorLora(err.response?.data?.error || '删除失败');
      throw err;
    } finally {
      setLoadingLora(false);
    }
  };

  // 初始加载 LoRA 模型列表
  useEffect(() => {
    fetchLoraModels();
  }, []);

  // 处理扫描
  const handleScan = async () => {
    try {
      setIsScanning(true);
      if (activeTab === 'diffusion') {
        await scanModels(modelDir);
      } else if (activeTab === 'vae') {
        await scanVaeModels(vaeDir);
      } else if (activeTab === 'tae') {
        await scanTaeModels(taeDir);
      } else if (activeTab === 'llm') {
        await scanLlmModels(llmDir);
      } else if (activeTab === 'lora') {
        await scanLoraModelsHandler(loraDir);
      } else if (activeTab === 'upscale') {
        await scanUpscaleModels(upscaleDir);
      } else if (activeTab === 'photomaker') {
        await scanPhotoMakerModels(photoMakerDir);
      } else if (activeTab === 'controlnet') {
        await scanControlNetModels(controlNetDir);
      }
    } catch (err) {
      console.error('扫描失败:', err);
    } finally {
      setIsScanning(false);
    }
  };

  // 处理搜索
  const handleSearch = () => {
    if (activeTab === 'diffusion') {
      fetchModels({ search: searchTerm });
    }
  };

  // 处理删除确认
  const handleDelete = async (id: number, name: string, type: TabType) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`确定要删除模型 "${name}" 吗？\n\n此操作仅从数据库移除记录，不会删除文件。`)) {
      return;
    }
    try {
      if (type === 'diffusion') {
        await deleteModel(id);
      } else if (type === 'vae') {
        await deleteVaeModel(id);
      } else if (type === 'tae') {
        await deleteTaeModel(id);
      } else if (type === 'llm') {
        await deleteLlmModel(id);
      } else if (type === 'lora') {
        await deleteLoraModelHandler(id);
      } else if (type === 'upscale') {
        await deleteUpscaleModel(id);
      } else if (type === 'photomaker') {
        await deletePhotoMakerModel(id);
      } else if (type === 'controlnet') {
        await deleteControlNetModel(id);
      }
    } catch (err) {
      console.error('删除失败:', err);
    }
  };

  // 打开配置弹窗
  const handleOpenConfig = (model: any) => {
    setConfiguringModel(model);
    setConfigModalOpen(true);
  };

  // 保存配置（包括架构类型）
  const handleSaveConfig = async (
    vaePath: string,
    taePath: string,
    llmPath: string,
    architectureType: 'separated' | 'integrated'
  ) => {
    if (!configuringModel) {
      return;
    }

    try {
      // 1. 更新架构类型
      if (configuringModel.architectureType !== architectureType) {
        await modelApi.updateArchitectureType(configuringModel.id, architectureType);
      }

      // 2. 只有分离模型才保存 VAE、TAE 和 LLM 配置
      if (architectureType === 'separated') {
        await modelApi.updateModelConfig(configuringModel.id, { vaePath, taePath, llmPath });
      }

      await fetchModels(); // 刷新模型列表
    } catch (err) {
      console.error('更新配置失败:', err);
      throw err; // 重新抛出错误以便弹窗处理
    }
  };

  // 获取当前标签页的加载状态和错误
  const getCurrentState = () => {
    switch (activeTab) {
      case 'diffusion':
        return { loading: loadingModels, error: errorModels };
      case 'vae':
        return { loading: loadingVae, error: errorVae };
      case 'tae':
        return { loading: loadingTae, error: errorTae };
      case 'llm':
        return { loading: loadingLlm, error: errorLlm };
      case 'lora':
        return { loading: loadingLora, error: errorLora };
      case 'upscale':
        return { loading: loadingUpscale, error: errorUpscale };
      case 'photomaker':
        return { loading: loadingPhotoMaker, error: errorPhotoMaker };
      case 'controlnet':
        return { loading: loadingControlNet, error: errorControlNet };
      default:
        return { loading: false, error: null };
    }
  };

  const { loading, error } = getCurrentState();

  // 获取当前目录
  const getCurrentDir = () => {
    switch (activeTab) {
      case 'diffusion':
        return { dir: modelDir, setDir: setModelDir };
      case 'vae':
        return { dir: vaeDir, setDir: setVaeDir };
      case 'tae':
        return { dir: taeDir, setDir: setTaeDir };
      case 'llm':
        return { dir: llmDir, setDir: setLlmDir };
      case 'lora':
        return { dir: loraDir, setDir: setLoraDir };
      case 'upscale':
        return { dir: upscaleDir, setDir: setUpscaleDir };
      case 'photomaker':
        return { dir: photoMakerDir, setDir: setPhotoMakerDir };
      case 'controlnet':
        return { dir: controlNetDir, setDir: setControlNetDir };
      default:
        return { dir: '', setDir: () => {} };
    }
  };

  const { dir: currentDir, setDir: setCurrentDir } = getCurrentDir();

  // 标签页配置
  const tabs: Array<{ key: TabType; label: string; icon: string }> = [
    { key: 'diffusion', label: '扩散模型', icon: '🎨' },
    { key: 'vae', label: 'VAE模型', icon: '🖼️' },
    { key: 'tae', label: 'TAE模型', icon: '⚡' },
    { key: 'llm', label: 'LLM模型', icon: '🧠' },
    { key: 'lora', label: 'LoRA模型', icon: '⚡' },
    { key: 'upscale', label: '超分模型', icon: '🔍' },
    { key: 'photomaker', label: 'PhotoMaker模型', icon: '📸' },
    { key: 'controlnet', label: 'ControlNet模型', icon: '🎯' },
  ];

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-7xl">
        {/* 标题 */}
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900 dark:text-gray-100">模型管理</h1>
          <p className="text-gray-600 dark:text-gray-400">
            扫描、加载、切换和管理 Stable Diffusion 相关模型
          </p>
        </div>

        {/* 标签页导航 */}
        <ScrollableTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />

        {/* LoRA 标签页 */}
        {activeTab === 'lora' && (
          <>
            {/* 操作栏 */}
            <div className="mb-6 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-[300px] flex-1">
                  <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    模型目录
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={loraDir}
                      onChange={(e) => setLoraDir(e.target.value)}
                      placeholder="输入 LoRA 模型目录路径"
                      className="flex-1"
                    />
                    <Button onClick={handleScan} disabled={isScanning} size="sm">
                      {isScanning ? <Spinner size="sm" /> : '扫描'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 错误提示 */}
            {errorLora && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">错误</h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{errorLora}</p>
                  </div>
                  <button
                    onClick={() => fetchLoraModels()}
                    className="text-red-500 hover:text-red-700"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* 模型列表 */}
            {loadingLora ? (
              <div className="flex justify-center py-12">
                <Spinner size="lg" />
              </div>
            ) : loraModels.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-12 text-center dark:bg-gray-800">
                <p className="text-gray-600 dark:text-gray-400">暂无 LoRA 模型，请扫描目录</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {loraModels.map((model) => (
                  <div
                    key={model.id}
                    className="flex h-full flex-col rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800"
                  >
                    <div className="mb-3 flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                          {model.name}
                        </h3>
                        {model.description && (
                          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                            {model.description}
                          </p>
                        )}
                      </div>
                      <Badge variant={model.isActive ? 'success' : 'default'}>
                        {model.isActive ? '激活' : '禁用'}
                      </Badge>
                    </div>

                    <div className="flex-1 space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex justify-between">
                        <span>大小：</span>
                        <span className="font-medium">
                          {model.fileSize
                            ? `${(model.fileSize / (1024 * 1024)).toFixed(2)} MB`
                            : '未知'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>使用次数：</span>
                        <span className="font-medium">{model.usageCount || 0}</span>
                      </div>
                      <div className="truncate">
                        <span className="text-gray-500">路径：</span>
                        <span className="ml-1 text-xs">{model.path}</span>
                      </div>
                    </div>

                    <div className="mt-auto pt-4">
                      <Button
                        className="w-full"
                        variant="danger"
                        size="sm"
                        onClick={() => handleDelete(model.id, model.name, 'lora')}
                        disabled={loadingLora}
                      >
                        删除
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* 超分模型标签页 */}
        {activeTab === 'upscale' && (
          <>
            {/* 操作栏 */}
            <div className="mb-6 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-[300px] flex-1">
                  <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    模型目录
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={upscaleDir}
                      onChange={(e) => setUpscaleDir(e.target.value)}
                      placeholder="输入超分模型目录路径"
                      className="flex-1"
                    />
                    <Button onClick={handleScan} disabled={isScanning} size="sm">
                      {isScanning ? <Spinner size="sm" /> : '扫描'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 错误提示 */}
            {errorUpscale && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">错误</h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{errorUpscale}</p>
                  </div>
                  <button
                    onClick={() => fetchUpscaleModels()}
                    className="text-red-500 hover:text-red-700"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* 模型列表 */}
            {loadingUpscale ? (
              <div className="flex justify-center py-12">
                <Spinner size="lg" />
              </div>
            ) : upscaleModels.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-12 text-center dark:bg-gray-800">
                <p className="text-gray-600 dark:text-gray-400">暂无超分模型，请扫描目录</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {upscaleModels.map((model) => (
                  <UpscaleModelCard
                    key={model.id}
                    model={model}
                    isLoading={loadingUpscale}
                    onDelete={() => handleDelete(model.id, model.name, 'upscale')}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* PhotoMaker 模型标签页 */}
        {activeTab === 'photomaker' && (
          <>
            {/* 操作栏 */}
            <div className="mb-6 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-[300px] flex-1">
                  <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    模型目录
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={photoMakerDir}
                      onChange={(e) => setPhotoMakerDir(e.target.value)}
                      placeholder="输入 PhotoMaker 模型目录路径"
                      className="flex-1"
                    />
                    <Button onClick={handleScan} disabled={isScanning} size="sm">
                      {isScanning ? <Spinner size="sm" /> : '扫描'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 错误提示 */}
            {errorPhotoMaker && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">错误</h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{errorPhotoMaker}</p>
                  </div>
                  <button
                    onClick={() => fetchPhotoMakerModels()}
                    className="text-red-500 hover:text-red-700"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* 模型列表 */}
            {loadingPhotoMaker ? (
              <div className="flex justify-center py-12">
                <Spinner size="lg" />
              </div>
            ) : photoMakerModels.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-12 text-center dark:bg-gray-800">
                <p className="text-gray-600 dark:text-gray-400">暂无 PhotoMaker 模型，请扫描目录</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {photoMakerModels.map((model) => (
                  <PhotoMakerModelCard
                    key={model.id}
                    model={model}
                    isLoading={loadingPhotoMaker}
                    onDelete={() => handleDelete(model.id, model.name, 'photomaker')}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* ControlNet 标签页 */}
        {activeTab === 'controlnet' && (
          <>
            {/* 操作栏 */}
            <div className="mb-6 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-[300px] flex-1">
                  <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    模型目录
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={controlNetDir}
                      onChange={(e) => setControlNetDir(e.target.value)}
                      placeholder="输入 ControlNet 模型目录路径"
                      className="flex-1"
                    />
                    <Button onClick={handleScan} disabled={isScanning} size="sm">
                      {isScanning ? <Spinner size="sm" /> : '扫描'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 错误提示 */}
            {errorControlNet && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">错误</h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{errorControlNet}</p>
                  </div>
                  <button
                    onClick={() => fetchControlNetModels()}
                    className="text-red-500 hover:text-red-700"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* 模型列表 */}
            {loadingControlNet ? (
              <div className="flex justify-center py-12">
                <Spinner size="lg" />
              </div>
            ) : controlNetModels.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-12 text-center dark:bg-gray-800">
                <p className="text-gray-600 dark:text-gray-400">暂无 ControlNet 模型，请扫描目录</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {controlNetModels.map((model) => (
                  <ControlNetModelCard
                    key={model.id}
                    model={model}
                    isLoading={loadingControlNet}
                    onDelete={() => handleDelete(model.id, model.name, 'controlnet')}
                  />
                ))}
              </div>
            )}
          </>
        )}
        {activeTab !== 'lora' && activeTab !== 'upscale' && activeTab !== 'photomaker' && activeTab !== 'controlnet' && (
          <>
            {/* 操作栏 */}
            <div className="mb-6 rounded-lg bg-white p-4 shadow dark:bg-gray-800">
              <div className="flex flex-wrap items-end gap-4">
                {/* 扫描路径输入 */}
                <div className="min-w-[300px] flex-1">
                  <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    模型目录
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={currentDir}
                      onChange={(e) => setCurrentDir(e.target.value)}
                      placeholder={`输入${activeTab === 'diffusion' ? '扩散' : activeTab.toUpperCase()}模型目录路径`}
                      className="flex-1"
                    />
                    <Button onClick={handleScan} disabled={isScanning} size="sm">
                      {isScanning ? <Spinner size="sm" /> : '扫描'}
                    </Button>
                  </div>
                </div>

                {/* 搜索框（仅扩散模型） */}
                {activeTab === 'diffusion' && (
                  <div className="w-64">
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                      搜索
                    </label>
                    <div className="flex gap-2">
                      <Input
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="搜索模型..."
                        onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                      />
                      <Button variant="secondary" onClick={handleSearch}>
                        🔍
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 错误提示 */}
            {error && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-red-800 dark:text-red-200">错误</h3>
                    <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                  </div>
                  <button
                    onClick={() => {
                      if (activeTab === 'diffusion') {
                        fetchModels();
                      }
                    }}
                    className="text-red-500 hover:text-red-700 dark:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* 统计信息 */}
            {activeTab === 'diffusion' && (
              <div className="mb-4 flex items-center justify-between">
                <Badge variant="info">共 {pagination.total} 个模型</Badge>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  第 {pagination.page} / {pagination.totalPages} 页
                </div>
              </div>
            )}

            {/* 模型网格 */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Spinner size="lg" />
              </div>
            ) : activeTab === 'diffusion' && models.length === 0 ? (
              <div className="rounded-lg bg-white p-12 text-center shadow dark:bg-gray-800">
                <div className="mb-4 text-6xl">📦</div>
                <h3 className="mb-2 text-xl font-semibold text-gray-900 dark:text-gray-100">
                  暂无扩散模型
                </h3>
                <p className="mb-4 text-gray-600 dark:text-gray-400">
                  请输入模型目录路径并点击扫描按钮
                </p>
              </div>
            ) : activeTab === 'vae' && vaeModels.length === 0 ? (
              <div className="rounded-lg bg-white p-12 text-center shadow dark:bg-gray-800">
                <div className="mb-4 text-6xl">🖼️</div>
                <h3 className="mb-2 text-xl font-semibold text-gray-900 dark:text-gray-100">
                  暂无 VAE 模型
                </h3>
                <p className="mb-4 text-gray-600 dark:text-gray-400">
                  请输入 VAE 模型目录路径并点击扫描按钮
                </p>
              </div>
            ) : activeTab === 'llm' && llmModels.length === 0 ? (
              <div className="rounded-lg bg-white p-12 text-center shadow dark:bg-gray-800">
                <div className="mb-4 text-6xl">🧠</div>
                <h3 className="mb-2 text-xl font-semibold text-gray-900 dark:text-gray-100">
                  暂无 LLM 模型
                </h3>
                <p className="mb-4 text-gray-600 dark:text-gray-400">
                  请输入 LLM 模型目录路径并点击扫描按钮
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {activeTab === 'diffusion' &&
                  models.map((model) => (
                    <ModelCard
                      key={model.id}
                      model={model}
                      isLoading={loading}
                      onLoad={() => loadModel(model.id)}
                      onUnload={() => unloadModel(model.id)}
                      onSetDefault={() => setDefaultModel(model.id)}
                      onDelete={() => handleDelete(model.id, model.name, 'diffusion')}
                      onConfigure={() => handleOpenConfig(model)}
                    />
                  ))}
                {activeTab === 'vae' &&
                  vaeModels.map((model) => (
                    <VaeModelCard
                      key={model.id}
                      model={model}
                      isLoading={loading}
                      onDelete={() => handleDelete(model.id, model.name, 'vae')}
                    />
                  ))}
                {activeTab === 'tae' &&
                  taeModels.map((model) => (
                    <TaeModelCard
                      key={model.id}
                      model={model}
                      isLoading={loading}
                      onDelete={() => handleDelete(model.id, model.name, 'tae')}
                    />
                  ))}
                {activeTab === 'llm' &&
                  llmModels.map((model) => (
                    <LlmModelCard
                      key={model.id}
                      model={model}
                      isLoading={loading}
                      onDelete={() => handleDelete(model.id, model.name, 'llm')}
                    />
                  ))}
              </div>
            )}

            {/* 分页（仅扩散模型） */}
            {activeTab === 'diffusion' && pagination.totalPages > 1 && (
              <div className="mt-6 flex justify-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => fetchModels({ page: pagination.page - 1 })}
                  disabled={pagination.page <= 1}
                >
                  上一页
                </Button>
                <span className="flex items-center px-4 text-gray-600 dark:text-gray-400">
                  第 {pagination.page} 页 / 共 {pagination.totalPages} 页
                </span>
                <Button
                  variant="secondary"
                  onClick={() => fetchModels({ page: pagination.page + 1 })}
                  disabled={pagination.page >= pagination.totalPages}
                >
                  下一页
                </Button>
              </div>
            )}
          </>
        )}

        {/* 配置弹窗 */}
        {configuringModel && (
          <ModelConfigModal
            model={configuringModel}
            vaeModels={vaeModels}
            taeModels={taeModels}
            llmModels={llmModels}
            isOpen={configModalOpen}
            onClose={() => {
              setConfigModalOpen(false);
              setConfiguringModel(null);
            }}
            onSave={handleSaveConfig}
          />
        )}
      </div>
    </div>
  );
};
