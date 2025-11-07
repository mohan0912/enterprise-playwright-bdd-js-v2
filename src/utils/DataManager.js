const fs = require('fs');
const path = require('path');

class DataManager {
  static readJson(filename) {
    const full = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(full)) throw new Error(`Data file not found: ${full}`);
    return JSON.parse(fs.readFileSync(full, 'utf-8'));
  }

  static writeJson(filename, data) {
    const full = path.resolve(process.cwd(), filename);
    fs.writeFileSync(full, JSON.stringify(data, null, 2));
  }
}

module.exports = DataManager;
