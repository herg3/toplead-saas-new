/**
 * 文件路径: src/modules/theme/theme.module.ts
 * 功能: 主题配置模块
 */

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThemeController } from './theme.controller';
import { ThemeService } from './theme.service';
import { WechatSecurityService } from '../../common/services/wechat-security.service';

@Module({
  imports: [ConfigModule],
  controllers: [ThemeController],
  providers: [ThemeService, WechatSecurityService],
  exports: [ThemeService],
})
export class ThemeModule {}


