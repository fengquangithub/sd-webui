import { drizzle } from 'drizzle-orm/bun-sqlite';
import { Database } from 'bun:sqlite';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';

// 确保数据目录存在
const dataDir = process.env.DATABASE_PATH
  ? path.dirname(process.env.DATABASE_PATH)
  : path.join(process.cwd(), 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DATABASE_PATH || path.join(dataDir, 'sd-webui.db');

// 创建数据库连接 (Bun 原生 SQLite)
const sqlite = new Database(dbPath);
export const db = drizzle(sqlite, { schema });

/**
 * 初始化数据库表和数据
 */
export function initializeDatabase() {
  // 启用外键约束
  sqlite.run('PRAGMA foreign_keys = ON');

  // 性能优化配置
  sqlite.run('PRAGMA journal_mode = WAL'); // WAL 模式提升并发性能
  sqlite.run('PRAGMA synchronous = NORMAL'); // 平衡性能和安全性
  sqlite.run('PRAGMA cache_size = -64000'); // 64MB 缓存
  sqlite.run('PRAGMA temp_store = MEMORY'); // 内存中存储临时表
  sqlite.run('PRAGMA mmap_size = 268435456'); // 256MB 内存映射
  sqlite.run('PRAGMA busy_timeout = 5000'); // 5 秒超时等待锁

  // 使用 Drizzle ORM 自动创建表
  const { generationHistory, models, presets, settings, queueTasks, loraModels, loraPresets } = schema;
  
  // 手动创建所有表（使用独立的 run 调用）
  sqlite.run(`CREATE TABLE IF NOT EXISTS generation_history (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT NOT NULL UNIQUE, mode TEXT NOT NULL, prompt TEXT NOT NULL, negative_prompt TEXT, sampler TEXT NOT NULL, steps INTEGER NOT NULL, cfg_scale REAL NOT NULL, seed INTEGER NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, image_url TEXT NOT NULL, thumbnail_url TEXT, status TEXT NOT NULL, generation_time REAL, is_favorite INTEGER DEFAULT 0, tags TEXT, rating INTEGER DEFAULT 0, output_path TEXT, output_images TEXT, error_message TEXT, created_at TEXT NOT NULL, updated_at TEXT, metadata TEXT);`);
  
  console.log('✅ generation_history 表创建成功');
  
  sqlite.run(`CREATE TABLE IF NOT EXISTS models (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, path TEXT NOT NULL UNIQUE, type TEXT NOT NULL, is_default INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1, cover_image TEXT, description TEXT, metadata TEXT, file_size INTEGER, hash TEXT, usage_count INTEGER DEFAULT 0, last_used_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);`);
  
  console.log('✅ models 表创建成功');
  
  sqlite.run(`CREATE TABLE IF NOT EXISTS presets (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, category TEXT, prompt TEXT NOT NULL, negative_prompt TEXT, parameters TEXT NOT NULL, cover_image TEXT, is_public INTEGER DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);`);
  
  console.log('✅ presets 表创建成功');
  
  sqlite.run(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, description TEXT, updated_at TEXT NOT NULL);`);
  
  console.log('✅ settings 表创建成功');
  
  sqlite.run(
    `CREATE TABLE IF NOT EXISTS queue_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT NOT NULL UNIQUE, priority INTEGER DEFAULT 0, status TEXT NOT NULL, progress INTEGER DEFAULT 0, current_step INTEGER, total_steps INTEGER, eta INTEGER, error_message TEXT, created_at TEXT NOT NULL, started_at TEXT, completed_at TEXT, mode TEXT NOT NULL DEFAULT 'txt2img', prompt TEXT NOT NULL DEFAULT '', negative_prompt TEXT, parameters TEXT, model_path TEXT, vae_path TEXT, llm_path TEXT, separated_architecture INTEGER DEFAULT 1, lora_config TEXT, lora_model_dir TEXT, input_image_path TEXT, mask_image_path TEXT, output_images TEXT, thumbnail_url TEXT, logs TEXT, batch_id TEXT, batch_index INTEGER, batch_total INTEGER, is_paused INTEGER DEFAULT 0, retry_count INTEGER DEFAULT 0, generation_time REAL, phase TEXT, phase_message TEXT, metadata TEXT, control_net_config TEXT, photo_maker_config TEXT, reference_images_config TEXT, increase_ref_index INTEGER DEFAULT 1, disable_auto_resize_ref_image INTEGER DEFAULT 0, video_frames INTEGER, fps INTEGER, end_image_path TEXT, control_video_path TEXT, output_video_path TEXT);`,
  );

  console.log('✅ queue_tasks 表创建成功');

  // 为现有数据库添加缺失的字段（ALTER TABLE 如果列已存在会失败，但这是安全的）
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN separated_architecture INTEGER DEFAULT 1;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN lora_model_dir TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN control_net_config TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN photo_maker_config TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN reference_images_config TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN increase_ref_index INTEGER DEFAULT 1;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run(
      'ALTER TABLE queue_tasks ADD COLUMN disable_auto_resize_ref_image INTEGER DEFAULT 0;',
    );
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN video_frames INTEGER;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN fps INTEGER;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN end_image_path TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN control_video_path TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  try {
    sqlite.run('ALTER TABLE queue_tasks ADD COLUMN output_video_path TEXT;');
  } catch (e) {
    /* 列已存在 */
  }
  
  sqlite.run(`CREATE TABLE IF NOT EXISTS lora_models (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, path TEXT NOT NULL UNIQUE, description TEXT, cover_image TEXT, metadata TEXT, file_size INTEGER, hash TEXT, is_active INTEGER DEFAULT 1, usage_count INTEGER DEFAULT 0, last_used_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);`);
  
  console.log('✅ lora_models 表创建成功');
  
  sqlite.run(`CREATE TABLE IF NOT EXISTS lora_presets (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, category TEXT, lora_config TEXT NOT NULL, cover_image TEXT, is_public INTEGER DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);`);
  
  console.log('✅ lora_presets 表创建成功');

  // 创建索引
  console.log('📌 创建索引...');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_generation_history_status ON generation_history(status);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_generation_history_created_at ON generation_history(created_at DESC);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_generation_history_favorite ON generation_history(is_favorite);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_generation_history_mode ON generation_history(mode);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_generation_history_prompt ON generation_history(prompt);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_generation_history_task_id ON generation_history(task_id);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_models_type ON models(type);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_models_is_default ON models(is_default);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_models_path ON models(path);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_presets_category ON presets(category);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_queue_tasks_status ON queue_tasks(status);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_queue_tasks_priority ON queue_tasks(priority DESC);');
  sqlite.run('CREATE INDEX IF NOT EXISTS idx_queue_tasks_created_at ON queue_tasks(created_at DESC);');
  
  console.log('✅ 索引创建成功');

  // 插入默认设置
  const defaultSettings = [
    { key: 'default_sampler', value: 'euler_a', description: '默认采样器' },
    { key: 'default_steps', value: '20', description: '默认步数' },
    { key: 'default_cfg_scale', value: '7.0', description: '默认 CFG 比例' },
    { key: 'default_width', value: '512', description: '默认宽度' },
    { key: 'default_height', value: '512', description: '默认高度' },
    { key: 'max_concurrent_generations', value: '1', description: '最大并发生成数' },
    { key: 'max_queue_size', value: '100', description: '最大队列大小' },
  ];

  for (const setting of defaultSettings) {
    sqlite.run(
      `INSERT OR IGNORE INTO settings (key, value, description, updated_at) VALUES (?, ?, ?, ?)`,
      [setting.key, setting.value, setting.description, new Date().toISOString()],
    );
  }

  console.log('✅ 数据库初始化完成');
}

/**
 * 关闭数据库连接
 */
export function closeDatabase() {
  sqlite.close();
}
