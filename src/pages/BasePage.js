const { expect } = require('@playwright/test');

/**
 * BasePage - a comprehensive Playwright page object base class.
 *
 * Provides navigation, waiting, element interactions, assertions,
 * network helpers, storage helpers, tracing, clipboard utilities, and
 * many other convenience helpers used across page objects.
 */
class BasePage {
  /**
   * Create a BasePage.
   * @param {import('@playwright/test').Page} page - Playwright Page instance
   * @param {import('@playwright/test').BrowserContext} [context] - optional BrowserContext
   * @param {import('@playwright/test').Browser} [browser] - optional Browser instance
   */
  constructor(page, context, browser) {
    /** @type {number} */
    this.defaultTimeout = 30000;
    /** @type {import('@playwright/test').Page} */
    this.page = page;
    /** @type {import('@playwright/test').BrowserContext|undefined} */
    this.context = context;
    /** @type {import('@playwright/test').Browser|undefined} */
    this.browser = browser;

    // for network capture
    /** @type {any[]} */
    this.capturedResponses = [];
  }

  /**
   * Resolve a locator argument which may be a string selector or a Locator.
   * @private
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {import('@playwright/test').Locator}
   */
  _resolve(locator) {
    return typeof locator === 'string' ? this.page.locator(locator) : locator;
  }

  // ---------------------------
  // Retry helper & diagnostics
  // ---------------------------

  /**
   * Retry wrapper for flaky actions.
   * @param {() => Promise<any>} fn - function that returns a promise
   * @param {number} [retries=3] - number of attempts
   * @param {number} [delayMs=300] - delay between retries in ms
   * @returns {Promise<any>} result of fn
   * @throws last error if all retries fail
   */
  async safeRetry(fn, retries = 3, delayMs = 300) {
    let lastErr;
    for (let i = 0; i < retries; i++) {
      try {
        return await fn();
      } catch (e) {
        lastErr = e;
        if (i < retries - 1) await new Promise(r => setTimeout(r, delayMs));
      }
    }
    throw lastErr;
  }

  /**
   * Attach diagnostics on error: screenshot + tracing stop (if context exists).
   * Safe to call inside catch blocks; it suppresses errors while capturing.
   * @param {string} [name='error'] - prefix name used for files
   */
  async attachOnError(name = 'error') {
    try {
      const ts = Date.now();
      await this.page
        .screenshot({ path: `reports/screenshots/${name}-${ts}.png`, fullPage: true })
        .catch(() => {});
      if (this.context) {
        try {
          await this.context.tracing.stop({ path: `reports/traces/trace-${name}-${ts}.zip` });
        } catch {}
      }
    } catch {}
  }

  // ---------------------------
  // Navigation
  // ---------------------------

  /**
   * Navigate to a URL.
   * @param {string} url - URL to navigate to
   * @param {'load'|'domcontentloaded'|'networkidle'} [waitUntil='domcontentloaded'] - when to consider navigation finished
   * @returns {Promise<void>}
   */
  async navigateTo(url, waitUntil = 'domcontentloaded') {
    await this.page.goto(url, { waitUntil, timeout: this.defaultTimeout });
  }

  /** Reload the current page. */
  async reloadPage() {
    await this.page.reload();
  }

  /** Navigate back in history. */
  async goBack() {
    await this.page.goBack();
  }

  /** Navigate forward in history. */
  async goForward() {
    await this.page.goForward();
  }

  /**
   * Get the page title.
   * @returns {Promise<string>}
   */
  async getTitle() {
    return this.page.title();
  }

  /**
   * Get the current page URL.
   * @returns {Promise<string>}
   */
  async getUrl() {
    return this.page.url();
  }

  // ---------------------------
  // Waits
  // ---------------------------

  /**
   * Wait for an element to become visible.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {number} [timeout=this.defaultTimeout]
   */
  async waitForVisible(locator, timeout = this.defaultTimeout) {
    await this._resolve(locator).waitFor({ state: 'visible', timeout });
  }

