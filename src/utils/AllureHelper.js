const fs = require('fs');
const path = require('path');
const { AllureRuntime, InMemoryAllureWriter } = require('allure-js-commons');
const Logger = require('./Logger');

const RESULTS_DIR = process.env.ALLURE_RESULTS_DIR || 'allure-results';

class AllureHelper {
  constructor() {
    try {
      if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
      this.runtime = new AllureRuntime({ resultsDir: RESULTS_DIR, writer: new InMemoryAllureWriter() });
    } catch (err) {
      Logger.error('AllureHelper init error:', err.message || err);
      this.runtime = null;
    }
  }

  addAttachment(content, name = 'attachment', type = 'text/plain') {
    try {
      const ext = (type === 'image/png') ? '.png' : '.txt';
      const filename = `${Date.now()}-${name.replace(/\s+/g, '_')}${ext}`;
      const full = path.join(RESULTS_DIR, filename);
      if (Buffer.isBuffer(content)) fs.writeFileSync(full, content); else fs.writeFileSync(full, String(content));
      Logger.info(`[AllureHelper] attachment saved: ${full}`);
      return full;
    } catch (err) {
      Logger.error('AllureHelper.addAttachment failed', err.message || err);
      return null;
    }
  }

  startStep(name) { Logger.debug('[AllureHelper] startStep:', name); }
  endStep(status = 'passed') { Logger.debug('[AllureHelper] endStep:', status); }
}

module.exports = new AllureHelper();
