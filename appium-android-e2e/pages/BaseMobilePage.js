class BaseMobilePage {
  constructor(driver) {
    this.driver = driver;
  }

  async findByText(text) {
    return this.driver.$(`android=new UiSelector().textContains("${text}")`);
  }

  async findByDesc(desc) {
    return this.driver.$(`android=new UiSelector().descriptionContains("${desc}")`);
  }

  async tapText(text, timeout = 10000) {
    const el = await this.findByText(text);
    await el.waitForDisplayed({ timeout });
    await el.click();
    return el;
  }

  async isTextVisible(text, timeout = 5000) {
    try {
      const el = await this.findByText(text);
      await el.waitForDisplayed({ timeout });
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = BaseMobilePage;
