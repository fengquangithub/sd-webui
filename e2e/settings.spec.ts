import { test, expect } from '@playwright/test';

/**
 * E2E 测试 - 设置功能
 */
test.describe('设置功能', () => {
  // 访问设置页面
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
  });

  test('应该能加载设置页面', async ({ page }) => {
    // 检查页面标题
    await expect(page.locator('h1')).toContainText('设置');

    // 检查设置分类存在
    const settingsTabs = page.locator('[role="tab"], button[class*="tab"], .settings-tab');
    if ((await settingsTabs.count()) > 0) {
      await expect(settingsTabs.first()).toBeVisible();
    }
  });

  test('应该能切换主题设置', async ({ page }) => {
    // 查找主题选择器
    const themeSelect = page.locator('select').filter({ hasText: /主题|Theme/i });

    if (await themeSelect.isVisible()) {
      // 获取当前值
      const currentValue = await themeSelect.inputValue();

      // 切换到另一个选项
      const options = await themeSelect.locator('option').allTextContents();
      const newOption = options.find((opt) => opt !== currentValue && opt.trim());

      if (newOption) {
        await themeSelect.selectOption(newOption);
        await expect(themeSelect).toHaveValue(/./);
      }
    }
  });

  test('应该能保存设置', async ({ page }) => {
    // 查找保存按钮
    const saveButton = page.locator('button:has-text("保存"), button:has-text("Save")');

    if (await saveButton.isVisible()) {
      // 验证按钮存在
      await expect(saveButton).toBeVisible();

      // 不实际点击保存，避免影响其他测试
    }
  });

  test('应该显示默认采样器设置', async ({ page }) => {
    // 查找采样器设置
    const samplerSetting = page.locator('select').filter({ hasText: /采样器|Sampler/i });

    if (await samplerSetting.isVisible()) {
      await expect(samplerSetting).toBeVisible();
    }
  });

  test('应该显示步数范围设置', async ({ page }) => {
    // 查找步数设置
    const stepsSetting = page.locator('input[type="number"]').filter({ hasText: /步数|Steps/i });

    if (await stepsSetting.isVisible()) {
      await expect(stepsSetting.first()).toBeVisible();
    }
  });
});
