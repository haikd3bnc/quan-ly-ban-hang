const fs = require('fs');
const path = require('path');

const srcFile = path.join(__dirname, '..', 'node_modules', 'jsbarcode', 'dist', 'JsBarcode.all.min.js');
const destDir = path.join(__dirname, '..', 'src', 'vendor');
const destFile = path.join(destDir, 'JsBarcode.all.min.js');

if (!fs.existsSync(srcFile)) {
  console.error('❌ Không tìm thấy JsBarcode. Chạy: npm install');
  process.exit(1);
}
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(srcFile, destFile);
console.log('✅ Đã copy JsBarcode ->', destFile);
