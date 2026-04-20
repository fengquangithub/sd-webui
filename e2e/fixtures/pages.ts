import { test, expect, type Page } from '@playwright/test';

/**
 * 通用页面对象模型
 */
export class BasePage {
  constructor(
    protected page: Page,
    protected baseURL: string,
  ) {}

  async goto(path: string) {
    await this.page.goto(`${this.baseURL}${path}`);
  }

  async getTitle() {
    return this.page.title();
  }

  async waitForLoad() {
    await this.page.waitForLoadState('networkidle');
  }
}

/**
 * 文生图页面对象
 */
export class Txt2ImgPage extends BasePage {
  async goto() {
    await super.goto('/txt2img');
  }

  get promptInput() {
    return this.page.locator('textarea[placeholder*="提示词"]');
  }

  get negativePromptInput() {
    return this.page.locator('textarea[placeholder*="负向"]');
  }

  get generateButton() {
    return this.page.locator('button:has-text("开始生成")');
  }

  get abortButton() {
    return this.page.locator('button:has-text("中止")');
  }

  async enterPrompt(prompt: string) {
    await this.promptInput.fill(prompt);
  }

  async enterNegativePrompt(negative: string) {
    await this.negativePromptInput.fill(negative);
  }

  async clickGenerate() {
    await this.generateButton.click();
  }

  async clickAbort() {
    await this.abortButton.click();
  }

  async isGenerating() {
    return this.abortButton.isVisible();
  }
}

/**
 * 历史记录页面对象
 */
export class HistoryPage extends BasePage {
  async goto() {
    await super.goto('/history');
  }

  get searchInput() {
    return this.page.locator('input[placeholder*="搜索"]');
  }

  get modeSelect() {
    return this.page.locator('select').filter({ hasText: /生成模式/ });
  }

  get favoriteCheckbox() {
    return this.page.locator('input#favorite-only');
  }

  get batchButton() {
    return this.page.locator('button:has-text("批量选择")');
  }

  async search(prompt: string) {
    await this.searchInput.fill(prompt);
  }

  async selectMode(mode: string) {
    await this.modeSelect.selectOption(mode);
  }

  async filterFavorites() {
    await this.favoriteCheckbox.check();
  }

  async enterBatchMode() {
    await this.batchButton.click();
  }

  async getRecordCount() {
    const cards = this.page.locator('[class*="card"], [data-testid*="card"]');
    return cards.count();
  }
}

/**
 * 模型管理页面对象
 */
export class ModelsPage extends BasePage {
  async goto() {
    await super.goto('/models');
  }

  get scanButton() {
    return this.page.locator('button:has-text("扫描"), button:has-text("Scan")');
  }

  get searchInput() {
    return this.page.locator('input[placeholder*="搜索"]');
  }

  async clickScan() {
    await this.scanButton.click();
  }

  async searchModel(name: string) {
    await this.searchInput.fill(name);
  }

  async getModelCount() {
    const cards = this.page.locator('[class*="model-card"]');
    return cards.count();
  }
}

/**
 * 设置页面对象
 */
export class SettingsPage extends BasePage {
  async goto() {
    await super.goto('/settings');
  }

  get saveButton() {
    return this.page.locator('button:has-text("保存"), button:has-text("Save")');
  }

  async saveSettings() {
    await this.saveButton.click();
  }
}
