const { By, until } = require('selenium-webdriver');
const config = require('../config/env');

class BasePage {
  constructor(driver) {
    this.driver = driver;
  }

  async open(relativePath = '') {
    const clean = relativePath.replace(/^\/+/, '');
    const targetUrl = `${config.BASE_URL}${clean}`;
    await this.driver.get(targetUrl);
    await this.driver.wait(
      async () =>
        (await this.driver.executeScript('return document.readyState')) === 'complete',
      config.TIMEOUT_MS
    );
    return targetUrl;
  }

  async waitForVisible(locator, timeoutMs = config.TIMEOUT_MS) {
    const el = await this.driver.wait(until.elementLocated(locator), timeoutMs);
    await this.driver.wait(until.elementIsVisible(el), timeoutMs);
    return el;
  }

  async click(locator) {
    const el = await this.waitForVisible(locator);
    await el.click();
    return el;
  }

  async type(locator, text) {
    const el = await this.waitForVisible(locator);
    await el.clear();
    await el.sendKeys(text);
    return el;
  }

  async getText(locator) {
    const el = await this.driver.findElement(locator);
    return el.getText();
  }

  async isDisplayed(locator) {
    try {
      const el = await this.driver.findElement(locator);
      return await el.isDisplayed();
    } catch {
      return false;
    }
  }

  async getAttribute(locator, attr) {
    const el = await this.driver.findElement(locator);
    return el.getAttribute(attr);
  }

  async setViewport(width, height) {
    await this.driver.manage().window().setRect({ width, height, x: 0, y: 0 });
  }

  async getHorizontalOverflow() {
    return this.driver.executeScript(
      'return document.documentElement.scrollWidth - window.innerWidth;'
    );
  }

  static byId(id) {
    return By.id(id);
  }

  static byCss(selector) {
    return By.css(selector);
  }
}

module.exports = BasePage;
