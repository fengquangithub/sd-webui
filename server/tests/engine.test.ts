import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { ProcessManager, ProcessStatus } from '../src/engine/processManager';
import { OutputParser } from '../src/engine/outputParser';
import { CommandBuilder } from '../src/engine/commandBuilder';

describe('ProcessManager', () => {
  let processManager: ProcessManager;

  beforeEach(() => {
    processManager = new ProcessManager({
      id: 'test-process',
      executable: 'echo',
      maxExecutionTime: 10,
    });
  });

  afterEach(() => {
    processManager.stop();
  });

  it('应该正确初始化', () => {
    expect(processManager.getStatus()).toBe(ProcessStatus.IDLE);
    expect(processManager.getPid()).toBeNull();
  });

  it('应该能启动和停止进程', async () => {
    const outputPromise = new Promise<string>((resolve) => {
      processManager.on('output', (data) => {
        resolve(data);
      });
    });

    await processManager.start(['Hello World']);

    expect(processManager.getStatus()).toBe(ProcessStatus.RUNNING);
    expect(processManager.getPid()).not.toBeNull();

    // 等待输出
    const output = await outputPromise;
    expect(output).toContain('Hello World');

    // 等待完成
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(processManager.getStatus()).toBe(ProcessStatus.IDLE);
  });

  it('应该能检测超时', async () => {
    const timeoutPromise = new Promise<boolean>((resolve) => {
      processManager.on('timeout', () => {
        resolve(true);
      });
    });

    // 启动一个长时间运行的命令
    await processManager.start(['sleep', '5']);

    const timedOut = await timeoutPromise;
    expect(timedOut).toBe(true);
    expect(processManager.getStatus()).toBe(ProcessStatus.STOPPED);
  }, 15000);
});

describe('OutputParser', () => {
  let parser: OutputParser;

  beforeEach(() => {
    parser = new OutputParser();
  });

  it('应该能解析进度百分比', () => {
    const result = parser.parseLine('Sampling: 45%|████▌     | 20/50 [00:15<00:22]');
    expect(result.progress).toBe(45);
    expect(result.hasError).toBe(false);
    expect(result.isComplete).toBe(false);
  });

  it('应该能解析分数格式进度', () => {
    const result = parser.parseLine('|██████      | 30/50');
    expect(result.progress).toBe(60);
  });

  it('应该能检测错误', () => {
    const result = parser.parseLine('Error: out of memory');
    expect(result.hasError).toBe(true);
    expect(result.errorMessage).toContain('out of memory');
  });

  it('应该能检测完成状态', () => {
    const result = parser.parseLine('completed in 15.23s');
    expect(result.isComplete).toBe(true);
  });

  it('应该能提取输出路径', () => {
    const result = parser.parseLine('saved to: output/image_001.png');
    expect(result.outputPath).toBe('output/image_001.png');
    expect(result.isComplete).toBe(true);
  });

  it('应该能清理 ANSI 码', () => {
    const cleaned = OutputParser.formatOutput('\u001b[31mRed Text\u001b[0m');
    expect(cleaned).toBe('Red Text');
  });
});

describe('CommandBuilder', () => {
  let builder: CommandBuilder;

  beforeEach(() => {
    builder = new CommandBuilder('stable-diffusion');
  });

  it('应该能构建基本的 txt2img 命令', () => {
    const command = builder.buildTxt2Img({
      prompt: 'a beautiful landscape',
      modelPath: '/models/model.ckpt',
      outputDir: './outputs',
    });

    expect(command).toContain('stable-diffusion');
    expect(command).toContain('-t');
    expect(command).toContain('--model');
    expect(command).toContain('--prompt');
    expect(command).toContain('a beautiful landscape');
  });

  it('应该使用默认参数', () => {
    const command = builder.buildTxt2Img({
      prompt: 'test',
      modelPath: '/model.ckpt',
      outputDir: './out',
    });

    const cmdStr = command.join(' ');
    expect(cmdStr).toContain('--steps 20');
    expect(cmdStr).toContain('--cfg-scale 7');
    expect(cmdStr).toContain('--seed -1');
    expect(cmdStr).toContain('-W 512');
    expect(cmdStr).toContain('-H 512');
  });

  it('应该能自定义参数', () => {
    const command = builder.buildTxt2Img({
      prompt: 'test',
      modelPath: '/model.ckpt',
      outputDir: './out',
      steps: 50,
      cfgScale: 10,
      seed: 12345,
      width: 768,
      height: 512,
      sampler: 'dpm++_2m',
    });

    const cmdStr = command.join(' ');
    expect(cmdStr).toContain('--steps 50');
    expect(cmdStr).toContain('--cfg-scale 10');
    expect(cmdStr).toContain('--seed 12345');
    expect(cmdStr).toContain('-W 768');
    expect(cmdStr).toContain('-H 512');
    expect(cmdStr).toContain('--sampler dpm++_2m');
  });

  it('应该验证参数范围', () => {
    expect(() => {
      builder.buildTxt2Img({
        prompt: 'test',
        modelPath: '/model.ckpt',
        outputDir: './out',
        steps: 200, // 超出范围
      });
    }).toThrow('steps 必须在 1-150 之间');
  });

  it('应该能格式化命令字符串', () => {
    const command = ['stable-diffusion', '-t', '--prompt', 'a "quoted" text'];
    const formatted = CommandBuilder.formatCommand(command);
    expect(formatted).toContain('"a \\"quoted\\" text"');
  });

  it('应该验证参数', () => {
    const valid = CommandBuilder.validateParams({
      prompt: 'test',
      modelPath: '/model.ckpt',
      steps: 20,
    });
    expect(valid.valid).toBe(true);
    expect(valid.errors).toHaveLength(0);

    const invalid = CommandBuilder.validateParams({
      steps: 200,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });
});
