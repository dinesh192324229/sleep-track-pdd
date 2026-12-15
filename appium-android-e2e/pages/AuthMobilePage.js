const BaseMobilePage = require('./BaseMobilePage');

class AuthMobilePage extends BaseMobilePage {
  async switchToCreateAccount() {
    return this.tapText('Create Account');
  }

  async switchToSignIn() {
    return this.tapText('Sign In');
  }

  async openAdminPortal() {
    return this.tapText('Admin Login Portal');
  }

  async isWelcomeScreenVisible() {
    return this.isTextVisible('Welcome back', 12000);
  }
}

module.exports = AuthMobilePage;
