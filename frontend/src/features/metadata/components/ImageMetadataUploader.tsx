import React, { useState } from 'react';

import { metadataService, type ImageMetadata } from '@/services/metadataService';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';

interface Props {
  onMetadataExtracted?: (metadata: ImageMetadata) => void;
}

export const ImageMetadataUploader: React.FC<Props> = ({ onMetadataExtracted }) => {
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState<ImageMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      setError('请上传图片文件');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const extracted = await metadataService.extractFromImage(file);
      setMetadata(extracted);
      onMetadataExtracted?.(extracted);
    } catch (err: any) {
      console.error('提取元数据失败:', err);
      setError(err.message || '提取失败,请确保图片是由 Stable Diffusion 生成的');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyParams = () => {
    if (metadata) {
      onMetadataExtracted?.(metadata);
    }
  };

  return (
    <Card className="p-4">
      <h3 className="text-lg font-semibold mb-3">上传图片解析参数</h3>

      <input
        type="file"
        accept="image/png,image/jpeg"
        onChange={handleFileChange}
        disabled={loading}
        className="mb-3 w-full"
      />

      {loading && <div className="text-gray-500">解析中...</div>}

      {error && <div className="text-red-500 text-sm mt-2">{error}</div>}

      {metadata && (
        <div className="space-y-2 mt-3">
          <div>
            <strong>Prompt:</strong>
            <div className="text-sm text-gray-600 dark:text-gray-400 mt-1 break-words">
              {metadata.prompt}
            </div>
          </div>
          {metadata.negativePrompt && (
            <div>
              <strong>Negative:</strong>
              <div className="text-sm text-gray-600 dark:text-gray-400 mt-1 break-words">
                {metadata.negativePrompt}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <strong>Steps:</strong> {metadata.steps}
            </div>
            <div>
              <strong>CFG Scale:</strong> {metadata.cfgScale}
            </div>
            <div>
              <strong>Seed:</strong> {metadata.seed}
            </div>
            <div>
              <strong>Size:</strong> {metadata.width}x{metadata.height}
            </div>
            <div>
              <strong>Sampler:</strong> {metadata.sampler}
            </div>
            {metadata.clipSkip && (
              <div>
                <strong>Clip Skip:</strong> {metadata.clipSkip}
              </div>
            )}
          </div>
          {metadata.modelName && (
            <div className="text-sm">
              <strong>Model:</strong> {metadata.modelName}
            </div>
          )}

          <Button onClick={handleApplyParams} className="mt-3 w-full" variant="primary">
            应用这些参数
          </Button>
        </div>
      )}
    </Card>
  );
};
