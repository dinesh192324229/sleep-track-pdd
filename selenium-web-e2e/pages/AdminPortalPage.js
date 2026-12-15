const BasePage = require('./BasePage');

class AdminPortalPage extends BasePage {
  get adminAuthView() { return BasePage.byId('admin-auth-view'); }
  get adminAppView() { return BasePage.byId('admin-app-view'); }
  get shieldBadge() { return BasePage.byCss('.admin-shield-badge'); }
  get adminEmail() { return BasePage.byId('admin-email'); }
  get adminPassword() { return BasePage.byId('admin-password'); }
  get togglePwBtn() { return BasePage.byId('admin-toggle-pw'); }
  get loginError() { return BasePage.byId('admin-login-error'); }
  get backToUserLink() { return BasePage.byCss('.admin-login-footer a'); }

  async openAdminPortal() {
    return this.open('admin.html');
  }
}

module.exports = AdminPortalPage;
