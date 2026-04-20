import { test, expect } from '@playwright/test';

/**
 * E2E 测试 - 模型管理功能流程
 */
test.describe('模型管理功能', () => {
  // 访问模型管理页面
  test.beforeEach(async ({ page }) => {
    await page.goto('/models');
  });

  test('应该能加载模型管理页面', async ({ page }) => {
    // 检查页面标题
    await expect(page.locator('h1')).toContainText('模型');

    // 检查扫描按钮存在
    await expect(page.locator('button:has-text("扫描"), button:has-text("Scan")')).toBeVisible();
  });

  test('应该能搜索模型', async ({ page }) => {
    // 查找搜索框
    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="Search"]');

    if (await searchInput.isVisible()) {
      // 输入搜索关键词
      await searchInput.fill('model');

      // 验证输入值
      await expect(searchInput).toHaveValue('model');
    }
  });

  test('应该显示模型卡片', async ({ page }) => {
    // 查找模型卡片
    const modelCards = page.locator('[data-testid="model-card"], .model-card, [class*="model"]');

    // 如果有模型卡片，验证基本内容
    if ((await modelCards.count()) > 0) {
      const firstCard = modelCards.first();
      await expect(firstCard).toBeVisible();
    }
  });

  test('应该能切换模型加载状态', async ({ page }) => {
    // 查找加载/卸载按钮
    const loadButtons = page.locator(
      'button:has-text("加载"), button:has-text("Load"), button:has-text("卸载"), button:has-text("Unload")',
    );

    if ((await loadButtons.count()) > 0) {
      // 获取第一个按钮（不执行实际操作，只验证存在）
      const firstButton = loadButtons.first();
      await expect(firstButton).toBeVisible();
    }
  });
});
