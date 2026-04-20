#!/usr/bin/env node
/**
 * 检查 SD-CPP 配置诊断脚本
 */

import { execSync } from 'child_process';
import { existsSync, accessSync, constants } from 'fs';

console.log('🔍 SD-CPP 配置诊断工具\n');
console.log('========================================');

// 1. 检查数据库配置
console.log('\n1️⃣  数据库配置:');
try {
  const config = execSync(
    `sqlite3 "server/data/sd-webui.db" "SELECT value FROM settings WHERE key='paths.sdCppPath';"`,
    { encoding: 'utf-8' }
  ).trim();
  
  console.log('   配置路径:', config || '(未配置)');
  
  if (config) {
    // 2. 检查文件是否存在
    console.log('\n2️⃣  文件检查:');
    if (existsSync(config)) {
      console.log('   ✅ 文件存在:', config);
      
      // 3. 检查执行权限
      console.log('\n3️⃣  权限检查:');
      try {
        accessSync(config, constants.X_OK);
        console.log('   ✅ 有执行权限');
        
        // 显示详细权限
        const stats = execSync(`ls -l "${config}"`, { encoding: 'utf-8' });
        console.log('   ', stats.trim());
      } catch (error) {
        console.log('   ❌ 无执行权限');
        console.log('   💡 运行：chmod +x', config);
      }
      
      // 4. 测试运行
      console.log('\n4️⃣  功能测试:');
      try {
        const version = execSync(`${config} --version 2>&1`, { 
          encoding: 'utf-8',
          stdio: ['pipe', 'pipe', 'ignore']
        }).trim();
        console.log('   ✅ 可以正常运行');
        console.log('   版本:', version);
      } catch (error) {
        console.log('   ⚠️  运行失败（可能是缺少参数）');
      }
    } else {
      console.log('   ❌ 文件不存在');
      console.log('   💡 请检查路径配置是否正确');
    }
  }
} catch (error) {
  console.log('   ❌ 读取配置失败:', error.message);
}

console.log('\n========================================');
console.log('\n💡 建议操作:');
console.log('1. 如果配置为空或错误，访问设置页面重新配置');
console.log('2. 如果文件不存在，确认 SD-CPP 安装位置');
console.log('3. 如果无执行权限，运行 chmod +x <路径>');
console.log('4. 清理缓存并重启服务器:\n');
console.log('   rm -f server/data/sd-webui.db-shm');
console.log('   rm -f server/data/sd-webui.db-wal');
console.log('   bun run dev:server\n');
