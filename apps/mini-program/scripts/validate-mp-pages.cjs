const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const mode = args.find((arg) => !arg.startsWith('--')) || 'build';
const requireDevQuickLogin = args.includes('--require-dev-quick-login');
const forbidDevQuickLogin = args.includes('--forbid-dev-quick-login');
const outputRoot = path.resolve(projectRoot, `dist/${mode}/mp-weixin`);
const sourcePagesFile = path.resolve(projectRoot, 'src/pages.json');
const outputAppFile = path.resolve(outputRoot, 'app.json');
const removedPages = ['pages/user/customer-profile/index'];

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required file: ${path.relative(projectRoot, filePath)}`);
  }

  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function collectSourcePages(config) {
  const pages = (config.pages || []).map((item) => item.path);

  for (const subPackage of config.subPackages || config.subpackages || []) {
    const root = subPackage.root || '';
    for (const item of subPackage.pages || []) {
      pages.push(path.posix.join(root, item.path));
    }
  }

  return pages;
}

function collectOutputPages(config) {
  const pages = [...(config.pages || [])];

  for (const subPackage of config.subPackages || config.subpackages || []) {
    const root = subPackage.root || '';
    for (const item of subPackage.pages || []) {
      pages.push(path.posix.join(root, item));
    }
  }

  return pages;
}

function assertSamePages(sourcePages, outputPages) {
  const sourceSet = new Set(sourcePages);
  const outputSet = new Set(outputPages);
  const missing = sourcePages.filter((page) => !outputSet.has(page));
  const extra = outputPages.filter((page) => !sourceSet.has(page));

  if (missing.length || extra.length) {
    const details = [
      missing.length ? `Missing from app.json: ${missing.join(', ')}` : '',
      extra.length ? `Extra in app.json: ${extra.join(', ')}` : '',
    ].filter(Boolean);
    throw new Error(details.join('\n'));
  }
}

function assertPageFiles(outputPages) {
  const missingFiles = [];

  for (const page of outputPages) {
    for (const ext of ['wxml', 'js', 'json']) {
      const filePath = path.resolve(outputRoot, `${page}.${ext}`);
      if (!fs.existsSync(filePath)) {
        missingFiles.push(path.relative(outputRoot, filePath));
      }
    }
  }

  if (missingFiles.length) {
    throw new Error(`Missing generated page files:\n${missingFiles.join('\n')}`);
  }
}

function assertRemovedPagesAbsent(outputPages) {
  const stalePages = removedPages.filter((page) => outputPages.includes(page));
  const staleFiles = [];

  for (const page of removedPages) {
    const pageDir = path.resolve(outputRoot, page);
    if (fs.existsSync(pageDir)) {
      staleFiles.push(path.relative(outputRoot, pageDir));
    }
  }

  if (stalePages.length || staleFiles.length) {
    throw new Error(
      [
        stalePages.length ? `Removed pages still in app.json: ${stalePages.join(', ')}` : '',
        staleFiles.length ? `Removed page output still exists: ${staleFiles.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }
}

function assertDevQuickLoginPresent() {
  const loginJsPath = path.resolve(outputRoot, 'pages/common/login/login.js');
  const loginWxmlPath = path.resolve(outputRoot, 'pages/common/login/login.wxml');

  for (const filePath of [loginJsPath, loginWxmlPath]) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing login output for dev quick login check: ${path.relative(outputRoot, filePath)}`);
    }
  }

  const loginJs = fs.readFileSync(loginJsPath, 'utf8');
  const loginWxml = fs.readFileSync(loginWxmlPath, 'utf8');
  const missingMarkers = [];

  for (const marker of ['13900000001', '13800000011']) {
    if (!loginJs.includes(marker)) {
      missingMarkers.push(`login.js missing ${marker}`);
    }
  }

  if (!loginWxml.includes('quick-login')) {
    missingMarkers.push('login.wxml missing quick-login block');
  }

  if (missingMarkers.length) {
    throw new Error(`Dev quick login output check failed:\n${missingMarkers.join('\n')}`);
  }
}

function assertDevQuickLoginAbsent() {
  const loginWxmlPath = path.resolve(outputRoot, 'pages/common/login/login.wxml');

  if (!fs.existsSync(loginWxmlPath)) {
    throw new Error(`Missing login output for production quick login check: ${path.relative(outputRoot, loginWxmlPath)}`);
  }

  const loginWxml = fs.readFileSync(loginWxmlPath, 'utf8');
  if (loginWxml.includes('quick-login')) {
    throw new Error('Production login.wxml still contains the dev quick-login block.');
  }
}

const sourcePages = collectSourcePages(readJson(sourcePagesFile));
const outputPages = collectOutputPages(readJson(outputAppFile));

assertSamePages(sourcePages, outputPages);
assertPageFiles(outputPages);
assertRemovedPagesAbsent(outputPages);
if (requireDevQuickLogin) {
  assertDevQuickLoginPresent();
}
if (forbidDevQuickLogin) {
  assertDevQuickLoginAbsent();
}

console.log(`Validated ${outputPages.length} mp-weixin pages in dist/${mode}/mp-weixin.`);
