# 贡献指南 (Contributing Guide)

感谢您对 SD WebUI 项目的关注！本文档将帮助您了解如何参与项目开发。

## 📑 目录

1. [开发环境搭建](#1-开发环境搭建)
2. [代码规范](#2-代码规范)
3. [提交规范](#3-提交规范)
4. [PR 流程](#4-pr-流程)
5. [开发工作流](#5-开发工作流)

---

## 1. 开发环境搭建

### 1.1 Prerequisites

- macOS 12+ (Apple Silicon) - **Currently the only supported platform**
- Windows/Linux support is in development
- Bun 1.0+
- Rust 1.70+ (for Tauri development)
- Git
- Xcode Command Line Tools

### 1.2 安装步骤

```bash
# 1. 克隆项目
git clone https://github.com/your-username/sd-webui.git
cd sd-webui

# 2. 安装依赖
bun install

# 3. 验证安装
bun run dev
```

### 1.3 IDE 推荐

- **VS Code** (推荐)
  - 安装推荐插件：ESLint, Prettier, Rust Analyzer, Tauri
  - 打开项目后会自动应用工作区设置

- **RustRover** (用于 Tauri 开发)

---

## 2. 代码规范

### 2.1 TypeScript 规范

- 使用严格模式 (`strict: true`)
- 所有公开 API 必须有类型注解
- 优先使用 `interface` 定义对象类型
- 使用 `enum` 或联合类型表示枚举值

```typescript
// ✅ Good
interface GenerationParams {
  prompt: string;
  steps: number;
  sampler: 'euler' | 'dpm' | 'heun';
}

// ❌ Bad
type Params = any;
```

### 2.2 React 规范

- 使用函数组件 + Hooks
- 组件名使用 PascalCase
- Props 接口命名为 `{ComponentName}Props`
- 事件处理器命名为 `handle{Event}`

```typescript
interface ButtonProps {
  label: string;
  onClick: () => void;
}

function Button({ label, onClick }: ButtonProps) {
  const handleClick = () => {
    onClick();
  };
  
  return <button onClick={handleClick}>{label}</button>;
}
```

### 2.3 CSS/Tailwind 规范

- 优先使用 Tailwind 工具类
- 自定义样式使用 CSS Modules
- 遵循移动优先的响应式设计

```tsx
// ✅ Good
<div className="flex gap-4 md:grid md:grid-cols-2 lg:grid-cols-3">

// ❌ Bad
<div style={{ display: 'flex', gap: '1rem' }}>
```

### 2.4 Rust 规范 (Tauri)

- 遵循 Rust 官方风格指南
- 使用 `clippy` 检查代码质量
- 错误处理使用 `Result<T, E>`
- 公共 API 添加文档注释

```rust
/// Opens a file dialog and returns the selected path.
/// 
/// # Returns
/// * `Ok(Some(String))` - File path selected
/// * `Ok(None)` - User cancelled
/// * `Err(String)` - Error message
#[tauri::command]
async fn open_file_dialog() -> Result<Option<String>, String> {
    // implementation
}
```

---

## 3. 提交规范

### 3.1 Conventional Commits

本项目采用 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### 3.2 Type 类型

| Type | 说明 |
|------|------|
| `feat` | 新功能 |
| `fix` | Bug 修复 |
| `docs` | 文档更新 |
| `style` | 代码格式（不影响功能） |
| `refactor` | 重构（非功能修改） |
| `perf` | 性能优化 |
| `test` | 测试相关 |
| `chore` | 构建/工具/配置 |

### 3.3 示例

```bash
# 新功能
feat(generation): add real-time preview during generation

# Bug 修复
fix(img2img): correct denoising strength calculation

# 文档
docs(readme): update installation instructions

# 重构
refactor(store): simplify history store actions

# 性能优化
perf(frontend): reduce bundle size by code splitting
```

### 3.4 Git Hooks

项目使用 Husky 自动化检查：

- **pre-commit**: 自动运行 ESLint 和 Prettier
- **commit-msg**: 验证提交信息格式

```bash
# 本地测试 hooks
bun run prepare
git commit -m "feat: test commit"
```

---

## 4. PR 流程

### 4.1 提出 Issue

在创建 PR 前，请先：
1. 搜索现有 Issues 避免重复
2. 创建新 Issue 描述问题或功能建议
3. 等待讨论和确认

### 4.2 Fork 项目

```bash
# 1. GitHub 上 Fork 项目
# 2. 克隆到本地
git clone https://github.com/your-username/sd-webui.git
cd sd-webui

# 3. 添加上游远程仓库
git remote add upstream https://github.com/original-owner/sd-webui.git
```

### 4.3 创建分支

```bash
# 保持主分支同步
git checkout main
git pull upstream main

# 创建功能分支
git checkout -b feature/your-feature-name
```

分支命名规范：
- `feature/xxx` - 新功能
- `fix/xxx` - Bug 修复
- `docs/xxx` - 文档更新
- `refactor/xxx` - 重构

### 4.4 开发与测试

```bash
# 开发模式
bun run dev

# 运行测试
bun run test

# E2E 测试
bun run test:e2e

# 代码检查
bun run lint
bun run typecheck
```

### 4.5 提交代码

```bash
# 添加更改
git add .

# 提交（遵循 Conventional Commits）
git commit -m "feat(component): add new button variant"

# 推送到远程
git push origin feature/your-feature-name
```

### 4.6 创建 Pull Request

1. 在 GitHub 上访问你的 Fork
2. 点击「Compare & pull request」
3. 填写 PR 模板：
   - 标题清晰描述变更
   - 描述说明修改内容和原因
   - 关联相关 Issue（`Closes #123`）
4. 等待 CI 检查通过
5. 请求 Review

### 4.7 Code Review

- 及时回复 Review 意见
- 根据反馈修改代码
- 修改后重新推送（无需 rebase，保持历史清晰）

### 4.8 合并

PR 批准后由维护者合并到主分支。

---

## 5. 开发工作流

### 5.1 日常开发

```bash
# 1. 拉取最新代码
git checkout main
git pull upstream main

# 2. 创建/切换到功能分支
git checkout -b feature/new-feature

# 3. 开发并频繁提交
git add .
git commit -m "feat: implement feature part 1"

# 4. 定期同步主分支
git fetch upstream
git rebase upstream/main

# 5. 推送远程
git push origin feature/new-feature
```

### 5.2 调试技巧

**前端调试**:
```bash
# 启动开发服务器
bun run dev:frontend

# 打开 React DevTools
# Chrome/Edge: 扩展程序 → React Developer Tools
```

**后端调试**:
```bash
# 启动后端服务
bun run dev:server

# 查看日志
# 终端会输出请求日志
```

**Tauri 调试**:
```bash
# 开发模式运行桌面应用
bun run tauri:dev

# 开启开发者工具
# 应用内右键 → Inspect Element
```

### 5.3 性能分析

```bash
# 前端 Bundle 分析
bun run build:frontend
# 生成 dist/stats.html

# 性能测试
# Chrome DevTools → Lighthouse
```

---

## 6. 测试规范

### 6.1 单元测试

```typescript
// features/generation/__tests__/promptParser.test.ts
import { describe, it, expect } from 'vitest';
import { parsePrompt } from '../promptParser';

describe('parsePrompt', () => {
  it('should parse weight syntax', () => {
    const result = parsePrompt('(word:1.5)');
    expect(result).toEqual({ word: 1.5 });
  });
});
```

### 6.2 E2E 测试

```typescript
// e2e/txt2img.spec.ts
import { test, expect } from '@playwright/test';

test('generate image from text prompt', async ({ page }) => {
  await page.goto('/txt2img');
  await page.fill('[data-testid="prompt-input"]', 'sunset');
  await page.click('[data-testid="generate-button"]');
  await expect(page.locator('[data-testid="result-image"]')).toBeVisible();
});
```

### Cross-Platform Testing (Future)

The project is currently only tested on macOS Apple Silicon. If you test on other platforms, please:

1. Record platform information (OS version, hardware specs)
2. Document test results (success/failure)
3. Submit an Issue reporting compatibility issues
4. Welcome to submit a PR adding cross-platform support

**Current Platform Status**:
- ✅ macOS Apple Silicon (M1/M2/M3) - Fully tested
- ⚠️ macOS Intel - Minimal testing, may work
- ❌ Windows - Not yet supported (planned for v0.3.0)
- ❌ Linux - Not yet supported (planned for v0.3.0)

---

## 7. 发布流程

### 7.1 版本号管理

遵循 [Semantic Versioning](https://semver.org/)：
- `MAJOR.MINOR.PATCH` (如 `1.0.0`)
- 破坏性变更 → MAJOR
- 向后兼容功能 → MINOR
- Bug 修复 → PATCH

### 7.2 发布检查清单

- [ ] 所有测试通过
- [ ] 代码覆盖率达标
- [ ] 文档已更新
- [ ] CHANGELOG.md 已更新
- [ ] 版本号已更新
- [ ] 生产构建成功

---

## 8. 联系方式

- GitHub Issues: 提问和讨论
- Email: team@sdwebui.app

---

感谢您的贡献！🎉
