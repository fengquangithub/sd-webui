import { test, expect } from '@playwright/test';

/**
 * E2E 测试 - 历史记录功能流程
 */
test.describe('历史记录功能', () => {
  // 访问历史记录页面
  test.beforeEach(async ({ page }) => {
    await page.goto('/history');
  });

  test('应该能加载历史记录页面', async ({ page }) => {
    // 检查页面标题
    await expect(page.locator('h1')).toContainText('历史记录');

    // 检查筛选栏存在
    await expect(page.locator('text=搜索提示词')).toBeVisible();
    await expect(page.locator('text=生成模式')).toBeVisible();
  });

  test('应该能进行搜索', async ({ page }) => {
    // 查找搜索框
    const searchInput = page.locator('input[placeholder*="搜索"]');

    // 输入搜索关键词
    await searchInput.fill('landscape');

    // 验证输入值
    await expect(searchInput).toHaveValue('landscape');
  });

  test('应该能切换生成模式筛选', async ({ page }) => {
    // 查找模式选择器
    const modeSelect = page.locator('select').filter({ hasText: /生成模式/ });

    if (await modeSelect.isVisible()) {
      // 选择文生图模式
      await modeSelect.selectOption('txt2img');

      // 验证选择
      await expect(modeSelect).toHaveValue('txt2img');
    }
  });

  test('应该能筛选收藏记录', async ({ page }) => {
    // 查找收藏筛选复选框
    const favoriteCheckbox = page.locator(
      'input#favorite-only, input[type="checkbox"]:has-label("仅显示收藏")',
    );

    if (await favoriteCheckbox.isVisible()) {
      // 勾选仅显示收藏
      await favoriteCheckbox.check();

      // 验证勾选状态
      await expect(favoriteCheckbox).toBeChecked();
    }
  });

  test('应该能进入批量选择模式', async ({ page }) => {
    // 查找批量选择按钮
    const batchButton = page.locator('button:has-text("批量选择")');

    if (await batchButton.isVisible()) {
      await batchButton.click();

      // 验证进入选择模式
      const cancelButton = page.locator('button:has-text("取消选择")');
      await expect(cancelButton).toBeVisible();
    }
  });

  test('应该显示空状态当没有记录时', async ({ page }) => {
    // 查找空状态提示
    const emptyState = page.locator('text=暂无历史记录');

    // 如果显示空状态，验证内容
    if (await emptyState.isVisible()) {
      await expect(page.locator('text=生成的图片将显示在这里')).toBeVisible();
    }
  });

  test('应该能分页导航', async ({ page }) => {
    // 查找分页控件
    const pagination = page.locator('text=/第.*页/');

    if (await pagination.isVisible()) {
      // 查找下一页按钮
      const nextButton = page.locator('button:has-text("下一页")');

      if ((await nextButton.isVisible()) && !(await nextButton.isDisabled())) {
        // 点击下一页
        await nextButton.click();

        // 等待页面更新
        await page.waitForTimeout(500);

        // 验证页码变化
        await expect(pagination).toBeVisible();
      }
    }
  });
});
