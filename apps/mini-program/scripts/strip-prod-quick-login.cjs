const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const loginWxmlPath = path.resolve(projectRoot, 'dist/build/mp-weixin/pages/common/login/login.wxml');

if (!fs.existsSync(loginWxmlPath)) {
  throw new Error(`Missing login WXML output: ${path.relative(projectRoot, loginWxmlPath)}`);
}

const original = fs.readFileSync(loginWxmlPath, 'utf8');
const stripped = original.replace(
  /<view[^>]*class="quick-login[^"]*"[\s\S]*?(?=<view[^>]*class="agreement[^"]*")/,
  '',
);

if (stripped === original && original.includes('quick-login')) {
  throw new Error('Failed to strip production quick-login block from login.wxml.');
}

fs.writeFileSync(loginWxmlPath, stripped);
console.log('Stripped production quick-login block from login.wxml.');
