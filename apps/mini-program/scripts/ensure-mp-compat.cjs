const fs = require('fs');
const path = require('path');

const utilsDir = path.resolve(__dirname, '../dist/build/mp-weixin/utils');
const configDir = path.resolve(__dirname, '../dist/build/mp-weixin/config');
const servicesDir = path.resolve(__dirname, '../dist/build/mp-weixin/services');
const componentsDir = path.resolve(__dirname, '../dist/build/mp-weixin/components');
const modernFile = path.join(utilsDir, 'bookingRules.js');
const legacyFile = path.join(utilsDir, 'booking-rules.js');
const legacyApiFile = path.join(configDir, 'api.js');

function writeAlias(targetPath, content) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, content, 'utf8');
}

if (fs.existsSync(utilsDir) && fs.existsSync(modernFile)) {
  const content = "'use strict';module.exports=require('./bookingRules.js');\n";
  writeAlias(legacyFile, content);
}

writeAlias(
  legacyApiFile,
  "'use strict';module.exports=require('../services/api.js');\n",
);

const serviceAliases = [
  ['auth.service.js', './auth-service.js'],
  ['theme.service.js', './theme-service.js'],
  ['coach.service.js', './coach-service.js'],
  ['course.service.js', './course-service.js'],
  ['coupon.service.js', './coupon-service.js'],
  ['mall.service.js', './mall-service.js'],
  ['upload.service.js', './upload-service.js'],
  ['verification.service.js', './verification-service.js'],
];

serviceAliases.forEach(([aliasName, target]) => {
  writeAlias(
    path.join(servicesDir, aliasName),
    `'use strict';module.exports=require('${target}');\n`,
  );
});

const componentAliases = [
  ['LoadingSpinner', 'loading-spinner'],
  ['EmptyState', 'empty-state'],
  ['RemoteImage', 'remote-image'],
  ['PageTopBar', 'page-top-bar'],
  ['ThemeButton', 'theme-button'],
  ['BrandHeader', 'brand-header'],
  ['CourseCard', 'course-card'],
];

componentAliases.forEach(([aliasName, targetName]) => {
  ['js', 'json', 'wxml', 'wxss'].forEach((ext) => {
    const targetFile = path.join(componentsDir, `${targetName}.${ext}`);
    if (!fs.existsSync(targetFile)) return;

    const aliasFile = path.join(componentsDir, `${aliasName}.${ext}`);
    if (ext === 'json') {
      const raw = fs.readFileSync(targetFile, 'utf8');
      writeAlias(aliasFile, raw);
      return;
    }

    writeAlias(
      aliasFile,
      fs.readFileSync(targetFile, 'utf8'),
    );
  });
});
