import { spawn } from 'bun';
import { EventEmitter } from 'events';
import * as fs from 'fs';

/**
 * 进程状态枚举
 */
export enum ProcessStatus {
  IDLE = 'idle',
  RUNNING = 'running',
  PAUSED = 'paused',
  STOPPED = 'stopped',
  ERROR = 'error',
}

/**
 * 进程配置选项
 */
export interface ProcessOptions {
  /** 进程唯一标识 */
  id: string;
  /** 可执行文件路径 */
  executable: string;
  /** 工作目录 */
  cwd?: string;
  /** 环境变量 */
  env?: Record<string, string>;
  /** 内存限制 (MB)，用于防止 OOM */
  memoryLimit?: number;
  /** 最大运行时间 (秒) */
  maxExecutionTime?: number;
  /** 自动重启次数 */
  autoRestart?: number;
  /** 日志输出文件路径（重定向 stdout/stderr 到此文件） */
  logFilePath?: string;
}

/**
 * 进程事件类型
 */
export interface ProcessEvents {
  start: [];
  output: [data: string];
  error: [error: Error];
  progress: [progress: number];
  complete: [exitCode: number];
  stopped: [];
  memoryWarning: [usage: number];
  timeout: [];
}

/**
 * 进程管理器 - 负责 stable-diffusion.cpp 进程的生命周期管理
 *
 * 功能:
 * - 进程启动/停止/重启
 * - 健康检查
 * - 资源监控（内存、时间）
 * - OOM 防护
 * - 超时控制
 */
export class ProcessManager extends EventEmitter {
  private process: any | null = null;
  private status: ProcessStatus = ProcessStatus.IDLE;
  private options: ProcessOptions;
  private startTime: number | null = null;
  private restartCount = 0;
  private memoryCheckInterval: NodeJS.Timeout | null = null;
  private timeoutTimer: NodeJS.Timeout | null = null;
  private buffer: string[] = [];
  private readonly MAX_BUFFER_SIZE = 1000;
  // 日志文件写入流
  private logFileStream: fs.WriteStream | null = null;

  constructor(options: ProcessOptions) {
    super();
    this.options = {
      memoryLimit: options.memoryLimit ?? 14000, // M1 16GB 默认限制 14GB
      maxExecutionTime: options.maxExecutionTime ?? 600, // 默认 10 分钟
      autoRestart: options.autoRestart ?? 0,
      ...options,
    };
  }

  /**
   * 获取当前进程状态
   */
  getStatus(): ProcessStatus {
    return this.status;
  }

  /**
   * 获取进程 ID
   */
  getPid(): number | null {
    return this.process?.pid ?? null;
  }

  /**
   * 启动进程
   * @param args 命令行参数
   */
  async start(args: string[]): Promise<void> {
    if (this.status === ProcessStatus.RUNNING) {
      throw new Error('进程已在运行中');
    }

    console.log(`[ProcessManager] 启动进程：${this.options.executable}`, args);
    if (this.options.logFilePath) {
      console.log(`[ProcessManager] 📝 日志同时输出到文件：${this.options.logFilePath}`);
    }

    try {
      // 如果指定了日志文件，创建写入流
      if (this.options.logFilePath) {
        this.logFileStream = fs.createWriteStream(this.options.logFilePath, {
          flags: 'w',
          encoding: 'utf-8',
        });
      }

      // 始终使用 pipe 模式，确保能解析进度
      this.process = spawn([this.options.executable, ...args], {
        cwd: this.options.cwd,
        env: this.options.env,
        stdout: 'pipe',
        stderr: 'pipe',
        stdin: 'pipe',
      });

      console.log(`[ProcessManager] 进程启动成功，PID:`, this.process.pid);

      this.status = ProcessStatus.RUNNING;
      this.startTime = Date.now();
      this.buffer = [];

      // 设置超时定时器
      this.setupTimeoutTimer();

      // 监听输出（始终需要 pipe 模式来解析进度）
      this.setupOutputListeners();

      // 启动内存监控
      this.startMemoryMonitoring();

      this.emit('start');
    } catch (error) {
      this.status = ProcessStatus.ERROR;
      const err = error instanceof Error ? error : new Error(String(error));
      this.emit('error', err);
      throw err;
    }
  }

  /**
   * 停止进程
   */
  stop(): void {
    if (!this.process || this.status === ProcessStatus.STOPPED) {
      return;
    }

    console.log(`[ProcessManager] 停止进程：${this.getPid()}`);

    // 关闭日志文件写入流
    if (this.logFileStream) {
      try {
        this.logFileStream.end();
        this.logFileStream = null;
      } catch (e) {
        console.error('[ProcessManager] 关闭日志文件失败:', e);
      }
    }

    // 清理定时器
    this.clearTimers();

    // 发送 SIGTERM 信号
    try {
      this.process.kill('SIGTERM');

      // 5 秒后强制终止
      setTimeout(() => {
        if (this.process && !this.process.killed) {
          this.process.kill('SIGKILL');
        }
      }, 5000);
    } catch (error) {
      console.error('[ProcessManager] 停止进程失败:', error);
    }

    this.status = ProcessStatus.STOPPED;
    this.emit('stopped');
  }

