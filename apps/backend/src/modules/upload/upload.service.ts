/**
 * 文件路径: src/modules/upload/upload.service.ts
 * 功能: 文件上传服务
 */

import { createHmac, timingSafeEqual } from 'crypto';
import { existsSync } from 'fs';
import { join, normalize, relative } from 'path';
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ALLOWED_UPLOAD_TYPES } from './upload.constants';
import { resolveUploadRootDir } from './upload-path.util';

const DEFAULT_SIGNED_URL_TTL_SECONDS = 300;
const MAX_SIGNED_URL_TTL_SECONDS = 3600;
const PUBLIC_UPLOAD_TYPES = ['logo', 'banner', 'images'] as const;
const UPLOAD_PATH_PATTERN = new RegExp(
  `^/?uploads/(${ALLOWED_UPLOAD_TYPES.join('|')})/([^/\\\\]+)$`,
  'i',
);
const PUBLIC_UPLOAD_PATH_PATTERN = new RegExp(
  `^uploads/(${PUBLIC_UPLOAD_TYPES.join('|')})/([^/\\\\]+)$`,
  'i',
);

export interface SignedUploadUrl {
  url: string;
  expiresAt: number;
}

@Injectable()
export class UploadService {
  private readonly uploadRootDir: string;

  constructor(private readonly configService: ConfigService) {
    this.uploadRootDir = resolveUploadRootDir(this.configService.get('UPLOAD_DIR'));
  }

  /**
   * 获取文件访闪URL
   * 使用 file.path 确保 URL 与磁盘实际路径一致
   * （注意：multer destination 运行时 req.body 尚未解析，会导致 type 为 undefined）
   */
  getFileUrl(file: Express.Multer.File, type: string = 'images'): string {
    // 优先从 file.path 提取实际存储路径
    if (file.path) {
      const normalizedPath = file.path.replace(/\\/g, '/')
      const uploadsIdx = normalizedPath.lastIndexOf('/uploads/')
      if (uploadsIdx >= 0) {
        return normalizedPath.substring(uploadsIdx)
      }
      // 兼容开头为 uploads/ 的情况
      const uploadsStart = normalizedPath.indexOf('uploads/')
      if (uploadsStart >= 0) {
        return '/' + normalizedPath.substring(uploadsStart)
      }
    }
    // fallback
    return `/uploads/${type || 'images'}/${file.filename}`
  }

  createSignedUrl(uploadPath: string, expiresInSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS): SignedUploadUrl {
    const normalizedPath = this.normalizeUploadPath(uploadPath);
    return this.createSignedUrlFromNormalizedPath(normalizedPath, expiresInSeconds);
  }

  createPublicSignedUrl(uploadPath: string, expiresInSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS): SignedUploadUrl {
    const normalizedPath = this.normalizeUploadPath(uploadPath);
    if (!PUBLIC_UPLOAD_PATH_PATTERN.test(normalizedPath)) {
      throw new UnauthorizedException('上传文件路径不允许公开签名');
    }

    return this.createSignedUrlFromNormalizedPath(normalizedPath, expiresInSeconds);
  }

  createResponseSignedUrl(uploadPath?: string | null): string {
    if (!uploadPath) return '';

    try {
      return this.createSignedUrl(uploadPath).url;
    } catch {
      return uploadPath;
    }
  }

  private createSignedUrlFromNormalizedPath(
    normalizedPath: string,
    expiresInSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS,
  ): SignedUploadUrl {
    const ttl = Math.min(Math.max(expiresInSeconds, 60), MAX_SIGNED_URL_TTL_SECONDS);
    const expiresAt = Math.floor(Date.now() / 1000) + ttl;
    const signature = this.sign(normalizedPath, expiresAt);

    return {
      url: `/api/upload/private/${encodeURIComponent(normalizedPath)}?expires=${expiresAt}&signature=${signature}`,
      expiresAt,
    };
  }

  resolveSignedFile(uploadPath: string, expiresAt: number, signature: string): string {
    const normalizedPath = this.normalizeUploadPath(uploadPath);
    if (!Number.isInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('上传文件签名已过期');
    }

    const expectedSignature = this.sign(normalizedPath, expiresAt);
    if (!this.isSameSignature(signature, expectedSignature)) {
      throw new UnauthorizedException('上传文件签名无效');
    }

    const absolutePath = this.toAbsoluteUploadPath(normalizedPath);
    if (!existsSync(absolutePath)) {
      throw new NotFoundException('上传文件不存在');
    }

    return absolutePath;
  }

  private normalizeUploadPath(uploadPath: string): string {
    const normalizedPath = uploadPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const match = normalizedPath.match(UPLOAD_PATH_PATTERN);
    if (!match) {
      throw new UnauthorizedException('上传文件路径无效');
    }

    if (match[2] === '.' || match[2] === '..') {
      throw new UnauthorizedException('上传文件路径无效');
    }

    return `uploads/${match[1]}/${match[2]}`;
  }

  private toAbsoluteUploadPath(normalizedUploadPath: string): string {
    const relativePath = normalizedUploadPath.replace(/^uploads\//i, '');
    const absolutePath = normalize(join(this.uploadRootDir, relativePath));
    const relativeFromRoot = relative(this.uploadRootDir, absolutePath);

    if (relativeFromRoot.startsWith('..') || relativeFromRoot === '' || relativeFromRoot.includes('..')) {
      throw new UnauthorizedException('上传文件路径无效');
    }

    return absolutePath;
  }

  private sign(normalizedPath: string, expiresAt: number): string {
    return createHmac('sha256', this.configService.getOrThrow<string>('JWT_SECRET'))
      .update(`${normalizedPath}:${expiresAt}`)
      .digest('hex');
  }

  private isSameSignature(actual: string, expected: string): boolean {
    const actualBuffer = Buffer.from(actual || '', 'hex');
    const expectedBuffer = Buffer.from(expected, 'hex');
    return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
  }

  /**
   * 删除文件
   */
  async deleteFile(url: string): Promise<boolean> {
    // TODO: 实现文件删除逻辑
    return true;
  }
}
