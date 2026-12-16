const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const distRoot = path.resolve(projectRoot, 'dist');
const mode = process.argv[2] || 'build';
const outputDir = path.resolve(projectRoot, `dist/${mode}/mp-weixin`);

if (!outputDir.startsWith(distRoot + path.sep)) {
  throw new Error(`Refuse to clean outside dist: ${outputDir}`);
}

if (fs.existsSync(outputDir)) {
  fs.rmSync(outputDir, { recursive: true, force: true });
}
