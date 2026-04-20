# 文件夹选择功能实现说明

## 📋 实现方式

使用 HTML5 的 `webkitdirectory` 属性实现文件夹选择功能：

```html
<input type="file" webkitdirectory multiple />
```

## ✅ 已实现功能

### 1. 浏览按钮
- 点击"浏览"按钮弹出文件夹选择对话框
- 使用 `webkitDirectory` 属性启用文件夹选择
- 支持选择任意文件夹

### 2. 自动扫描
- 选择文件夹后自动触发后端 API 扫描
- 扫描结果显示在"选择模型"下拉框中
- 完整的加载状态和错误提示

### 3. 路径提取
- 从 `webkitRelativePath` 提取文件夹路径
- 例如：`models/checkpoint.safetensors` → `models`

## 🎯 使用方法

### Edge for Mac
1. 点击"浏览"按钮
2. 在弹出的对话框中**按 `Cmd+Shift+F`** 切换到文件夹模式
3. 选择一个文件夹
4. 点击"打开"按钮
5. 自动触发扫描

### Chrome
1. 点击"浏览"按钮
2. 对话框顶部显示"选择文件夹"按钮
3. 选择文件夹并确认

### Firefox
1. 点击"浏览"按钮
2. 直接显示文件夹选择界面
3. 选择文件夹并确认

## 🔧 核心代码

### triggerFileSelect 函数
```typescript
const triggerFileSelect = (field: keyof typeof settings, accept?: string, multiple?: boolean) => {
  setCurrentBrowseField(field);
  if (fileInputRef.current) {
    fileInputRef.current.accept = accept || '';
    fileInputRef.current.multiple = multiple || false;
    // @ts-expect-error - webkitdirectory 是非标准属性
    fileInputRef.current.webkitDirectory = true;
    fileInputRef.current.click();
  }
};
```

### handleFileSelect 函数
```typescript
const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;

  if (currentBrowseField) {
    // 从 webkitRelativePath 提取根目录路径
    const isDirectory = currentBrowseField.endsWith('Dir') || currentBrowseField === 'modelDir';
    let path: string;
    
    if (isDirectory && files[0].webkitRelativePath) {
      const relativePath = files[0].webkitRelativePath;
      path = relativePath.split('/')[0];  // "models/xxx.gguf" -> "models"
    } else {
      path = files[0].webkitRelativePath || files[0].name;
    }

    setSettings(prev => ({ ...prev, [currentBrowseField]: path }));
    
    // 模型目录选择后自动扫描
    if (currentBrowseField === 'modelDir') {
      await scanCurrentDirectory('modelDir');
    }
    
    setCurrentBrowseField(null);
  }
};
```

## 🌐 浏览器支持

| 浏览器 | 文件夹选择 | 快捷键 |
|--------|-----------|--------|
| Chrome | ✅ 完全支持 | - |
| Edge (Mac) | ✅ 支持 | `Cmd+Shift+F` |
| Firefox | ✅ 完全支持 | - |
| Safari | ⚠️ 部分支持 | - |

## 💡 提示

### Edge for Mac 用户
如果点击"浏览"后只能看到文件：
1. 按 `Cmd+Shift+F` 切换到文件夹模式
2. 或者在对话框中寻找"选择文件夹"选项
3. 或者直接拖拽文件夹到选择区域

### 路径格式
- 相对路径：`models`, `./models`
- 绝对路径：`/Users/xxx/models` (macOS)
- Windows 路径：`C:\Users\xxx\models`

## 📁 支持的功能

| 功能 | 状态 |
|------|------|
| 浏览按钮选择文件夹 | ✅ |
| 选择后自动扫描 | ✅ |
| 显示模型列表 | ✅ |
| 选择模型 | ✅ |
| 保存设置 | ✅ |
| 加载状态 | ✅ |
| 错误提示 | ✅ |

## 🔗 相关文件

- [SettingsPage.tsx](./frontend/src/features/settings/pages/SettingsPage.tsx) - 主组件
- [useSettings.ts](./frontend/src/features/settings/hooks/useSettings.ts) - Hook
- [settingsApi.ts](./frontend/src/features/settings/api/settingsApi.ts) - API
