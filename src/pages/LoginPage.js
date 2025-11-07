const { BasePage } = require('./BasePage');

class LoginPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page - Playwright Page object
   * @param {import('@playwright/test').BrowserContext} [context]
   * @param {import('@playwright/test').Browser} [browser]
   */
  constructor(page, context, browser) {
    super(page, context, browser);

    // Define locators (you can use CSS/XPath/text selectors)
    this.usernameInput = '#username';
    this.passwordInput = '#password';
    this.loginButton = '#loginBtn';
    this.errorMessage = '.error-message';
  }

  /**
   * Navigate to the login page.
   * @returns {Promise<void>}
   */
  async open() {
    await this.navigateTo(`${this.baseUrl}/login`);
  }

  /**
   * Perform login with given credentials.
   * @param {string} username
   * @param {string} password
   * @returns {Promise<void>}
   */
  async login(username, password) {
    await this.type(this.usernameInput, username);
    await this.type(this.passwordInput, password);
    await this.click(this.loginButton);
  }

  /**
   * Validate error message text.
   * @param {string} expectedText
   * @returns {Promise<void>}
   */
  async validateErrorMessage(expectedText) {
    await this.assertContainsText(this.errorMessage, expectedText);
  }
}

module.exports = { LoginPage };
