# 模型目录扫描功能测试指南

## 功能概述

已在 SettingsPage.tsx 中实现模型目录扫描功能，支持：
- ✅ 输入模型目录路径后自动扫描该目录下的所有扩散模型
- ✅ **点击浏览按钮选择文件夹**（已修复）
- ✅ 在下拉选择框中显示扫描到的模型列表
- ✅ 选择一个模型作为当前使用的模型
- ✅ 保存设置时同步保存到后端 API 和 localStorage
- ✅ 完整的加载状态和错误提示

## 修复内容

### 问题
浏览按钮只能选择文件，无法选择文件夹。

### 解决方案
在 `triggerFileSelect` 函数中为 `modelDir` 字段添加 `webkitDirectory` 和 `directory` 属性，使其能够选择文件夹：

```typescript
// @ts-expect-error - webkitdirectory 是非标准属性
fileInputRef.current.webkitDirectory = field.endsWith('Dir') || field === 'modelDir';
// @ts-expect-error - directory 是非标准属性，用于 macOS Safari
fileInputRef.current.directory = field.endsWith('Dir') || field === 'modelDir';
```

### 支持的浏览器
- ✅ Chrome/Edge: 使用 `webkitDirectory`
- ✅ Firefox: 使用 `webkitDirectory`
- ✅ Safari (macOS): 使用 `directory` 属性

## 测试步骤

### 1. 启动开发服务器

```bash
# 后端服务
cd server
npm run dev

# 前端服务（新终端）
cd frontend
npm run dev
```

### 2. 访问设置页面

打开浏览器访问：`http://localhost:5173/settings`

### 3. 测试模型目录扫描

#### 场景 1：手动输入路径
1. 在"模型目录"输入框中输入有效的模型目录路径
   - 例如：`./models` 或 `/Users/yourname/models`
2. 观察：
   - 浏览按钮变为"扫描中..."并禁用
   - 出现蓝色旋转加载图标
   - 扫描完成后，下方显示"选择模型"下拉框
   - 下拉框中显示扫描到的所有模型文件

#### 场景 2：通过浏览按钮选择文件夹
1. 点击"浏览"按钮
2. 在文件选择器中选择一个包含模型文件的文件夹
3. 观察与场景 1 相同的效果

#### 场景 3：选择模型
1. 在"选择模型"下拉框中选择一个模型
2. 观察：
   - 右上角显示绿色提示"已选择模型：{模型名}"
   - 选择的模型路径被保存到设置中

#### 场景 4：错误处理
1. 输入一个不存在的目录路径
2. 观察：
   - 显示红色错误消息
   - 加载状态消失
   - 上次成功扫描的结果仍然保留

### 4. 测试设置保存

1. 修改任意设置项
2. 点击"保存设置"按钮
3. 观察：
   - 按钮显示"保存中..."
   - 保存成功后显示绿色提示"设置已成功保存！"
   - 刷新页面后设置依然存在

## 预期效果

### UI 变化
- **模型目录输入框**：
  - 右侧添加加载状态指示器（扫描时显示）
  - 浏览按钮在扫描时禁用并显示"扫描中..."

- **新增"选择模型"下拉框**：
  - 位置：模型目录输入框下方
  - 条件显示：始终显示，但只有在扫描到模型时才有选项
  - 加载状态：扫描时禁用并显示"扫描中..."
  - 错误提示：扫描失败时显示红色错误消息
  - 帮助文本：显示扫描到的模型数量

### 数据流
1. 用户输入/选择模型目录 → `handleInputChange('modelDir')`
2. 调用 `scanModels(directory)` → `settingsApi.scanModelDirectory()`
3. 后端返回扫描结果 → 更新 `availableModels` 状态
4. 用户选择模型 → 更新 `settings.selectedModel`
5. 保存设置 → 同时保存到后端 API 和 localStorage

## API 端点

### POST /api/v1/models/scan
扫描模型目录

**请求体**:
```json
{
  "directory": "./models"
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "scanned": 5,
    "newModels": [
      {
        "id": 1,
        "name": "anything-v5",
        "path": "/Users/xxx/models/anything-v5.safetensors",
        "type": "stable-diffusion",
        "fileSize": 2040109440
      }
    ],
    "existingModels": [...],
    "removedModels": []
  }
}
```

## 文件结构

```
frontend/src/features/settings/
├── api/
│   └── settingsApi.ts          # 新增：API 调用层
├── hooks/
│   └── useSettings.ts          # 新增：业务逻辑 Hook
└── pages/
    └── SettingsPage.tsx        # 修改：集成扫描功能
```

## 常见问题

### Q: 扫描后没有显示模型？
A: 检查以下几点：
1. 目录路径是否正确
2. 目录中是否有 `.gguf`, `.safetensors`, `.ckpt` 等格式的模型文件
3. 后端服务是否正常运行
4. 查看浏览器控制台是否有错误信息

### Q: 保存设置失败？
A: 检查：
1. 后端 `/api/v1/settings` 接口是否正常
2. 网络连接是否正常
3. 查看 Toast 提示的具体错误信息

### Q: 如何在暗色模式下测试？
A: 在设置页面中将"主题"切换为"暗色"，所有组件都应正确适配暗色模式。

## 后续优化建议

1. **LoRA 目录扫描**：同样的模式可以应用到 LoRA 目录
2. **TextEncoder 目录扫描**：扫描文本编码器模型
3. **手动刷新按钮**：添加一个刷新按钮用于重新扫描
4. **模型预览**：在选择模型时显示模型缩略图
5. **最近使用**：记录最近使用的模型，方便快速切换
