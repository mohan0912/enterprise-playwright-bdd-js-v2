const { Given, When, Then } = require('@cucumber/cucumber');
const chai = require('chai');
const expect = chai.expect;
const Env = require('../utils/EnvConfig');
const Logger = require('../utils/Logger');
const LoginPage = require('../pages/LoginPage');

Given('I open the application', async function () {
  await this.page.goto(Env.BASE_URL);
  Logger.info('Opened app at', Env.BASE_URL);
});

When('I login with username {string} and password {string}', async function (username, password) {
  const login = new LoginPage(this.page);
  await login.login(username, password);
  await this.page.waitForTimeout(1000);
});

Then('I should see {string} on the page', async function (expectedText) {
  const bodyText = await this.page.content();
  expect(bodyText).to.include(expectedText);
});