  /**
   * Wait for an element to become hidden.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {number} [timeout=this.defaultTimeout]
   */
  async waitForHidden(locator, timeout = this.defaultTimeout) {
    await this._resolve(locator).waitFor({ state: 'hidden', timeout });
  }

  /**
   * Wait for network to be idle (load state).
   * @param {number} [timeout=5000]
   */
  async waitForNetworkIdle(timeout = 5000) {
    await this.page.waitForLoadState('networkidle', { timeout });
  }

  /**
   * Wait for DOM content loaded state.
   * @param {number} [timeout=5000]
   */
  async waitForDomStable(timeout = 5000) {
    await this.page.waitForLoadState('domcontentloaded', { timeout });
  }

  /**
   * Wait for a JS function or expression to return truthy.
   * @param {string|Function} fn - function or string expression to evaluate in page context
   * @param {number} [timeout=5000]
   */
  async waitForJsIdle(fn, timeout = 5000) {
    if (typeof fn === 'string') await this.page.waitForFunction(fn, null, { timeout });
    else await this.page.waitForFunction(fn, null, { timeout });
  }

  // ---------------------------
  // Click / Type
  // ---------------------------

  /**
   * Click an element (with retry wrapper).
   * @param {import('@playwright/test').Locator|string} locator
   */
  async click(locator) {
    await this.safeRetry(() => this._resolve(locator).click({ timeout: this.defaultTimeout }));
  }

  /**
   * Type into an input element. Optionally clears first.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} text
   * @param {boolean} [clear=true]
   */
  async type(locator, text, clear = true) {
    const el = this._resolve(locator);
    if (clear) await el.fill('');
    await el.fill(text, { timeout: this.defaultTimeout });
  }

  /**
   * Get input value for an element.
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {Promise<string>} input value
   */
  async getValue(locator) {
    return this._resolve(locator).inputValue();
  }

  /**
   * Press a key on a locator.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} key
   */
  async pressKey(locator, key) {
    await this._resolve(locator).press(key);
  }

  // ---------------------------
  // Multi-element handling
  // ---------------------------

  /**
   * Click all elements that match a locator.
   * @param {import('@playwright/test').Locator|string} locator
   */
  async clickAll(locator) {
    const els = this._resolve(locator);
    const count = await els.count();
    for (let i = 0; i < count; i++) {
      await els.nth(i).click();
    }
  }

  /**
   * Fill all matching elements with the given text.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} text
   * @param {boolean} [clear=true]
   */
  async typeAll(locator, text, clear = true) {
    const els = this._resolve(locator);
    const count = await els.count();
    for (let i = 0; i < count; i++) {
      if (clear) await els.nth(i).fill('');
      await els.nth(i).fill(text);
    }
  }

  /**
   * Return innerText of all matching elements.
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {Promise<string[]>}
   */
  async getAllTexts(locator) {
    const els = this._resolve(locator);
    const count = await els.count();
    const texts = [];
    for (let i = 0; i < count; i++) {
      texts.push(await els.nth(i).innerText());
    }
    return texts;
  }

  // ---------------------------
  // Forms
  // ---------------------------

  /**
   * Select option by value.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} value
   */
  async selectByValue(locator, value) {
    await this._resolve(locator).selectOption({ value });
  }

  /**
   * Select option by visible text/label.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} text
   */
  async selectByText(locator, text) {
    await this._resolve(locator).selectOption({ label: text });
  }

  /**
   * Select multiple option values.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string[]} values
   */
  async selectMultiple(locator, values) {
    await this._resolve(locator).selectOption(values.map(v => ({ value: v })));
  }

  /** Check a checkbox input */
  async check(locator) {
    await this._resolve(locator).check();
  }

  /** Uncheck a checkbox input */
  async uncheck(locator) {
    await this._resolve(locator).uncheck();
  }

