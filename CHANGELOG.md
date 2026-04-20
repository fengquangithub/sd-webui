# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [0.1.0-beta] - 2026-04-20

### ⚠️ Beta Release Notice

This is the first public preview release, aimed at collecting community feedback and early testing.

**Tested Platform**: macOS Apple Silicon (M1/M2/M3) only  
**Stability**: Core features functional, some advanced features still in testing  
**API Stability**: Not guaranteed - breaking changes may occur

### ✨ Added Features

#### Core Generation Features
- 🎨 Text-to-Image (txt2img) - Complete prompt editor and parameter panel
- 🖼️ Image-to-Image (img2img) - Image upload and denoising strength control
- ✏️ Inpainting - Canvas mask editor for local repainting
- 🔍 Upscaling - Real-ESRGAN model upscaling (2x/4x)

#### Model & History Management
- 📦 Model Management - Scan, load, unload, switch GGUF models
- 📚 History Gallery - Virtual scrolling, search/filter, favorites
- ⭐ Rating System - 1-5 star rating support

#### Efficiency Tools
- 📋 Preset Management - Built-in style templates and custom presets
- ⚙️ Queue System - Priority scheduling, pause/resume, drag-and-drop
- 🎯 Batch Operations - Batch select, export, format conversion
- ⌨️ Keyboard Shortcuts - Global shortcut support

#### Advanced Features
- 📊 Resource Monitoring - Real-time CPU/Memory/GPU status
- 🖼️ Image Editor - Crop, rotate, scale, flip
- 📝 PNG Info - Generation parameter embedding and reading
- 🎭 Real-time Preview - Streaming preview during generation

#### Desktop Application
- 🖥️ Tauri Integration - Native macOS application packaging
- 📦 DMG Installer - One-click installation
- 🔔 System Tray - Background running support
- 📁 File Dialogs - Native directory selector

### 🎨 UI & Design

- 🌓 Dark/Light theme toggle
- 📱 Responsive layout - Multiple screen sizes support
- ♿ Accessibility improvements - ARIA attributes and keyboard navigation
- 🎭 Smooth animation transitions

### 🛠️ Technical Architecture

#### Frontend
- React 19 + TypeScript
- Zustand state management
- Tailwind CSS 4
- Vite 8 build tool
- React Router 7
- Axios API client
- React Window virtual scrolling

#### Backend
- Bun runtime
- Hono web framework
- SQLite database (Drizzle ORM)
- WebSocket real-time communication
- Subprocess management (stable-diffusion.cpp)

#### Desktop
- Tauri 2.x
- Rust native development
- macOS optimized

### 🧪 Testing & Quality

- ✅ Unit tests (Vitest) - Coverage ~80%
- ✅ E2E tests (Playwright) - Core flow coverage
- ✅ ESLint code standards
- ✅ Prettier auto formatting
- ✅ Husky Git Hooks
- ✅ Conventional Commits

### 📝 Documentation

- README.md usage guide
- Architecture design document
- Development task list
- Project development standards
- API documentation
- Keyboard shortcuts list
- FAQ
- RELEASE_NOTES_BETA.md detailed beta notes

### ⚡ Performance Optimizations

- Frontend bundle splitting (< 500KB gzip)
- Image lazy loading and caching
- Virtual scrolling (1000+ images smooth browsing)
- Memory management and OOM protection
- Process pool warming and recycling

### 🔒 Security

- Input validation and sanitization
- File type and size limits
- CORS configuration
- Secure file operations

### 🧪 Testing Coverage

- ✅ Unit test coverage ~80%
- ✅ E2E tests cover core flows
- ⚠️ Cross-platform: macOS Apple Silicon only
- ⚠️ Model compatibility: Partially tested

### 🔮 Next Steps

- Expand model compatibility testing
- Fix reported bugs
- Performance optimization
- Windows/Linux support exploration

---

## [1.0.0] - 2026-03-29

### ✨ 新增功能

#### 核心生成功能
- 🎨 文生图 (txt2img) - 完整的提示词编辑器和参数调节面板
- 🖼️ 图生图 (img2img) - 支持图片上传和去噪强度控制
- ✏️ 图像修复 (inpaint) - Canvas 蒙版编辑器，支持局部重绘
- 🔍 超分辨率 (upscale) - Real-ESRGAN 模型放大 (2x/4x)

#### 模型与历史管理
- 📦 模型管理 - 扫描、加载、卸载、切换 GGUF 模型
- 📚 历史记录画廊 - 虚拟滚动、搜索筛选、收藏管理
- ⭐ 图片评分系统 - 支持 1-5 星评分

#### 效率工具
- 📋 预设管理 - 内置风格模板和自定义预设
- ⚙️ 队列系统 - 优先级调度、暂停/恢复、拖拽排序
- 🎯 批量操作 - 批量选择、导出、格式转换
- ⌨️ 快捷键系统 - 全局快捷键支持

#### 高级功能
- 📊 资源监控 - CPU/内存/GPU 实时状态显示
- 🖼️ 图片编辑器 - 裁剪、旋转、缩放、翻转
- 📝 PNG Info - 生成参数嵌入和读取
- 🎭 实时预览 - 生成过程流式预览图

#### 桌面应用
- 🖥️ Tauri 集成 - 原生 macOS 应用打包
- 📦 DMG 安装包 - 一键安装体验
- 🔔 系统托盘 - 后台运行支持
- 📁 文件对话框 - 原生目录选择器

### 🎨 界面与设计

- 🌓 暗色/亮色主题切换
- 📱 响应式布局 - 适配多种屏幕尺寸
- ♿ 无障碍优化 - ARIA 属性和键盘导航
- 🎭 流畅动画过渡效果

### 🛠️ 技术架构

#### 前端
- React 19 + TypeScript
- Zustand 状态管理
- Tailwind CSS 4
- Vite 8 构建工具
- React Router 7
- Axios API 客户端
- React Window 虚拟滚动

#### 后端
- Bun 运行时
- Hono Web 框架
- SQLite 数据库 (Drizzle ORM)
- WebSocket 实时通信
- 子进程管理 (stable-diffusion.cpp)

#### 桌面端
- Tauri 2.x
- Rust 原生开发
- macOS 优化

### 🧪 测试与质量

- ✅ 单元测试 (Vitest) - 覆盖率 ≥ 80%
- ✅ E2E 测试 (Playwright) - 核心流程覆盖
- ✅ ESLint 代码规范
- ✅ Prettier 自动格式化
- ✅ Husky Git Hooks
- ✅ Conventional Commits 提交规范

### 📝 文档

- README.md 使用指南
- 架构设计文档
- 开发任务清单
- 项目开发规范
- API 接口文档
- 快捷键列表
- 常见问题 FAQ

### ⚡ 性能优化

- 前端 Bundle 分割 (< 500KB gzip)
- 图片懒加载和缓存
- 虚拟滚动 (1000+ 图片流畅浏览)
- 内存管理和 OOM 保护
- 进程池预热和回收

### 🔒 安全性

- 输入验证和 sanitization
- 文件类型和大小限制
- CORS 配置
- 安全的文件操作

---

## 已知问题

- DMG 打包在某些系统上可能需要额外的签名步骤
- 首次启动时需要手动配置模型目录

## 升级指南

从旧版本升级：

```bash
git pull origin main
bun install
bun run build
```

## 致谢

感谢所有贡献者和开源项目：
- [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp)
- [Tauri](https://tauri.app/)
- [React](https://react.dev/)
- [Bun](https://bun.sh/)

---

**注意**: 本项目处于 v1.0.0 正式发布版本。
