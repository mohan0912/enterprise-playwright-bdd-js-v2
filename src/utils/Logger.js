const util = require('util');

class Logger {
  static info(...args) { console.log('[INFO]', ...args.map(a => (typeof a === 'string' ? a : util.inspect(a, { depth: 3 })))); }
  static error(...args) { console.error('[ERROR]', ...args.map(a => (typeof a === 'string' ? a : util.inspect(a, { depth: 3 })))); }
  static debug(...args) { if (process.env.DEBUG === 'true') { console.debug('[DEBUG]', ...args.map(a => (typeof a === 'string' ? a : util.inspect(a, { depth: 3 })))); } }
}

module.exports = Logger;
