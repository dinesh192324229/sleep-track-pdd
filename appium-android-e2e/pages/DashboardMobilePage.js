const BaseMobilePage = require('./BaseMobilePage');

class DashboardMobilePage extends BaseMobilePage {
  async openTab(label) {
    return this.tapText(label);
  }

  async openLogSleepModal() {
    return this.tapText('Log Last Night');
  }

  async isOverviewVisible() {
    return this.isTextVisible('Readiness & Quality');
  }
}

module.exports = DashboardMobilePage;
