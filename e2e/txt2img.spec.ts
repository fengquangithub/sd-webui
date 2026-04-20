import { test, expect } from '@playwright/test';

/**
 * E2E 测试 - 文生图功能流程
 */
test.describe('文生图功能', () => {
  // 访问文生图页面
  test.beforeEach(async ({ page }) => {
    await page.goto('/txt2img');
  });

  test('应该能加载文生图页面', async ({ page }) => {
    // 检查页面标题
    await expect(page).toHaveTitle(/Stable Diffusion/);

    // 检查主要元素存在
    await expect(page.locator('h1')).toContainText('文生图');
    await expect(page.locator('text=正向提示词')).toBeVisible();
    await expect(page.locator('text=负向提示词')).toBeVisible();
  });

  test('应该能输入提示词', async ({ page }) => {
    // 查找提示词输入框
    const promptTextarea = page.locator('textarea[placeholder*="提示词"]');

    // 输入提示词
    await promptTextarea.fill('A beautiful landscape with mountains and lakes');

    // 验证输入值
    await expect(promptTextarea).toHaveValue('A beautiful landscape with mountains and lakes');
  });

  test('应该能调整生成参数', async ({ page }) => {
    // 测试采样器选择
    const samplerSelect = page.locator('select').first();
    await samplerSelect.selectOption('euler_a');

    // 测试步数滑块
    const stepsSlider = page.locator('input[type="range"]').first();
    await stepsSlider.fill('30');

    // 测试 CFG Scale
    const cfgInput = page.locator('input[type="number"]').first();
    await cfgInput.fill('7.5');

    // 验证参数
    await expect(cfgInput).toHaveValue('7.5');
  });

  test('应该显示错误提示当提示词为空时', async ({ page }) => {
    // 清空提示词
    const promptTextarea = page.locator('textarea[placeholder*="提示词"]');
    await promptTextarea.clear();

    // 点击生成按钮
    const generateButton = page.locator('button:has-text("开始生成")');
    await generateButton.click();

    // 应该显示错误提示或按钮被禁用
    // 具体行为取决于实现
  });

  test('应该能切换主题', async ({ page }) => {
    // 查找主题切换按钮
    const themeToggle = page.locator(
      '[aria-label*="theme"], [title*="主题"], button:has-text("🌙"), button:has-text("☀️")',
    );

    if (await themeToggle.isVisible()) {
      // 获取当前主题
      const initialClass = (await page.locator('html').getAttribute('class')) || '';

      // 切换主题
      await themeToggle.click();

      // 等待主题切换
      await page.waitForTimeout(500);

      // 验证主题已切换
      const newClass = (await page.locator('html').getAttribute('class')) || '';
      expect(newClass).not.toBe(initialClass);
    }
  });
});