  /**
   * 重启进程
   * @param args 新的命令行参数（可选）
   */
  async restart(args?: string[]): Promise<void> {
    console.log(`[ProcessManager] 重启进程，重启次数：${this.restartCount}`);

    this.stop();

    // 等待进程完全停止
    await new Promise((resolve) => setTimeout(resolve, 1000));

    this.restartCount++;
    await this.start(args ?? []);
  }

  /**
   * 发送数据到进程 stdin
   */
  send(data: string): void {
    if (!this.process?.stdin) {
      throw new Error('进程未运行或 stdin 不可用');
    }
    this.process.stdin.write(data);
  }

  /**
   * 获取缓冲的输出内容
   */
  getBuffer(): string[] {
    return [...this.buffer];
  }

  /**
   * 清空缓冲区
   */
  clearBuffer(): void {
    this.buffer = [];
  }

  /**
   * 获取运行时长（秒）
   */
  getRunningTime(): number {
    if (!this.startTime) return 0;
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  /**
   * 检查进程是否健康
   */
  isHealthy(): boolean {
    if (!this.process) return false;
    if (this.status !== ProcessStatus.RUNNING) return false;

    // 检查是否超时
    if (this.getRunningTime() > (this.options.maxExecutionTime ?? 600)) {
      return false;
    }

    return true;
  }

  /**
   * 设置超时定时器
   */
  private setupTimeoutTimer(): void {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
    }

    const maxTime = (this.options.maxExecutionTime ?? 600) * 1000;

    this.timeoutTimer = setTimeout(() => {
      console.warn(`[ProcessManager] 进程运行超时 (${this.getRunningTime()}s)，强制停止`);
      this.emit('timeout');
      this.stop();
    }, maxTime);
  }

  /**
   * 设置输出监听器
   */
  private setupOutputListeners(): void {
    if (!this.process) return;

    // Bun 使用 reader 读取 stdout
    const readStdout = async () => {
      if (!this.process?.stdout) return;

      try {
        for await (const chunk of this.process.stdout) {
          // 正确处理 Uint8Array：先转换为 Buffer，再解码为字符串
          let output: string;
          if (chunk instanceof Uint8Array) {
            output = new TextDecoder('utf-8').decode(chunk);
          } else {
            output = chunk.toString();
          }
          this.handleOutput(output);
        }
      } catch (error) {
        console.error('[ProcessManager] 读取 stdout 错误:', error);
      }
    };

    // Bun 使用 reader 读取 stderr
    const readStderr = async () => {
      if (!this.process?.stderr) return;

      try {
        for await (const chunk of this.process.stderr) {
          // 正确处理 Uint8Array
          let output: string;
          if (chunk instanceof Uint8Array) {
            output = new TextDecoder('utf-8').decode(chunk);
          } else {
            output = chunk.toString();
          }
          this.handleError(output);
        }
      } catch (error) {
        console.error('[ProcessManager] 读取 stderr 错误:', error);
      }
    };

    // 启动读取协程
    readStdout();
    readStderr();

    // Bun 使用 process.exited 和 process.exitCode
    const waitForExit = async () => {
      try {
        await this.process.exited;
        const code = this.process.exitCode ?? -1;
        this.handleExit(code);
      } catch (err: any) {
        this.handleError(err.message || '进程异常退出');
      }
    };

    waitForExit();
  }

  /**
   * 处理输出数据
   */
  private handleOutput(data: string): void {
    const lines = data.split('\n').filter((line) => line.trim());

    for (const line of lines) {
      // 添加到缓冲区（限制大小）
      if (this.buffer.length >= this.MAX_BUFFER_SIZE) {
        this.buffer.shift();
      }
      this.buffer.push(line);

      // ✅ 写入日志文件（保证完整性）
      if (this.logFileStream) {
        try {
          this.logFileStream.write(line + '\n');
        } catch (e) {
          console.error('[ProcessManager] 写入日志文件失败:', e);
        }
      }

      // 触发输出事件
      this.emit('output', line);

      // 尝试解析进度
      this.parseProgress(line);
    }
  }

  /**
   * 处理错误数据
   */
  private handleError(data: string): void {
    // 如果数据是数字数组（Uint8Array），转换为字符串
    let output = data;
    if (Array.isArray(data)) {
      output = String.fromCharCode(...data);
    }

    // ✅ 写入日志文件（保证完整性）
    if (this.logFileStream) {
      try {
        this.logFileStream.write(output + '\n');
      } catch (e) {
        console.error('[ProcessManager] 写入日志文件失败:', e);
      }
    }

    this.emit('output', output);
  }

