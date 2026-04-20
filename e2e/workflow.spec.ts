import { test, expect } from '@playwright/test';
import { Txt2ImgPage, HistoryPage } from './fixtures/pages';

/**
 * E2E 测试 - 完整生成流程
 */
test.describe('完整生成流程', () => {
  let txt2ImgPage: Txt2ImgPage;
  let historyPage: HistoryPage;

  test.beforeEach(async ({ page }) => {
    txt2ImgPage = new Txt2ImgPage(page, 'http://localhost:5173');
    historyPage = new HistoryPage(page, 'http://localhost:5173');
  });

  test('完整的文生图流程', async ({ page }) => {
    // 1. 访问文生图页面
    await txt2ImgPage.goto();
    await txt2ImgPage.waitForLoad();

    // 2. 输入提示词
    await txt2ImgPage.enterPrompt('A beautiful landscape with mountains, lakes, and blue sky');
    await txt2ImgPage.enterNegativePrompt('low quality, blurry, ugly');

    // 3. 验证输入
    await expect(txt2ImgPage.promptInput).toHaveValue(
      'A beautiful landscape with mountains, lakes, and blue sky',
    );

    // 4. 检查生成按钮存在
    await expect(txt2ImgPage.generateButton).toBeVisible();

    // 注意：不实际执行生成，因为需要后端服务
  });

  test('查看历史记录流程', async ({ page }) => {
    // 1. 访问历史记录页面
    await historyPage.goto();
    await historyPage.waitForLoad();

    // 2. 验证页面加载
    await expect(historyPage.searchInput).toBeVisible();

    // 3. 测试搜索功能
    await historyPage.search('landscape');
    await expect(historyPage.searchInput).toHaveValue('landscape');

    // 4. 清除搜索
    await historyPage.searchInput.clear();
    await expect(historyPage.searchInput).toHaveValue('');
  });

  test('从文生图导航到历史记录', async ({ page }) => {
    // 1. 先在文生图页面
    await txt2ImgPage.goto();
    await expect(page).toHaveURL(/.*txt2img/);

    // 2. 导航到历史记录
    const historyLink = page.locator(
      'a[href="/history"], a:has-text("历史"), a:has-text("History")',
    );
    if (await historyLink.isVisible()) {
      await historyLink.click();
      await expect(page).toHaveURL(/.*history/);

      // 3. 验证历史记录页面加载
      await expect(historyPage.searchInput).toBeVisible();
    }
  });
});