  /**
   * Is checkbox checked?
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {Promise<boolean>}
   */
  async isChecked(locator) {
    return this._resolve(locator).isChecked();
  }

  // ---------------------------
  // Assertions (hard)
  // ---------------------------

  /**
   * Assert exact text on an element.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} expected
   */
  async assertText(locator, expected) {
    await expect(this._resolve(locator)).toHaveText(expected);
  }

  /**
   * Assert element contains text.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} expected
   */
  async assertContainsText(locator, expected) {
    await expect(this._resolve(locator)).toContainText(expected);
  }

  /** Assert element is visible */
  async assertVisible(locator) {
    await expect(this._resolve(locator)).toBeVisible();
  }

  /** Assert element is hidden */
  async assertNotVisible(locator) {
    await expect(this._resolve(locator)).toBeHidden();
  }

  /** Assert element is enabled */
  async assertEnabled(locator) {
    await expect(this._resolve(locator)).toBeEnabled();
  }

  /** Assert element is disabled */
  async assertDisabled(locator) {
    await expect(this._resolve(locator)).toBeDisabled();
  }

  /** Assert current URL contains expected substring (regex) */
  async assertUrlContains(expected) {
    await expect(this.page).toHaveURL(new RegExp(expected));
  }

  /** Assert page title contains expected substring (regex) */
  async assertTitleContains(expected) {
    await expect(this.page).toHaveTitle(new RegExp(expected));
  }

  // ---------------------------
  // Soft assertions (boolean checks)
  // ---------------------------

  /**
   * Returns whether an element is visible without throwing.
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {Promise<boolean>}
   */
  async isVisible(locator) {
    try {
      return await this._resolve(locator).isVisible();
    } catch {
      return false;
    }
  }

  /**
   * Returns whether an element is enabled without throwing.
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {Promise<boolean>}
   */
  async isEnabled(locator) {
    try {
      return await this._resolve(locator).isEnabled();
    } catch {
      return false;
    }
  }

  /**
   * Returns whether an element is hidden without throwing.
   * @param {import('@playwright/test').Locator|string} locator
   * @returns {Promise<boolean>}
   */
  async isHidden(locator) {
    try {
      return await this._resolve(locator).isHidden();
    } catch {
      return false;
    }
  }

  /**
   * Checks whether innerText contains the expected substring.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} expected
   * @returns {Promise<boolean>}
   */
  async hasText(locator, expected) {
    try {
      return (await this._resolve(locator).innerText()).includes(expected);
    } catch {
      return false;
    }
  }

  // ---------------------------
  // Attribute assertions & getters
  // ---------------------------

  /**
   * Get attribute value of an element.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} name
   * @returns {Promise<string|null>}
   */
  async getAttribute(locator, name) {
    return this._resolve(locator).getAttribute(name);
  }

  /**
   * Assert attribute equals expected.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} name
   * @param {string} expected
   */
  async assertAttribute(locator, name, expected) {
    const value = await this.getAttribute(locator, name);
    if (value !== expected) {
      throw new Error(`Expected attribute ${name}="${expected}", got "${value}"`);
    }
  }

  /**
   * Assert attribute contains expected substring.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} name
   * @param {string} expected
   */
  async assertAttributeContains(locator, name, expected) {
    const value = await this.getAttribute(locator, name);
    if (!value || !value.includes(expected)) {
      throw new Error(`Expected attribute ${name} to contain "${expected}", got "${value}"`);
    }
  }

  // ---------------------------
  // DOM Utilities
  // ---------------------------

  /** Drag an element from source selector to target selector */
  async dragAndDrop(source, target) {
    await this.page.dragAndDrop(source, target);
  }

  /**
   * Screenshot a specific element.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string} path - file path to save screenshot
   */
  async screenshotElement(locator, path) {
    await this._resolve(locator).screenshot({ path });
  }

