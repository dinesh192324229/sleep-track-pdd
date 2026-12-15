class BaseMobilePage {
  constructor(driver) {
    this.driver = driver;
  }

  async findByText(text) {
    const safe = String(text).replace(/"/g, '\\"');
    return this.driver.$(
      `//*[contains(@content-desc, "${safe}") or contains(@text, "${safe}") or contains(@hint, "${safe}")]`
    );
  }

  async findByDesc(desc) {
    return this.driver.$(`android=new UiSelector().descriptionContains("${desc}")`);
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
    const firstWait = Math.max(2500, Math.floor(timeout * 0.45));
    try {
      const el = await this.findByText(text);
      await el.waitForDisplayed({ timeout: firstWait });
      return el;
    } catch {
      await this.swipeVertical(0.72, 0.3);
      try {
        const el = await this.findByText(text);
        await el.waitForDisplayed({ timeout: 3000 });
        return el;
      } catch {
        await this.swipeVertical(0.3, 0.78);
        const el = await this.findByText(text);
        await el.waitForDisplayed({ timeout: 3500 });
        return el;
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
