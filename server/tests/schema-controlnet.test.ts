import { describe, it, expect } from 'vitest';
import { txt2ImgSchema } from '../src/routes/generation/schema';

describe('ControlNet Schema 验证', () => {
  it('应该在不提供 controlNet 时验证通过', () => {
    const validData = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
    };

    const result = txt2ImgSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('应该在提供完整 controlNet 配置时验证通过', () => {
    const validData = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      controlNet: {
        modelPath: '/path/to/controlnet.safetensors',
        imagePath: '/path/to/control.png',
        strength: 0.9,
        canny: true,
      },
    };

    const result = txt2ImgSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('应该在只提供 imagePath 缺少 modelPath 时验证失败', () => {
    const invalidData = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      controlNet: {
        imagePath: '/path/to/control.png',
        strength: 0.9,
      },
    };

    const result = txt2ImgSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
    if (!result.success) {
      // Zod 会先检查必填字段，所以错误信息可能是 "Required"
      const errorMessage = result.error.issues[0]?.message || '';
      expect(errorMessage).toMatch(/ControlNet 模型路径|Required/);
    }
  });

  it('应该在 strength 超出范围时验证失败', () => {
    const invalidData = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      controlNet: {
        modelPath: '/path/to/controlnet.safetensors',
        imagePath: '/path/to/control.png',
        strength: 1.5, // 超出最大值 1.0
      },
    };

    const result = txt2ImgSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.code).toBe('too_big');
    }
  });

  it('应该使用默认的 strength 值 0.9', () => {
    const validData = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      controlNet: {
        modelPath: '/path/to/controlnet.safetensors',
        imagePath: '/path/to/control.png',
      },
    };

    const result = txt2ImgSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.controlNet?.strength).toBe(0.9);
    }
  });

  it('应该使用默认的 canny 值 false', () => {
    const validData = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      controlNet: {
        modelPath: '/path/to/controlnet.safetensors',
        imagePath: '/path/to/control.png',
        strength: 0.8,
      },
    };

    const result = txt2ImgSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.controlNet?.canny).toBe(false);
    }
  });
});
