/**
 * 轻量级日志服务
 * - 内存环形缓冲区（最多1000条）
 * - SSE客户端管理和推送
 * - 不写文件（由PM2管理）
 */

export interface LogEntry {
  timestamp: string
  level: 'debug' | 'info' | 'warn' | 'error'
  source: 'system' | 'api' | 'queue' | 'engine'
  message: string
  data?: any
  taskId?: string
}

class LoggerService {
  private memoryLogs: LogEntry[] = []
  private maxMemoryLogs = 1000
  private sseClients: Set<ReadableStreamDefaultController> = new Set()

  // 记录日志并推送到所有SSE客户端
  log(entry: LogEntry): void {
    this.memoryLogs.push(entry)
    if (this.memoryLogs.length > this.maxMemoryLogs) {
      this.memoryLogs.shift()
    }

    // 推送到所有SSE客户端
    this.sseClients.forEach((controller) => {
      try {
        const payload: Record<string, unknown> = { type: 'log', data: entry }
        // 添加 taskId 字段以支持前端过滤
        if (entry.taskId) {
          payload.taskId = entry.taskId
        }
        controller.enqueue(`data: ${JSON.stringify(payload)}\n\n`)
      } catch (e) {
        // 忽略发送失败的客户端
      }
    })
  }

  // 注册SSE客户端
  registerSSEClient(controller: ReadableStreamDefaultController): void {
    this.sseClients.add(controller)
  }

  // 注销SSE客户端
  unregisterSSEClient(controller: ReadableStreamDefaultController): void {
    this.sseClients.delete(controller)
  }

  // 获取最近的日志
  getRecentLogs(count: number = 50): LogEntry[] {
    return this.memoryLogs.slice(-count)
  }

  // 清空日志
  clearLogs(): void {
    this.memoryLogs = []
  }
}

export const loggerService = new LoggerService()
