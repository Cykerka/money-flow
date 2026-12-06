const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'packages', 'engine');
const target = path.join(root, 'apps', 'mobile', 'vendor', 'moneyflow-engine');

if (!fs.existsSync(source)) {
  console.log('Shared engine is already included in the EAS upload archive.');
  process.exit(0);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(path.join(target, 'src'), { recursive: true });
fs.cpSync(path.join(source, 'src'), path.join(target, 'src'), { recursive: true });
fs.copyFileSync(path.join(source, 'package.json'), path.join(target, 'package.json'));
console.log('Synced shared calculation engine into the mobile app.');
