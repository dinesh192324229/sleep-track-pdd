const BaseMobilePage = require('./BaseMobilePage');

class AdminMobilePage extends BaseMobilePage {
  async isAdminLoginVisible() {
    return this.isTextVisible('SleepTrack Admin', 10000);
  }

  async returnToUserLogin() {
    return this.tapText('Back to User Login');
  }
}

module.exports = AdminMobilePage;
