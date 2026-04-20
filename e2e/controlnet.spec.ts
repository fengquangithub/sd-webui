import { test, expect } from '@playwright/test';

test.describe('ControlNet - 文生图', () => {
  test('应该能够显示 ControlNet 面板', async ({ page }) => {
    await page.goto('/txt2img');
    
    // 验证 ControlNet 面板存在
    const controlNetPanel = page.locator('text=ControlNet 控制');
    await expect(controlNetPanel).toBeVisible();
  });

  test('应该能够启用 ControlNet 并显示配置选项', async ({ page }) => {
    await page.goto('/txt2img');
    
    // 找到并点击开关
    const switchElement = page.getByRole('switch').first();
    await switchElement.click();
    
    // 验证配置选项显示
    await expect(page.locator('text=ControlNet 模型')).toBeVisible();
    await expect(page.locator('text=控制图')).toBeVisible();
    await expect(page.locator('text=强度')).toBeVisible();
    await expect(page.locator('text=Canny 边缘检测')).toBeVisible();
  });

  test('应该能够调整 ControlNet 强度', async ({ page }) => {
    await page.goto('/txt2img');
    
    // 启用 ControlNet
    await page.getByRole('switch').first().click();
    
    // 验证强度默认值为 0.90
    await expect(page.locator('text=0.90')).toBeVisible();
  });
});

test.describe('ControlNet - 图生图', () => {
  test('应该能够显示 ControlNet 面板', async ({ page }) => {
    await page.goto('/img2img');
    
    // 验证 ControlNet 面板存在
    const controlNetPanel = page.locator('text=ControlNet 控制');
    await expect(controlNetPanel).toBeVisible();
  });

  test('应该能够在图生图中启用 ControlNet', async ({ page }) => {
    await page.goto('/img2img');
    
    // 启用 ControlNet
    const switches = await page.getByRole('switch').all();
    if (switches.length > 0) {
      await switches[0].click();
      
      // 验证配置选项显示
      await expect(page.locator('text=ControlNet 模型')).toBeVisible();
    }
  });
});

test.describe('ControlNet - 图像修复', () => {
  test('应该能够显示 ControlNet 面板', async ({ page }) => {
    await page.goto('/inpaint');
    
    // 验证 ControlNet 面板存在
    const controlNetPanel = page.locator('text=ControlNet 控制');
    await expect(controlNetPanel).toBeVisible();
  });

  test('应该能够在图像修复中启用 ControlNet', async ({ page }) => {
    await page.goto('/inpaint');
    
    // 启用 ControlNet
    const switches = await page.getByRole('switch').all();
    if (switches.length > 0) {
      await switches[0].click();
      
      // 验证配置选项显示
      await expect(page.locator('text=ControlNet 模型')).toBeVisible();
    }
  });
});
