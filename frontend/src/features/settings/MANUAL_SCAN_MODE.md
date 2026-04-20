# 模型目录扫描功能使用说明

## 📋 实现方案

由于浏览器安全限制和 macOS 系统特性，采用**后端 API 扫描方案**：

1. **用户手动输入目录路径**
2. **点击"扫描模型"按钮触发扫描**
3. **后端 API 递归扫描目录获取所有模型文件**
4. **前端在下拉框中显示扫描结果**

## ✨ 功能特性

### ✅ 已实现
- 手动输入模型目录路径
- 点击按钮触发扫描
- 自动显示扫描到的模型列表
- 选择要使用的模型
- 完整的加载状态提示
- 错误处理和提示
- 支持相对路径和绝对路径

### 🔄 备选方案
- 保留文件选择器（通过 `webkitDirectory` 属性）
- 如果浏览器支持，选择文件夹后自动扫描
- 兼容不支持文件夹选择的浏览器

## 📖 使用方法

### 方法 1：手动输入路径（推荐）

1. **打开设置页面**
   - 访问 `http://localhost:5173/settings`

2. **输入模型目录路径**
   - 相对路径示例：`./models` 或 `models`
   - 绝对路径示例：`/Users/yourname/models`（macOS/Linux）
   - Windows 示例：`C:\Users\yourname\models`

3. **点击"扫描模型"按钮**
   - 按钮变为"扫描中..."并显示旋转图标
   - 后端开始递归扫描目录
   - 扫描完成后显示模型列表

4. **选择模型**
   - 在"选择模型"下拉框中选择要使用的模型
   - 右上角显示"已选择模型：xxx"提示
   - 点击"保存设置"保存选择

### 方法 2：使用文件选择器（备选）

1. **点击"浏览"按钮**（如果显示）
2. **选择文件夹**
   - macOS Edge：可能需要按 `Cmd+Shift+F` 切换到文件夹模式
   - 或者直接拖拽文件夹到选择区域
3. **自动触发扫描**

## 🎯 路径格式示例

### 相对路径（推荐开发环境使用）
```
./models
../models
models
data/models
```

### 绝对路径
```
# macOS / Linux
/Users/yourname/stable-diffusion/models
/home/yourname/models
/opt/models

# Windows
C:\Users\yourname\models
D:\AI\Models
```

## 🔍 支持的模型格式

系统会自动扫描以下格式的模型文件：
- `.gguf` - GGUF 格式（stable-diffusion.cpp）
- `.safetensors` - SafeTensors 格式
- `.ckpt` - Checkpoint 格式
- `.pth` - PyTorch 格式

## ⚠️ 常见问题

### Q: 扫描后没有显示模型？
**A**: 检查以下几点：
1. 路径是否正确（区分大小写）
2. 目录中是否有支持的模型文件
3. 后端服务是否正常运行
4. 查看浏览器控制台（F12）的错误信息

### Q: 提示"扫描失败"？
**A**: 可能原因：
1. 目录不存在或没有读取权限
2. 后端服务未启动
3. 路径格式不正确
4. 网络连接问题

### Q: 可以使用 WebUI 的模型目录吗？
**A**: 可以！直接输入 WebUI 的模型目录路径即可：
```
# Stable Diffusion WebUI
/Users/xxx/stable-diffusion-webui/models/Stable-diffusion

# ComfyUI
/Users/xxx/ComfyUI/models/checkpoints
```

## 🛠️ 开发调试

### 查看扫描日志
在浏览器控制台（F12）中查看：
```javascript
// 扫描请求
POST /api/v1/models/scan
{
  "directory": "./models"
}

// 扫描响应
{
  "success": true,
  "data": {
    "scanned": 5,
    "newModels": [...],
    "existingModels": [...],
    "removedModels": []
  }
}
```

### 添加调试信息
在 `scanCurrentDirectory` 函数中添加：
```typescript
console.log('扫描目录:', dirPath);
console.log('扫描结果:', availableModels);
```

## 📁 目录结构示例

```
models/
├── sd-v1-5.ckpt
├── sd-v2-1.ckpt
├── anything-v5.safetensors
├── realisticVisionV51.safetensors
├── dreamshaper_8.safetensors
└── subfolder/          # 子目录也会被扫描
    └── custom-model.safetensors
```

##  下一步优化

1. ✅ 手动输入路径 + 扫描按钮（当前实现）
2. 🔄 改进文件夹选择体验
3. 📋 显示扫描进度
4. 🖼️ 显示模型预览图
5. ⭐ 支持模型收藏/标记
6. 📊 显示模型文件大小、创建时间等信息

## 🔗 相关文件

- [SettingsPage.tsx](./frontend/src/features/settings/pages/SettingsPage.tsx) - 主组件
- [useSettings.ts](./frontend/src/features/settings/hooks/useSettings.ts) - Hook
- [settingsApi.ts](./frontend/src/features/settings/api/settingsApi.ts) - API
