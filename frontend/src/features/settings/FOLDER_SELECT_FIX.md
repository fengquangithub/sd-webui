# 文件夹选择功能修复说明

## 问题描述
点击"浏览"按钮时只能选择文件，无法选择文件夹。

## 根本原因
1. `accept` 属性可能保留了之前的值（如 `.exe,.app,.bin`），导致浏览器限制只能选择特定类型的文件
2. `webkitDirectory` 和 `directory` 属性需要在每次点击时正确设置

## 修复方案

### 修改内容
在 `triggerFileSelect` 函数中：

```typescript
const triggerFileSelect = (field: keyof typeof settings, accept?: string, multiple?: boolean) => {
  setCurrentBrowseField(field);
  if (fileInputRef.current) {
    // 关键修复：判断是否为目录选择
    const isDirectory = field.endsWith('Dir') || field === 'modelDir';
    
    // 如果是目录选择，清空 accept 属性
    fileInputRef.current.accept = isDirectory ? '' : (accept || '');
    
    fileInputRef.current.multiple = multiple || false;
    
    // 设置目录选择属性
    // @ts-expect-error - webkitdirectory 是非标准属性
    fileInputRef.current.webkitDirectory = isDirectory;
    // @ts-expect-error - directory 是非标准属性，用于 macOS Safari
    fileInputRef.current.directory = isDirectory;
    
    fileInputRef.current.click();
  }
};
```

### 关键点
1. **清空 accept 属性**：目录选择时不能有任何文件类型限制
2. **设置 webkitDirectory**：Chrome/Firefox/Edge 使用
3. **设置 directory**：Safari (macOS) 使用
4. **每次点击都重新设置**：确保属性不会被之前的调用影响

## 支持的字段

以下字段现在支持文件夹选择：
- ✅ `modelDir` - 模型目录
- ✅ `loraDir` - LoRA 模型目录
- ✅ `textEncoderDir` - TextEncoder 目录
- ✅ `outputDir` - 输出目录

以下字段仍然只支持文件选择（符合预期）：
- 📁 `sdCppPath` - 可执行文件（.exe, .app, .bin）
- 📁 `vaePath` - VAE 模型文件（.safetensors, .ckpt, .pt, .bin）
- 📁 `loraFiles` - LoRA 模型文件（多选）

## 测试步骤

### Chrome/Edge
1. 打开设置页面
2. 点击"模型目录"旁边的"浏览"按钮
3. 应该弹出**文件夹选择对话框**（顶部有"选择文件夹"按钮）
4. 选择一个包含模型文件的文件夹
5. 输入框应显示选择的文件夹路径
6. 自动触发扫描，下方显示"选择模型"下拉框

### Firefox
1. 打开设置页面
2. 点击"模型目录"旁边的"浏览"按钮
3. 应该弹出文件夹选择对话框
4. 选择一个文件夹并确认
5. 观察是否自动扫描

### Safari (macOS)
1. 打开设置页面
2. 点击"模型目录"旁边的"浏览"按钮
3. 应该弹出 Finder 窗口
4. 选择一个文件夹
5. 确认选择后自动扫描

## 预期行为

### ✅ 正确表现
- 点击浏览按钮后，对话框顶部显示"选择文件夹"或类似提示
- 可以选择任意文件夹（不仅仅是特定类型）
- 选择文件夹后，输入框显示文件夹路径
- 自动触发模型扫描
- 扫描结果显示在下拉框中

### ❌ 错误表现（如果仍然有问题）
- 对话框显示的是文件而不是文件夹
- 只能选择特定类型的文件
- 选择文件夹后没有反应
- 控制台出现错误信息

## 故障排查

### 如果还是只能选择文件

1. **清除浏览器缓存**
   ```
   Cmd + Shift + R (macOS)
   Ctrl + Shift + R (Windows/Linux)
   ```

2. **检查浏览器控制台**
   - 打开开发者工具（F12）
   - 查看是否有 JavaScript 错误
   - 查看 Console 标签页的警告信息

3. **尝试其他浏览器**
   - Chrome: 完全支持 webkitDirectory
   - Firefox: 完全支持 webkitDirectory
   - Safari: 使用 directory 属性

4. **检查代码是否正确部署**
   - 确认前端代码已重新编译
   - 确认开发服务器已重启
   - 在源代码中添加 console.log 验证函数被调用

### 调试代码

可以在 `triggerFileSelect` 函数中添加调试信息：

```typescript
console.log('Triggering file select for:', field);
console.log('Is directory:', isDirectory);
console.log('Accept value:', fileInputRef.current.accept);
console.log('webkitDirectory value:', fileInputRef.current.webkitDirectory);
```

## 技术说明

### webkitDirectory 属性
- **非标准属性**：不在 HTML 标准中，但被广泛支持
- **作用**：告诉浏览器这是一个文件夹选择器
- **支持**：Chrome, Firefox, Edge, Safari

### directory 属性
- **非标准属性**：Safari 特有的实现
- **作用**：在 macOS Safari 上启用文件夹选择
- **支持**：Safari (macOS/iOS)

### accept 属性
- **空字符串**：允许选择任何文件或文件夹
- **特定类型**：如 `.png,.jpg` 限制只能选择图片
- **影响**：如果设置了文件类型，某些浏览器会阻止文件夹选择

## 相关文件
- [SettingsPage.tsx](./frontend/src/features/settings/pages/SettingsPage.tsx) - 主组件
- [README.md](./README.md) - 完整测试指南
