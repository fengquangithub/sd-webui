import { describe, it, expect } from 'vitest';
import { CommandBuilder } from '../src/engine/commandBuilder';

describe('CommandBuilder ControlNet 参数映射', () => {
  const builder = new CommandBuilder('stable-diffusion');

  it('应该在 txt2img 命令中包含 controlNet 参数', () => {
    const params = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      outputDir: '/tmp/outputs',
      taskId: 'test-task-1',
      separatedArchitecture: false, // 使用传统架构
      controlNet: {
        imagePath: '/path/to/control.png',
        strength: 0.9,
      },
    };

    const command = builder.buildTxt2Img(params);
    const commandStr = command.join(' ');

    expect(commandStr).toContain('--control-image');
    expect(commandStr).toContain('/path/to/control.png');
    expect(commandStr).toContain('--control-strength');
    expect(commandStr).toContain('0.9');
  });

  it('应该在 canny=true 时包含 --canny 标志', () => {
    const params = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      outputDir: '/tmp/outputs',
      taskId: 'test-task-2',
      separatedArchitecture: false,
      controlNet: {
        imagePath: '/path/to/control.png',
        strength: 0.8,
        canny: true,
      },
    };

    const command = builder.buildTxt2Img(params);
    const commandStr = command.join(' ');

    expect(commandStr).toContain('--canny');
  });

  it('应该在 canny=false 时不包含 --canny 标志', () => {
    const params = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      outputDir: '/tmp/outputs',
      taskId: 'test-task-3',
      separatedArchitecture: false,
      controlNet: {
        imagePath: '/path/to/control.png',
        strength: 0.8,
        canny: false,
      },
    };

    const command = builder.buildTxt2Img(params);
    const commandStr = command.join(' ');

    expect(commandStr).not.toContain('--canny');
  });

  it('应该在 img2img 模式中也支持 controlNet', () => {
    const params = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      outputDir: '/tmp/outputs',
      taskId: 'test-task-4',
      inputImagePath: '/path/to/input.png',
      separatedArchitecture: false,
      controlNet: {
        imagePath: '/path/to/control.png',
        strength: 0.7,
      },
    };

    const command = builder.buildImg2Img(params);
    const commandStr = command.join(' ');

    expect(commandStr).toContain('--control-image');
    expect(commandStr).toContain('--control-strength');
  });

  it('应该在 inpaint 模式中也支持 controlNet', () => {
    const params = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      outputDir: '/tmp/outputs',
      taskId: 'test-task-5',
      inputImagePath: '/path/to/input.png',
      maskImagePath: '/path/to/mask.png',
      separatedArchitecture: false,
      controlNet: {
        imagePath: '/path/to/control.png',
        strength: 0.6,
        canny: true,
      },
    };

    const command = builder.buildInpaint(params);
    const commandStr = command.join(' ');

    expect(commandStr).toContain('--control-image');
    expect(commandStr).toContain('--control-strength');
    expect(commandStr).toContain('--canny');
  });

  it('应该在不提供 controlNet 时不包含相关参数', () => {
    const params = {
      prompt: 'a beautiful landscape',
      modelPath: '/path/to/model.safetensors',
      outputDir: '/tmp/outputs',
      taskId: 'test-task-6',
      separatedArchitecture: false,
    };

    const command = builder.buildTxt2Img(params);
    const commandStr = command.join(' ');

    expect(commandStr).not.toContain('--control-image');
    expect(commandStr).not.toContain('--control-strength');
    expect(commandStr).not.toContain('--canny');
  });
});
