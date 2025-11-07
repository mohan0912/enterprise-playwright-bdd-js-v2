const fs = require('fs');
const path = require('path');

class FileHelper {
  static ensureDir(dir) {
    const full = path.resolve(process.cwd(), dir);
    if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
    return full;
  }

  static writeFile(relativePath, content) {
    const full = path.resolve(process.cwd(), relativePath);
    this.ensureDir(path.dirname(full));
    fs.writeFileSync(full, content);
    return full;
  }

  static readFile(relativePath) {
    const full = path.resolve(process.cwd(), relativePath);
    if (!fs.existsSync(full)) throw new Error(`File not found: ${full}`);
    return fs.readFileSync(full, 'utf-8');
  }
}

module.exports = FileHelper;
