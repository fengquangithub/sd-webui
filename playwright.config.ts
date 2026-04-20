import { defineConfig, devices } from '@playwright/test';

/**
 * 阅读 https://playwright.dev/docs/test-configuration 了解配置选项的详细信息
 */
export default defineConfig({
  testDir: './e2e',

  /* 每个测试的最大超时时间 */
  timeout: 30 * 1000,

  /* 每个测试步骤的最大超时时间 */
  expect: {
    timeout: 5000,
  },

  /* 失败后完全重新运行测试的次数 */
  retries: process.env.CI ? 2 : 0,

  /* 并行工作器数量 */
  workers: process.env.CI ? 1 : undefined,

  /* 报告测试结果 */
  reporter: [['html', { outputFolder: 'playwright-report' }], ['list']],

  /* 所有项目的共享选项 */
  use: {
    /* 每个操作的最大超时时间 */
    actionTimeout: 10000,

    /* 收集跟踪信息，用于调试（on-first-retry/on-all-retained/off） */
    trace: 'on-first-retry',

    /* 录制视频（on-first-retry/on-all-retained/off/retain-on-failure） */
    video: 'retain-on-failure',

    /* 浏览器上下文选项 */
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
  },

  /* 配置在多个项目中使用的浏览器 */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    /* 针对移动设备的测试 */
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
  ],

  /* 运行本地开发服务器 */
  webServer: {
    command: 'bun run dev:frontend',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
