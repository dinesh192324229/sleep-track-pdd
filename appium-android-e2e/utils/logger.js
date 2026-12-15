const fs = require('node:fs');
const path = require('node:path');

class AndroidLogger {
  constructor(logDir) {
    this.logDir = logDir;
    fs.mkdirSync(logDir, { recursive: true });
    this.lines = [];
    this.logFile = path.join(logDir, `appium-run-${Date.now()}.log`);
  }

  info(msg) {
    const line = `[${new Date().toISOString()}] [INFO] ${msg}`;
    this.lines.push(line);
    console.log(line);
  }

  error(msg) {
    const line = `[${new Date().toISOString()}] [ERROR] ${msg}`;
    this.lines.push(line);
    console.error(line);
  }

  flush() {
    fs.writeFileSync(this.logFile, this.lines.join('\n') + '\n', 'utf8');
    return this.logFile;
  }
}

module.exports = AndroidLogger;
