/**
 * 文件路径: src/modules/upload/upload.module.ts
 * 功能: 文件上传模块
 */

import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { diskStorage } from 'multer';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { ALLOWED_IMAGE_MIME_TYPES, resolveUploadType } from './upload.constants';
import { ensureUploadRootDir, resolveUploadRootDir } from './upload-path.util';

@Module({
  imports: [
    MulterModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uploadDir = resolveUploadRootDir(configService.get('UPLOAD_DIR'));
        ensureUploadRootDir(uploadDir);

        return {
          storage: diskStorage({
            destination: (req, file, cb) => {
              // req.query 在 multer 回调中可用，优先从 query 参数读取 type
              // （req.body 在 multipart 处理时尚未解析，不可靠）
              const type = resolveUploadType(req.query?.type || req.body?.type);
              const dir = join(uploadDir, type);
              if (!existsSync(dir)) {
                mkdirSync(dir, { recursive: true });
              }
              cb(null, dir);
            },
            filename: (req, file, cb) => {
              const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
              const ext = ALLOWED_IMAGE_MIME_TYPES[file.mimetype] || '.jpg';
              cb(null, `${uniqueSuffix}${ext}`);
            },
          }),
          fileFilter: (req, file, cb) => {
            if (ALLOWED_IMAGE_MIME_TYPES[file.mimetype]) {
              cb(null, true);
            } else {
              cb(new Error('只支持图片格式: jpg, jpeg, png, gif, webp'), false);
            }
          },
          limits: {
            fileSize: 5 * 1024 * 1024,
          },
        };
      },
    }),
  ],
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
