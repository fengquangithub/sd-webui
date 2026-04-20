module.exports = {
  apps: [{
    name: 'sd-webui-server',
    script: 'bun',
    args: 'run --watch ./index.ts',
    interpreter: 'none',
    instances: 1,
    exec_mode: 'fork',
    
    // 开发环境配置
    watch: process.env.NODE_ENV === 'development',
    ignore_watch: [
      'node_modules',
      'logs',
      '.git',
      '*.log',
      '.env*',
      'data',
      'outputs',
      'uploads'
    ],
    watch_delay: 1000,
    
    // 日志配置
    time: true,  // 启用PM2自动添加时间戳
    error_file: './logs/error.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    merge_logs: true,
    
    // 日志轮转
    log_rotate: {
      max_size: '10M',
      retain: 5,
      compress: false,
      dateFormat: 'YYYY-MM-DD_HH-mm-ss'
    },
    
    // 进程管理
    autorestart: true,
    max_restarts: 10,
    max_memory_restart: '500M',
    restart_delay: 3000,
    kill_timeout: 5000,
    
    // 环境变量
    env: {
      NODE_ENV: 'development',
      SERVER_PORT: 7860,
      SERVER_HOST: '127.0.0.1',
      LOG_LEVEL: 'debug',
      LOG_TO_FILE: 'true'
    },
    env_production: {
      NODE_ENV: 'production',
      SERVER_PORT: 7860,
      SERVER_HOST: '0.0.0.0',
      LOG_LEVEL: 'warn',
      LOG_TO_FILE: 'true'
    }
  }]
}
