const BasePage = require('./BasePage');

class DashboardPage extends BasePage {
  get appView() { return BasePage.byId('app-view'); }
  get sidebar() { return BasePage.byId('sidebar'); }
  get pageTitle() { return BasePage.byId('page-title'); }
  get openLogModalBtn() { return BasePage.byId('open-log-modal-btn'); }
  get sleepModal() { return BasePage.byId('sleep-modal'); }
  get sleepLogForm() { return BasePage.byId('sleep-log-form'); }
  get timerToggleBtn() { return BasePage.byId('timer-toggle-btn'); }
  get soundMasterBtn() { return BasePage.byId('sound-master-btn'); }
  get historySearch() { return BasePage.byId('history-search'); }
  get exportCsvBtn() { return BasePage.byId('export-csv-btn'); }
  get exportJsonBtn() { return BasePage.byId('export-json-btn'); }
  get profileForm() { return BasePage.byId('profile-form'); }
  get openReportBtn() { return BasePage.byId('open-report-btn'); }
  get reportModal() { return BasePage.byId('report-modal'); }

  async navigateToSection(pageKey) {
    await this.click(BasePage.byCss(`.nav-item[data-page="${pageKey}"]`));
  }
}

module.exports = DashboardPage;