  /**
   * Highlight an element by adding a red border (visual debug).
   * @param {import('@playwright/test').Locator|string} locator
   */
  async highlight(locator) {
    const el = await this._resolve(locator).elementHandle();
    if (el) await this.page.evaluate(e => (e.style.border = '2px solid red'), el);
  }

  /**
   * Drag element by x/y offset from its center.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {number} offsetX
   * @param {number} offsetY
   */
  async dragAndDropByOffset(locator, offsetX, offsetY) {
    const el = await this._resolve(locator).boundingBox();
    if (!el) throw new Error('Element not found for drag operation');
    await this.page.mouse.move(el.x + el.width / 2, el.y + el.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(el.x + el.width / 2 + offsetX, el.y + el.height / 2 + offsetY);
    await this.page.mouse.up();
  }

  /**
   * Drag from one element to another by their center points.
   * @param {import('@playwright/test').Locator|string} source
   * @param {import('@playwright/test').Locator|string} target
   */
  async dragBetweenElements(source, target) {
    const srcBox = await this._resolve(source).boundingBox();
    const tgtBox = await this._resolve(target).boundingBox();
    if (!srcBox || !tgtBox) throw new Error('Source or Target not found for drag');
    await this.page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + srcBox.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(tgtBox.x + tgtBox.width / 2, tgtBox.y + tgtBox.height / 2);
    await this.page.mouse.up();
  }

  // ---------------------------
  // Windows & Frames
  // ---------------------------

  /**
   * Open a new tab via window.open and optionally switch to it.
   * @param {string} url
   * @param {boolean} [switchToNew=true]
   * @returns {Promise<import('@playwright/test').Page>}
   */
  async openNewTab(url, switchToNew = true) {
    const [newPage] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.page.evaluate(u => window.open(u), url)
    ]);
    if (switchToNew) this.page = newPage;
    return newPage;
  }

  /** Switch to the latest opened tab/page */
  async switchToLatestTab() {
    const pages = this.page.context().pages();
    this.page = pages[pages.length - 1];
    return this.page;
  }

  /**
   * Get a frame whose URL matches a part.
   * @param {string} urlPart
   * @returns {Promise<import('@playwright/test').Frame|null>}
   */
  async getFrameByUrlPart(urlPart) {
    return this.page.frame({ url: new RegExp(urlPart) });
  }

  // ---------------------------
  // Shadow DOM & Alerts
  // ---------------------------

  /**
   * Query an element inside a shadow root using Playwright's >>> selector.
   * @param {string} host - shadow host selector
   * @param {string} inner - inner selector inside shadow root
   * @returns {import('@playwright/test').Locator}
   */
  async getShadowElement(host, inner) {
    return this.page.locator(`${host} >>> ${inner}`);
  }

  /**
   * Handle next native dialog by accepting or dismissing.
   * @param {'accept'|'dismiss'} action
   * @param {string} [promptText]
   */
  async handleAlert(action, promptText) {
    this.page.once('dialog', async dialog => {
      if (action === 'accept') await dialog.accept(promptText);
      else await dialog.dismiss();
    });
  }

  // ---------------------------
  // Files
  // ---------------------------

  /**
   * Upload file(s) to an <input type="file">.
   * @param {import('@playwright/test').Locator|string} locator
   * @param {string|string[]} filePath
   */
  async uploadFile(locator, filePath) {
    if (typeof locator === 'string') await this.page.setInputFiles(locator, filePath);
    else await locator.setInputFiles(filePath);
  }

  /**
   * Download a file triggered by an action and save it to disk.
   * @param {() => Promise<void>} trigger - function that triggers the download
   * @param {string} savePath - destination path on disk
   */
  async downloadFile(trigger, savePath) {
    const [download] = await Promise.all([this.page.waitForEvent('download'), trigger()]);
    await download.saveAs(savePath);
  }

  // ---------------------------
  // Mouse & Keyboard
  // ---------------------------

  /** Move mouse to x,y coordinates */
  async mouseMove(x, y) {
    await this.page.mouse.move(x, y);
  }

  /** Click at x,y coordinates */
  async mouseClick(x, y) {
    await this.page.mouse.click(x, y);
  }

  /**
   * Press a keyboard key with modifier combination.
   * @param {string[]} modifiers - e.g. ['Control','Shift']
   * @param {string} key
   */
  async pressWithModifiers(modifiers, key) {
    await this.page.keyboard.press(`${modifiers.join('+')}+${key}`);
  }

  // ---------------------------
  // Sliders / Canvas
  // ---------------------------

  /**
   * Set slider to a percentage value by clicking calculated coordinate.
   * @param {string} locator
   * @param {number} valuePercent - 0..100 percent
   */
  async dragSlider(locator, valuePercent) {
    const slider = this.page.locator(locator);
    const box = await slider.boundingBox();
    if (!box) throw new Error('Slider not visible');
    const x = box.x + (box.width * valuePercent) / 100;
    const y = box.y + box.height / 2;
    await this.page.mouse.click(x, y);
  }

  // ---------------------------
  // ContentEditable & Clipboard
  // ---------------------------

  /**
   * Type text into a contenteditable element; falls back to page keyboard if needed.
   * @param {string} locator
   * @param {string} text
   */
  async typeInContentEditable(locator, text) {
    const el = this.page.locator(locator);
    await el.click();
    try {
      await el.fill('');
      await el.type(text);
    } catch {
      await this.page.keyboard.type(text);
    }
  }

  /**
   * Copy text to clipboard (requests permission on context if available).
   * @param {string} text
   */
  async copyToClipboard(text) {
    if (this.context) await this.context.grantPermissions(['clipboard-write']);
    await this.page.evaluate(t => navigator.clipboard.writeText(t), text);
  }

  /**
   * Read text from clipboard (requests permission if available).
   * @returns {Promise<string>} clipboard contents
   */
  async readFromClipboard() {
    if (this.context) await this.context.grantPermissions(['clipboard-read']);
    return this.page.evaluate(() => navigator.clipboard.readText());
  }

  // ---------------------------
  // Network
  // ---------------------------

  /**
   * Wait for a network response whose URL includes urlPart.
   * @param {string} urlPart
   * @param {number} [timeout=this.defaultTimeout]
   * @returns {Promise<import('@playwright/test').APIResponse>}
   */
  async waitForResponse(urlPart, timeout = this.defaultTimeout) {
    return this.page.waitForResponse(res => res.url().includes(urlPart), { timeout });
  }

  /**
   * Wait for a network request whose URL includes urlPart.
   * @param {string} urlPart
   * @param {number} [timeout=this.defaultTimeout]
   * @returns {Promise<import('@playwright/test').Request>}
   */
  async waitForRequest(urlPart, timeout = this.defaultTimeout) {
    return this.page.waitForRequest(req => req.url().includes(urlPart), { timeout });
  }

  /**
   * Mock API responses by routing matching URLs to a fixed response.
   * @param {string} urlPart - substring or regex string used to match routes
   * @param {number} status - HTTP status code
   * @param {object} body - JSON-able body to return
   */
  async mockApi(urlPart, status, body) {
    await this.page.route(new RegExp(urlPart), route =>
      route.fulfill({ status, body: JSON.stringify(body) })
    );
  }

  /**
   * Block network resources of the given resource type (e.g. 'image').
   * @param {string} resourceType
   */
  async blockResource(resourceType) {
    await this.page.route('**/*', route => {
      if (route.request().resourceType() === resourceType) route.abort();
      else route.continue();
    });
  }

  /**
   * Register a callback to be invoked for failed HTTP responses (>=400).
   * @param {(url:string,status:number,method:string)=>void} cb
   */
  captureFailedRequests(cb) {
    this.page.on('response', res => {
      if (res.status() >= 400) cb(res.url(), res.status(), res.request().method());
    });
  }

  /**
   * Register a callback to capture browser console logs.
   * @param {(type:string,text:string)=>void} cb
   */
  captureConsoleLogs(cb) {
    this.page.on('console', msg => cb(msg.type(), msg.text()));
  }

  // ---------------------------
  // Tracing & Screenshots
  // ---------------------------

  /** Start tracing (screenshots + snapshots) on context if available */
  async startTracing() {
    if (this.context) await this.context.tracing.start({ screenshots: true, snapshots: true });
  }

  /**
   * Stop tracing and save to given path.
   * @param {string} path
   */
  async stopTracingAndSave(path) {
    if (this.context) {
      try {
        await this.context.tracing.stop({ path });
      } catch {
        console.warn('Tracing was not started');
      }
    }
  }

  /**
   * Take a full-page screenshot and save under reports/screenshots.
   * @param {string} name
   */
  async takeScreenshot(name) {
    await this.page.screenshot({ path: `reports/screenshots/${name}.png`, fullPage: true });
  }

  // ---------------------------
  // Auth & Storage
  // ---------------------------

  /**
   * Set HTTP basic auth credentials on the context.
   * @param {string} username
   * @param {string} password
   */
  async httpAuth(username, password) {
    if (!this.context) throw new Error('No BrowserContext');
    await this.context.setHTTPCredentials({ username, password });
  }

  /**
   * Save the browser context storage state to a file.
   * @param {string} path
   */
  async saveStorageState(path) {
    if (!this.context) throw new Error('No BrowserContext');
    await this.context.storageState({ path });
  }

  /**
   * Load storage state by creating a new context from a storageState file and new page.
   * @param {string} path
   */
  async loadStorageState(path) {
    if (!this.browser) throw new Error('No Browser instance');
    this.context = await this.browser.newContext({ storageState: path });
    this.page = await this.context.newPage();
  }

  /** Clear cookies from the context */
  async clearCookies() {
    if (!this.context) throw new Error('No BrowserContext');
    await this.context.clearCookies();
  }

  // ---------------------------
  // Context-level helpers
  // ---------------------------

  /**
   * Grant permissions at the context level.
   * @param {string[]} perms
   * @param {string} [origin]
   */
  async grantPermissions(perms, origin) {
    if (!this.context) throw new Error('No BrowserContext');
    await this.context.grantPermissions(perms, origin ? { origin } : undefined);
  }

  /**
   * Set geolocation on the context.
   * @param {number} lat
   * @param {number} long
   */
  async setGeolocation(lat, long) {
    if (!this.context) throw new Error('No BrowserContext');
    await this.context.setGeolocation({ latitude: lat, longitude: long });
  }

  /** Go offline for the current context/page */
  async goOffline() {
    await this.page.context().setOffline(true);
  }

  /** Go online for the current context/page */
  async goOnline() {
    await this.page.context().setOffline(false);
  }

  /**
   * Set viewport size on the current page.
   * @param {number} width
   * @param {number} height
   */
  async setViewport(width, height) {
    await this.page.setViewportSize({ width, height });
  }

  /**
   * Create a new context with a custom user agent and open a new page on it.
   * @param {string} userAgent
   */
  async setUserAgent(userAgent) {
    if (!this.browser) throw new Error('Browser instance required');
    this.context = await this.browser.newContext({ userAgent });
    this.page = await this.context.newPage();
  }

  // ---------------------------
  // Advanced TestOps
  // ---------------------------

  /** Get accessibility snapshot for the page */
  async getAccessibilitySnapshot() {
    return this.page.accessibility.snapshot();
  }

  /** Get window.performance metrics as a plain object */
  async getPerfMetrics() {
    return this.page.evaluate(() => JSON.parse(JSON.stringify(window.performance)));
  }

  // ---------------------------
  // Misc
  // ---------------------------

  /**
   * Scroll an element into view.
   * @param {import('@playwright/test').Locator|string} locator
   */
  async scrollToElement(locator) {
    await this._resolve(locator).scrollIntoViewIfNeeded();
  }

  /** Scroll to top of page */
  async scrollToTop() {
    await this.page.evaluate(() => window.scrollTo(0, 0));
  }

  /** Scroll to bottom of page */
  async scrollToBottom() {
    await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  }

  /** Wait for ms milliseconds */
  async wait(ms) {
    await this.page.waitForTimeout(ms);
  }

  /**
   * Execute a function in the page context.
   * @param {Function} fn
   * @param  {...any} args
   * @returns {Promise<any>}
   */
  async executeScript(fn, ...args) {
    return this.page.evaluate(fn, ...args);
  }

  // ---------------------------
  // Network Response Reader
  // ---------------------------

  /**
   * Start capturing network responses (stores them in memory).
   */
  async startNetworkCapture() {
    this.capturedResponses = [];
    this.page.on('response', async res => {
      try {
        const body = await res.text();
        this.capturedResponses.push({ url: res.url(), status: res.status(), headers: res.headers(), body });
      } catch {
        this.capturedResponses.push({ url: res.url(), status: res.status(), headers: res.headers(), body: '<non-textual body>' });
      }
    });
  }

  /**
   * Get captured responses array.
   * @returns {Promise<any[]>}
   */
  async getCapturedResponses() {
    return this.capturedResponses;
  }

  /**
   * Find a captured response by URL substring.
   * @param {string} urlPart
   * @returns {Promise<any|undefined>}
   */
  async findResponseByUrlPart(urlPart) {
    return this.capturedResponses.find(r => r.url.includes(urlPart));
  }

  /**
   * Assert that a captured response contains an expected string in its body.
   * @param {string} urlPart
   * @param {string} expected
   */
  async assertResponseContains(urlPart, expected) {
    const resp = await this.findResponseByUrlPart(urlPart);
    if (!resp) throw new Error(`No response found for ${urlPart}`);
    if (!resp.body.includes(expected)) {
      throw new Error(`Expected response body to contain "${expected}", got: ${resp.body}`);
    }
  }

  // ---------------------------
  // Browser Storage Reader
  // ---------------------------

  /**
   * Get cookies from the browser context.
   * @returns {Promise<import('@playwright/test').BrowserContextCookies[]>}
   */
  async getCookies() {
    if (!this.context) throw new Error('BrowserContext required');
    return this.context.cookies();
  }

  /**
   * Get a cookie by name.
   * @param {string} name
   * @returns {Promise<any|undefined>}
   */
  async getCookie(name) {
    const cookies = await this.getCookies();
    return cookies.find(c => c.name === name);
  }

  /**
   * Get a localStorage item by key.
   * @param {string} key
   * @returns {Promise<string|null>}
   */
  async getLocalStorageItem(key) {
    return this.page.evaluate(k => localStorage.getItem(k), key);
  }

  /**
   * Get all localStorage entries as an object.
   * @returns {Promise<Record<string,string>>}
   */
  async getAllLocalStorage() {
    return this.page.evaluate(() => {
      const entries = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        entries[k] = localStorage.getItem(k);
      }
      return entries;
    });
  }

  /**
   * Get a sessionStorage item by key.
   * @param {string} key
   * @returns {Promise<string|null>}
   */
  async getSessionStorageItem(key) {
    return this.page.evaluate(k => sessionStorage.getItem(k), key);
  }

  /**
   * Get all sessionStorage entries as an object.
   * @returns {Promise<Record<string,string>>}
   */
  async getAllSessionStorage() {
    return this.page.evaluate(() => {
      const entries = {};
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        entries[k] = sessionStorage.getItem(k);
      }
      return entries;
    });
  }

  /**
   * List IndexedDB databases (if browser supports indexedDB.databases()).
   * @returns {Promise<any[]>}
   */
  async getIndexedDBDatabases() {
    return this.page.evaluate(async () => {
      if (!indexedDB.databases) return [];
      return await indexedDB.databases();
    });
  }
}

module.exports = { BasePage };
