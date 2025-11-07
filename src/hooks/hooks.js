const { Before, After, AfterAll, Status } = require('@cucumber/cucumber');
const { chromium } = require('playwright');
const Logger = require('../utils/Logger');
const AllureHelper = require('../utils/AllureHelper');
const CookieHelper = require('../utils/CookieHelper');

let browser;

Before({ timeout: 60 * 1000 }, async function (scenario) {
  const headless = process.env.HEADLESS !== 'false';
  browser = await chromium.launch({ headless });
  const context = await browser.newContext();
  const page = await context.newPage();

  this.browser = browser;
  this.context = context;
  this.page = page;
  this.allure = AllureHelper;

  Logger.info('Launched browser for scenario', scenario.pickle.name);
});

After(async function ({ result }) {
  try {
    if (result?.status === Status.FAILED) {
      const buf = await this.page.screenshot({ fullPage: true });
      const path = AllureHelper.addAttachment(buf, 'failure-screenshot', 'image/png');
      Logger.info('Saved failure screenshot ->', path);
    }
  } catch (err) {
    Logger.error('Error in After hook', err);
  } finally {
    try { if (this.context) await this.context.close(); } catch(e){}
    try { if (this.browser) await this.browser.close(); } catch(e){}
  }
});

AfterAll(async function () { /* no-op for now */ });
