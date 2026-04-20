import { type FC, useState, useEffect, useRef } from 'react';

import { modelsApi, type Model } from '@/features/models/api/modelsApi';
import { quantizeApi } from '@/features/models/api/quantizeApi';
import { useTaskStore } from '@/shared/stores/taskStore';
import { Badge } from '@shared/components/ui/Badge';
import { Button } from '@shared/components/ui/Button';
import { Card, CardContent, CardHeader } from '@shared/components/ui/Card';
import { Input } from '@shared/components/ui/Input';
import { ProgressBar } from '@shared/components/ui/ProgressBar';
import { Select } from '@shared/components/ui/Select';
import { Spinner } from '@shared/components/ui/Spinner';

/**
 * 量化模型转换页面
 */
export const QuantizePage: FC = () => {
  // ✅ 使用全局任务 Store
  const { setCurrentTask, clearCurrentTask } = useTaskStore();

  // 状态管理
  const [inputModelPath, setInputModelPath] = useState('');
  const [outputPath, setOutputPath] = useState('');
  const [weightType, setWeightType] = useState('');
  const [tensorTypeRules, setTensorTypeRules] = useState('');
  const [convertName, setConvertName] = useState('');
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // ✅ 初始化时从 Store 恢复 taskId
  const { currentTaskId: restoredTaskId, currentMode: restoredMode, isGenerating: storeIsGenerating } = useTaskStore();
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (restoredTaskId && !taskId && restoredMode === 'quantize') {
      console.error('[Quantize] 🔄 从全局 Store 恢复 taskId:', restoredTaskId);
      setTaskId(restoredTaskId);
      setIsConverting(storeIsGenerating || true);
    }
  }, [restoredTaskId, restoredMode, taskId, storeIsGenerating]);

  // 自动滚动到日志底部
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollTop = logsEndRef.current.scrollHeight;
    }
  }, [logs]);

  // 模型列表
  const [models, setModels] = useState<Model[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);

  // 输入方式状态追踪
  const [inputSource, setInputSource] = useState<'dropdown' | 'browse' | 'manual' | null>(null);

  // 获取可用模型列表（过滤掉gguf格式）
  useEffect(() => {
    const fetchModels = async () => {
      setLoadingModels(true);
      try {
        const response = await modelsApi.getModels({
          page: 1,
          pageSize: 100,
          // 不限制type，获取所有类型的模型
        });
        console.log('[Quantize] API返回的模型数量:', response.data.length);
        // 过滤掉gguf格式的模型，只保留需要量化的模型
        const filteredModels = response.data.filter(model =>
          !model.path.toLowerCase().endsWith('.gguf')
        );
        console.log('[Quantize] 过滤后的模型数量:', filteredModels.length);
        if (filteredModels.length > 0) {
          console.log('[Quantize] 第一个模型:', filteredModels[0]);
          // 默认选中第一个模型
          setModels(filteredModels);
          setInputSource('dropdown');
          setInputModelPath(filteredModels[0].path);
          setOutputPath(getDefaultOutputPath(filteredModels[0].path, weightType));
        } else {
          setModels(filteredModels);
        }
      } catch (err) {
        console.error('[Quantize] 获取模型列表失败:', err);
      } finally {
        setLoadingModels(false);
      }
    };

    fetchModels();
  }, []);

  // SSE流式监听任务状态
  useEffect(() => {
    if (!taskId || !isConverting) {
      return;
    }

    console.log('[Quantize] 📡 建立SSE连接:', taskId);
    const eventSource = quantizeApi.createStream(taskId);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('[Quantize SSE] 收到消息:', data.type, data);

        if (data.type === 'connected') {
          console.log('[Quantize SSE] ✅ 连接已建立');
          // 使用 SSE 发送的初始日志
          if (data.logs && data.logs.length > 0) {
            setLogs(data.logs);
            console.error('[Quantize SSE] 加载初始日志:', data.logs.length, '行');
          }
        } else if (data.type === 'update') {
          setProgress(data.progress || 0);

          // 追加新增的日志
          if (data.logs && data.logs.length > 0) {
            setLogs((prev) => [...prev, ...data.logs]);
          }

          // 检查任务状态
          if (data.status === 'completed') {
            console.log('[Quantize SSE] ✅ 任务完成');
            setIsConverting(false);
            setSuccess(true);
            clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
            eventSource.close();
          } else if (data.status === 'failed') {
            console.error('[Quantize SSE] ❌ 任务失败:', data.error);
            setIsConverting(false);
            setError(data.error || '转换失败');
            clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
            eventSource.close();
          }
        } else if (data.type === 'error') {
          console.error('[Quantize SSE] ❌ 错误:', data.error);
          setIsConverting(false);
          setError(data.error || 'SSE连接错误');
          eventSource.close();
        }
      } catch (err) {
        console.error('[Quantize SSE] 解析消息失败:', err);
      }
    };

    eventSource.onerror = (err) => {
      console.error('[Quantize SSE] 连接错误:', err);
      eventSource.close();
    };

    return () => {
      console.log('[Quantize SSE] 🔌 关闭SSE连接');
      eventSource.close();
    };
  }, [taskId, isConverting]);

  // 生成默认输出路径
  const getDefaultOutputPath = (inputPath: string, weightType: string): string => {
    if (!inputPath) {
      return '';
    }

    // 如果未指定权重类型，使用 'default' 作为占位符
    const quantType = weightType || 'default';

    // 提取文件目录和文件名（不含扩展名）
    const lastSlashIndex = inputPath.lastIndexOf('/');
    const dir = lastSlashIndex !== -1 ? inputPath.substring(0, lastSlashIndex) : '.';
    const baseName = inputPath.substring(lastSlashIndex + 1);
    const nameWithoutExt = baseName.replace(/\.(safetensors|sft|pth|ckpt|pt)$/i, '');

    // 格式：原名称_量化参数.gguf
    return `${dir}/${nameWithoutExt}_${quantType}.gguf`;
  };

  // 从下拉框选择模型
  const handleModelSelect = (path: string) => {
    setInputSource('dropdown');
    setInputModelPath(path);
  };

  // 从文件浏览选择
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setInputSource('browse');
      // 注意：浏览器环境下无法获取完整路径，只能获取文件名
      // 如果是Electron/Tauri环境，可以使用原生API获取完整路径
      setInputModelPath(file.name);
    }
  };

  // 手动输入模型路径
  const handleManualInput = (path: string) => {
    setInputSource('manual');
    setInputModelPath(path);
  };

  // 当输入模型或权重类型改变时，自动生成输出路径
  useEffect(() => {
    if (inputModelPath && inputSource === 'dropdown') {
      setOutputPath(getDefaultOutputPath(inputModelPath, weightType));
    } else if (inputSource === 'manual') {
      // 切换到手动输入时清空输出路径
      setOutputPath('');
    }
  }, [inputModelPath, weightType, inputSource]);

  // 切换输入方式时清空输入路径
  const handleInputSourceChange = (source: 'dropdown' | 'manual') => {
    setInputSource(source);
    if (source === 'manual') {
      setInputModelPath('');
    } else if (source === 'dropdown' && models.length > 0) {
      // 切换回下拉框时重新选中第一个模型
      setInputModelPath(models[0].path);
    }
  };

  // 开始转换
  const handleConvert = async () => {
    if (!inputModelPath) {
      setError('请选择输入模型');
      return;
    }

    if (!weightType) {
      setError('请选择量化类型');
      return;
    }

    // 如果未指定输出路径，使用默认生成路径
    const finalOutputPath = outputPath || getDefaultOutputPath(inputModelPath, weightType);
    if (!finalOutputPath) {
      setError('无法生成输出路径，请检查输入模型路径和量化类型');
      return;
    }

    setError(null);
    setSuccess(false);
    setLogs([]);
    setProgress(0);
    setIsConverting(true);

    try {
      const response = await quantizeApi.convert({
        inputModelPath,
        outputPath: finalOutputPath,
        weightType,
        tensorTypeRules: tensorTypeRules || undefined,
        convertName: convertName || undefined,
      });

      if (response.success) {
        setTaskId(response.taskId);
        setCurrentTask(response.taskId, 'quantize'); // ✅ 保存到全局 Store
        console.log('[Quantize] 任务启动成功:', response.taskId);
      } else {
        throw new Error(response.error || '启动任务失败');
      }
    } catch (err: any) {
      setIsConverting(false);
      setError(err.message || '转换失败');
      console.error('[Quantize] 转换失败:', err);
    }
  };

  // 取消转换
  const handleCancel = async () => {
    if (!taskId) {
      return;
    }

    try {
      await quantizeApi.cancel(taskId);
      setIsConverting(false);
      setTaskId(null);
      clearCurrentTask(); // ✅ 清除全局 Store 中的 taskId
      setLogs((prev) => [...prev, '任务已取消']);
    } catch (err) {
      console.error('[Quantize] 取消任务失败:', err);
    }
  };

  // 重置表单
  const handleReset = () => {
    setInputModelPath('');
    setOutputPath('');
    setWeightType('');
    setTensorTypeRules('');
    setConvertName('');
    setLogs([]);
    setProgress(0);
    setTaskId(null);
    setError(null);
    setSuccess(false);
    setIsConverting(false);
  };

  return (
    <div className="p-6">
      {/* 标题区 */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">量化模型转换</h1>
        <Badge variant={isConverting ? 'warning' : success ? 'success' : 'default'}>
          {isConverting ? '转换中' : success ? '已完成' : '就绪'}
        </Badge>
      </div>

      {/* 输入模型选择卡片 */}
      <Card className="mb-6">
        <CardHeader>
          <h3 className="text-lg font-semibold">选择输入模型</h3>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 输入方式选择：单选按钮 */}
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="inputSource"
                value="dropdown"
                checked={inputSource === 'dropdown'}
                onChange={() => handleInputSourceChange('dropdown')}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium">从已扫描的模型中选择</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="inputSource"
                value="manual"
                checked={inputSource === 'manual'}
                onChange={() => handleInputSourceChange('manual')}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium">手动输入/浏览模型文件</span>
            </label>
          </div>

          {/* 方式一：下拉选择已扫描的模型 */}
          {inputSource === 'dropdown' && (
            <div>
              <Select
                value={inputModelPath}
                onChange={(e) => handleModelSelect(e.target.value)}
                disabled={loadingModels || isConverting}
                options={[
                  {
                    value: '',
                    label: loadingModels
                      ? '加载中...'
                      : models.length === 0
                      ? '暂无可用模型'
                      : '选择模型文件',
                  },
                  ...models.map((model) => ({
                    value: model.path,
                    label: model.name,
                  })),
                ]}
              />
              {models.length === 0 && !loadingModels && (
                <p className="mt-2 text-xs text-yellow-600 dark:text-yellow-400">
                  ⚠️ 请先在模型管理中扫描并添加 stable-diffusion 类型的模型
                </p>
              )}
            </div>
          )}

          {/* 方式二：文件浏览 + 手动输入 */}
          {inputSource === 'manual' && (
            <div>
              <div className="flex gap-2">
                <Input
                  placeholder="/path/to/model.safetensors"
                  value={inputModelPath}
                  onChange={(e) => handleManualInput(e.target.value)}
                  disabled={isConverting}
                  className="flex-1"
                />
                <input
                  type="file"
                  id="model-file-select"
                  accept=".safetensors,.sft,.pth,.ckpt,.pt"
                  onChange={handleFileSelect}
                  disabled={isConverting}
                  className="hidden"
                />
                <label
                  htmlFor="model-file-select"
                  className={`whitespace-nowrap rounded-lg bg-gray-200 px-4 py-2 text-center text-sm text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 ${
                    isConverting
                      ? 'cursor-not-allowed opacity-50'
                      : 'cursor-pointer'
                  }`}
                >
                  浏览
                </label>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 量化参数配置 */}
      <Card className="mb-6">
        <CardHeader>
          <h3 className="text-lg font-semibold">量化参数</h3>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 权重类型 */}
          <div className="space-y-2">
            <label className="text-sm font-medium">权重类型</label>
            <Select
              value={weightType}
              onChange={(e) => setWeightType(e.target.value)}
              disabled={isConverting}
              options={[
                { value: '', label: '默认 (使用模型原始类型)' },
                { value: 'f32', label: 'F32 (32-bit float)' },
                { value: 'f16', label: 'F16 (16-bit float)' },
                { value: 'q4_0', label: 'Q4_0 (4-bit quantized)' },
                { value: 'q4_1', label: 'Q4_1 (4-bit quantized)' },
                { value: 'q5_0', label: 'Q5_0 (5-bit quantized)' },
                { value: 'q5_1', label: 'Q5_1 (5-bit quantized)' },
                { value: 'q8_0', label: 'Q8_0 (8-bit quantized)' },
                { value: 'q2_K', label: 'Q2_K (2-bit K-quants)' },
                { value: 'q3_K', label: 'Q3_K (3-bit K-quants)' },
                { value: 'q4_K', label: 'Q4_K (4-bit K-quants)' },
              ]}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              全局权重类型。如果未指定，默认使用权重文件的原始类型
            </p>
          </div>

          {/* Tensor 类型规则 */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Tensor 类型规则 (可选)</label>
            <Input
              placeholder="如：^vae\\.=f16,model\\.=q8_0"
              value={tensorTypeRules}
              onChange={(e) => setTensorTypeRules(e.target.value)}
              disabled={isConverting}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              按 Tensor 模式设置权重类型。例如：^vae\\.=f16,model\\.=q8_0 表示 VAE 使用 F16，模型使用 Q8_0
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 额外参数 */}
      <Card className="mb-6">
        <CardHeader>
          <h3 className="text-lg font-semibold">高级选项</h3>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium">Tensor名称过滤 (可选)</label>
            <Input
              placeholder="仅转换匹配的tensor名称"
              value={convertName}
              onChange={(e) => setConvertName(e.target.value)}
              disabled={isConverting}
            />
            <p className="mt-1 text-xs text-gray-500">留空则转换所有tensor</p>
          </div>
        </CardContent>
      </Card>

      {/* 输出配置卡片 */}
      <Card className="mb-6">
        <CardHeader>
          <h3 className="text-lg font-semibold">输出配置</h3>
        </CardHeader>
        <CardContent>
          <Input
            placeholder="输出文件路径 (如: /path/to/model_q4_0.gguf)"
            value={outputPath}
            onChange={(e) => setOutputPath(e.target.value)}
            disabled={isConverting}
          />
          <p className="mt-2 text-sm text-gray-500">
            留空则自动生成:{' '}
            {getDefaultOutputPath(inputModelPath, weightType) || '请先选择模型和量化类型'}
          </p>
        </CardContent>
      </Card>

      {/* 操作按钮 */}
      <div className="mb-6 flex gap-4">
        <Button onClick={handleConvert} disabled={!inputModelPath || isConverting} size="lg">
          {isConverting ? (
            <>
              <Spinner size="sm" className="mr-2" />
              转换中...
            </>
          ) : (
            '开始转换'
          )}
        </Button>
        <Button variant="secondary" onClick={handleCancel} disabled={!isConverting} size="lg">
          取消
        </Button>
        <Button variant="secondary" onClick={handleReset} disabled={isConverting} size="lg">
          重置
        </Button>
      </div>

      {/* 错误提示 */}
      {error && (
        <Card className="mb-6 border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20">
          <CardContent className="pt-6">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* 成功提示 */}
      {success && (
        <Card className="mb-6 border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20">
          <CardContent className="pt-6">
            <p className="text-sm text-green-600 dark:text-green-400">
              ✓ 转换完成! 输出文件:{' '}
              {outputPath || getDefaultOutputPath(inputModelPath, weightType)}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 进度显示 */}
      {(isConverting || success) && (
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold">转换日志</h3>
          </CardHeader>
          <CardContent>
            {isConverting && (
              <>
                <ProgressBar value={progress} className="mb-4" />
                <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">进度: {progress}%</p>
              </>
            )}
            <div
              ref={logsEndRef}
              className="h-64 overflow-x-auto overflow-y-auto rounded border border-gray-200 bg-[#0d1117] p-4 font-mono text-xs dark:border-gray-700"
            >
              {logs.length === 0 ? (
                <p className="text-gray-500">等待日志输出...</p>
              ) : (
                logs.map((log, idx) => {
                  // 简单的 ANSI 颜色解析
                  const content = log;
                  let colorClass = 'text-green-400';

                  if (content.includes('[ERROR]') || content.includes('Error')) {
                    colorClass = 'text-red-400';
                  } else if (content.includes('[WARN]') || content.includes('Warning')) {
                    colorClass = 'text-yellow-400';
                  } else if (content.includes('[INFO]')) {
                    colorClass = 'text-blue-400';
                  }

                  return (
                    <div key={idx} className={`mb-1 whitespace-nowrap ${colorClass}`}>
                      {content}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
