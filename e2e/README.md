# Playwright 测试脚本

Playwright 测试使用 @playwright/test 运行器。

## 命令

```bash
# 运行所有 E2E 测试
bun run test:e2e

# 以有头模式运行（显示浏览器）
bun run test:e2e:headed

# 以调试模式运行
bun run test:e2e:debug

# 打开 UI 模式
bun run test:e2e:ui

# 运行特定测试文件
bun run test:e2e e2e/txt2img.spec.ts

# 运行特定浏览器的测试
bun run test:e2e --project=chromium

# 生成 HTML 报告
bun run test:e2e --reporter=html
```

## 测试文件说明

- `txt2img.spec.ts` - 文生图功能测试
- `history.spec.ts` - 历史记录功能测试
- `models.spec.ts` - 模型管理功能测试
- `navigation.spec.ts` - 导航和路由测试
- `global.setup.ts` - 全局测试设置

## 配置选项

详见 `playwright.config.ts`：

- 超时时间：30 秒
- 重试次数：CI 环境 2 次，本地 0 次
- 浏览器：Chromium, Firefox, WebKit
- 移动设备：Pixel 5, iPhone 12
