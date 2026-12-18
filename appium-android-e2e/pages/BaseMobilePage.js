class BaseMobilePage {
  constructor(driver) {
    this.driver = driver;
  }

  async findByText(text) {
    const safe = String(text).replace(/"/g, '\\"');
    return this.driver.$(`android=new UiSelector().textContains("${safe}")`);
  }

  async findByDesc(desc) {
    const safe = String(desc).replace(/"/g, '\\"');
    return this.driver.$(`android=new UiSelector().descriptionContains("${safe}")`);
  }

  async findFirstDisplayed(text, waitMs) {
    const half = Math.max(1200, Math.floor(waitMs / 2));
    try {
      const descEl = await this.findByDesc(text);
      await descEl.waitForDisplayed({ timeout: half });
      return descEl;
    } catch {
      const textEl = await this.findByText(text);
      await textEl.waitForDisplayed({ timeout: half });
      return textEl;
    }
  }

  async swipeVertical(startY, endY) {
    const { width, height } = await this.driver.getWindowRect();
    const x = Math.round(width / 2);
    await this.driver.performActions([
      {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
        actions: [
          { type: 'pointerMove', duration: 0, x, y: Math.round(height * startY) },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 100 },
          { type: 'pointerMove', duration: 350, x, y: Math.round(height * endY) },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await this.driver.releaseActions();
  }

  async findVisibleWithScroll(text, timeout = 12000) {
    const firstWait = Math.max(3000, Math.floor(timeout * 0.55));
    try {
      return await this.findFirstDisplayed(text, firstWait);
    } catch {
      await this.swipeVertical(0.72, 0.3);
      try {
        return await this.findFirstDisplayed(text, 3000);
      } catch {
        await this.swipeVertical(0.3, 0.78);
        return await this.findFirstDisplayed(text, 3500);
      }
    }
  }

  async tapText(text, timeout = 12000) {
    const el = await this.findVisibleWithScroll(text, timeout);
    await el.click();
    return el;
  }

  async isTextVisible(text, timeout = 6000) {
    try {
      await this.findVisibleWithScroll(text, timeout);
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = BaseMobilePage;