  /**
   * 解析进度信息
   */
  private parseProgress(line: string): void {
    // 匹配 stable-diffusion.cpp 的多种进度格式

    // 格式 1: "Sampling: 45%|████▌     | 20/50 [00:15<00:22]"
    const samplingMatch = line.match(/Sampling:\s+(\d+)%/);
    if (samplingMatch && samplingMatch[1]) {
      const progress = parseInt(samplingMatch[1], 10);
      this.emit('progress', progress);
      return;
    }

    // 格式 2: "|=====>          | 742/1095 -" (步数格式) - 排除模型加载进度
    const stepMatch = line.match(/\|.*?\|\s*(\d+)\/(\d+)/);
    if (stepMatch && stepMatch[1] && stepMatch[2]) {
      const current = parseInt(stepMatch[1], 10);
      const total = parseInt(stepMatch[2], 10);
      if (total > 0) {
        const progress = Math.round((current / total) * 100);
        this.emit('progress', progress);
        return;
      }
    }

    // 格式 3: "Progress: 60%"
    const progressMatch = line.match(/Progress:\s*(\d+)%/);
    if (progressMatch && progressMatch[1]) {
      const progress = parseInt(progressMatch[1], 10);
      this.emit('progress', progress);
      return;
    }

    // 格式 4: "|> loading tensors | 5/20" (模型加载进度，以 |> 开头)
    const loadingMatch = line.match(/\|>.*?\|\s*(\d+)\/(\d+)/);
    if (loadingMatch && loadingMatch[1] && loadingMatch[2]) {
      const current = parseInt(loadingMatch[1], 10);
      const total = parseInt(loadingMatch[2], 10);
      if (total > 0) {
        const progress = Math.round((current / total) * 100);
        this.emit('progress', progress);
        return;
      }
    }

    // 格式 5: "Quantizing: 45%" 或 "Converting: 60%" (量化专用)
    const quantizeMatch = line.match(/(?:Quantizing|Converting):\s*(\d+)%/i);
    if (quantizeMatch && quantizeMatch[1]) {
      const progress = parseInt(quantizeMatch[1], 10);
      this.emit('progress', progress);
      return;
    }
  }

  /**
   * 处理进程退出
   */
  private handleExit(exitCode: number): void {
    console.log(`[ProcessManager] 进程退出，代码：${exitCode}`);

    this.clearTimers();
    this.status = exitCode === 0 ? ProcessStatus.IDLE : ProcessStatus.ERROR;

    // 自动重启逻辑
    if (exitCode !== 0 && this.restartCount < (this.options.autoRestart ?? 0)) {
      console.log(`[ProcessManager] 准备自动重启...`);
      setTimeout(() => this.restart(), 2000);
      return;
    }

    this.emit('complete', exitCode);
  }

  /**
   * 启动内存监控
   */
  private startMemoryMonitoring(): void {
    // 每 5 秒检查一次内存使用
    this.memoryCheckInterval = setInterval(() => {
      if (!this.process || this.status !== ProcessStatus.RUNNING) {
        return;
      }

      try {
        // macOS 使用 psutil 获取进程内存使用
        const pid = this.process.pid;
        if (!pid) return;

        // 使用 ps 命令获取内存使用（RSS，单位 KB）
        const { stdout } = Bun.spawnSync(['ps', '-o', 'rss=', '-p', String(pid)]);
        const memoryKB = parseInt(stdout.toString().trim(), 10);
        const memoryMB = Math.round(memoryKB / 1024);

        const limit = this.options.memoryLimit ?? 14000;
        const usagePercent = (memoryMB / limit) * 100;

        // 内存使用超过 80% 发出警告
        if (usagePercent >= 80) {
          console.warn(
            `[ProcessManager] 内存使用警告：${memoryMB}MB / ${limit}MB (${usagePercent.toFixed(1)}%)`,
          );
          this.emit('memoryWarning', usagePercent);
        }

        // 内存使用超过限制，强制停止
        if (memoryMB >= limit) {
          console.error(
            `[ProcessManager] 内存使用超出限制：${memoryMB}MB > ${limit}MB，强制停止进程`,
          );
          this.emit('error', new Error(`OOM: 进程使用内存 ${memoryMB}MB，超过限制 ${limit}MB`));
          this.stop();
        }
      } catch (error) {
        console.error('[ProcessManager] 内存检查失败:', error);
      }
    }, 5000);
  }

  /**
   * 清理所有定时器
   */
  private clearTimers(): void {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }

    if (this.memoryCheckInterval) {
      clearInterval(this.memoryCheckInterval);
      this.memoryCheckInterval = null;
    }
  }
}

export default ProcessManager;
