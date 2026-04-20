#!/usr/bin/env node
/**
 * 修复 SD-CPP 路径配置脚本
 * 
 * 用途：清理数据库中错误的 paths.sdCppPath 配置（值为空或 /）
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 数据库路径
const dbPath = join(__dirname, '../server/data/sd-webui.db');

console.log('🔍 检查数据库文件:', dbPath);

if (!existsSync(dbPath)) {
  console.error('❌ 数据库文件不存在:', dbPath);
  process.exit(1);
}

console.log('✅ 数据库文件存在\n');

// 使用 SQLite 命令行工具
import { execSync } from 'child_process';

try {
  console.log('📊 当前配置:');
  console.log('========================================');
  const currentConfig = execSync(
    `sqlite3 "${dbPath}" "SELECT key, value FROM settings WHERE key='paths.sdCppPath';"`,
    { encoding: 'utf-8' }
  );
  console.log(currentConfig || '(无配置)');
  console.log('========================================\n');

  console.log('🗑️  删除错误的配置（空值或 /）...');
  execSync(
    `sqlite3 "${dbPath}" "DELETE FROM settings WHERE key='paths.sdCppPath' AND (value IS NULL OR value='' OR value='/');"`,
    { encoding: 'utf-8' }
  );
  console.log('✅ 删除完成\n');

  console.log('📊 验证结果:');
  console.log('========================================');
  const remainingConfig = execSync(
    `sqlite3 "${dbPath}" "SELECT key, value FROM settings WHERE key='paths.sdCppPath';"`,
    { encoding: 'utf-8' }
  );
  console.log(remainingConfig || '(无错误配置)');
  console.log('========================================\n');

  console.log('💡 下一步操作:');
  console.log('1. 访问设置页面：http://localhost:5173/settings');
  console.log('2. 找到 "stable-diffusion.cpp 路径" 输入框');
  console.log('3. 输入正确的路径，例如:');
  console.log('   /Users/fengquanwang/Desktop/stable-diffusion.cpp/build/bin/stable-diffusion');
  console.log('4. 点击保存');
  console.log('5. 重启服务器：bun run dev:server\n');

  console.log('✅ 配置修复完成！\n');
} catch (error) {
  console.error('❌ 执行出错:', error.message);
  process.exit(1);
}
