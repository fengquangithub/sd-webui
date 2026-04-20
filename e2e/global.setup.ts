import { test as setup } from '@playwright/test';

/**
 * 全局设置 - 在所有测试之前执行
 */
setup('初始化测试环境', async ({ page }) => {
  // 可以在这里进行一些全局的初始化操作
  // 例如：登录、设置初始数据等

  // 保存状态以便后续测试使用
  await page.context().storageState({ path: 'e2e/.auth/user.json' });
});
