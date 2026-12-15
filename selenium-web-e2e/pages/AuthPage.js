const BasePage = require('./BasePage');

class AuthPage extends BasePage {
  get authView() { return BasePage.byId('auth-view'); }
  get tabLogin() { return BasePage.byId('tab-login'); }
  get tabRegister() { return BasePage.byId('tab-register'); }
  get loginForm() { return BasePage.byId('login-form'); }
  get registerForm() { return BasePage.byId('register-form'); }
  get loginEmail() { return BasePage.byId('login-email'); }
  get loginPassword() { return BasePage.byId('login-password'); }
  get loginError() { return BasePage.byId('login-error'); }
  get forgotPasswordBtn() { return BasePage.byId('forgot-password-btn'); }
  get regName() { return BasePage.byId('reg-name'); }
  get regEmail() { return BasePage.byId('reg-email'); }
  get regPassword() { return BasePage.byId('reg-password'); }
  get regTargetHours() { return BasePage.byId('reg-target-hours'); }
  get regWaketime() { return BasePage.byId('reg-waketime'); }
  get regError() { return BasePage.byId('reg-error'); }
  get adminPortalLink() { return BasePage.byCss('.auth-footer-links a'); }
  get toastContainer() { return BasePage.byId('toast-container'); }
  get loginHeroImage() { return BasePage.byCss('.auth-hero-img'); }

  async switchToLogin() {
    await this.click(this.tabLogin);
  }

  async switchToRegister() {
    await this.click(this.tabRegister);
  }

  async toggleLoginPasswordVisibility() {
    await this.click(BasePage.byCss('[data-toggle-pw="login-password"]'));
  }

  async toggleRegisterPasswordVisibility() {
    await this.click(BasePage.byCss('[data-toggle-pw="reg-password"]'));
  }
}

module.exports = AuthPage;
