const fs = require('node:fs');
const path = require('node:path');

async function captureMobileScreenshot(driver, dir, name) {
  fs.mkdirSync(dir, { recursive: true });
  const safe = name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(dir, `${safe}.png`);
  const base64 = await driver.takeScreenshot();
  fs.writeFileSync(filePath, base64, 'base64');
  return filePath;
}

module.exports = { captureMobileScreenshot };
