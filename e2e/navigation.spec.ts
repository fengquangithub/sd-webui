import { test, expect } from '@playwright/test';

/**
 * E2E 测试 - 导航和路由功能
 */
test.describe('导航功能', () => {
  test('应该能从侧边栏导航到各个页面', async ({ page }) => {
    await page.goto('/');

    // 等待侧边栏加载
    await page.waitForSelector('nav, [class*="sidebar"], [class*="Sidebar"]');

    // 测试文生图导航
    const txt2imgLink = page.locator(
      'a[href="/txt2img"], a:has-text("文生图"), a:has-text("Text")',
    );
    if (await txt2imgLink.isVisible()) {
      await txt2imgLink.click();
      await expect(page).toHaveURL(/.*txt2img/);
    }

    // 测试图生图导航
    const img2imgLink = page.locator(
      'a[href="/img2img"], a:has-text("图生图"), a:has-text("Image")',
    );
    if (await img2imgLink.isVisible()) {
      await img2imgLink.click();
      await expect(page).toHaveURL(/.*img2img/);
    }

    // 测试历史记录导航
    const historyLink = page.locator(
      'a[href="/history"], a:has-text("历史"), a:has-text("History")',
    );
    if (await historyLink.isVisible()) {
      await historyLink.click();
      await expect(page).toHaveURL(/.*history/);
    }

    // 测试模型管理导航
    const modelsLink = page.locator('a[href="/models"], a:has-text("模型"), a:has-text("Model")');
    if (await modelsLink.isVisible()) {
      await modelsLink.click();
      await expect(page).toHaveURL(/.*models/);
    }

    // 测试设置导航
    const settingsLink = page.locator(
      'a[href="/settings"], a:has-text("设置"), a:has-text("Setting")',
    );
    if (await settingsLink.isVisible()) {
      await settingsLink.click();
      await expect(page).toHaveURL(/.*settings/);
    }
  });

  test('应该能使用浏览器前进后退', async ({ page }) => {
    // 访问多个页面
    await page.goto('/txt2img');
    await expect(page).toHaveURL(/.*txt2img/);

    await page.goto('/history');
    await expect(page).toHaveURL(/.*history/);

    // 测试后退
    await page.goBack();
    await expect(page).toHaveURL(/.*txt2img/);

    // 测试前进
    await page.goForward();
    await expect(page).toHaveURL(/.*history/);
  });

  test('404 页面应该正确显示', async ({ page }) => {
    await page.goto('/non-existent-page-12345');

    // 验证 404 页面
    await expect(page.locator('h1')).toContainText('404');
    await expect(page.locator('text=页面未找到')).toBeVisible();
  });
});
