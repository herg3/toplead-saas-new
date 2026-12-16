/**
 * 生成 tabbar 占位图标
 * 运行: node generate-icons.js
 */

const fs = require('fs');
const path = require('path');

// 简单的 1x1 透明 PNG（base64）
const transparentPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// 简单的灰色 1x1 PNG（用于未选中状态）
const grayPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

// 简单的蓝色 1x1 PNG（用于选中状态）
const bluePng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChAGA2ep6rwAAAABJRU5ErkJggg==',
  'base64'
);

const tabbarDir = path.join(__dirname, 'tabbar');
const imagesDir = path.join(__dirname, 'images');

// 确保目录存在
if (!fs.existsSync(tabbarDir)) {
  fs.mkdirSync(tabbarDir, { recursive: true });
}
if (!fs.existsSync(imagesDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
}

// tabbar 图标
const tabbarIcons = [
  'home.png',
  'home-active.png',
  'course.png',
  'course-active.png',
  'booking.png',
  'booking-active.png',
  'profile.png',
  'profile-active.png'
];

// 生成 tabbar 图标
tabbarIcons.forEach(icon => {
  const filePath = path.join(tabbarDir, icon);
  const isActive = icon.includes('-active');
  fs.writeFileSync(filePath, isActive ? bluePng : grayPng);
  console.log(`Created: ${filePath}`);
});

// 其他图片
const otherImages = [
  'logo.png',
  'avatar-default.png',
  'empty.png'
];

otherImages.forEach(img => {
  const filePath = path.join(imagesDir, img);
  fs.writeFileSync(filePath, transparentPng);
  console.log(`Created: ${filePath}`);
});

console.log('\n✅ 占位图标已生成！');
console.log('请替换为实际的图标文件。');
