import { existsSync, mkdirSync } from 'fs';
import { isAbsolute, resolve } from 'path';

const DEFAULT_UPLOAD_DIR = 'uploads';

export function resolveUploadRootDir(uploadDir?: string): string {
  const configuredDir = uploadDir?.trim() || DEFAULT_UPLOAD_DIR;
  return isAbsolute(configuredDir) ? configuredDir : resolve(process.cwd(), configuredDir);
}

export function ensureUploadRootDir(uploadRootDir: string): void {
  if (!existsSync(uploadRootDir)) {
    mkdirSync(uploadRootDir, { recursive: true });
  }
}

export function shouldServeLocalUploads(nodeEnv: string, uploadPublicAccess?: string): boolean {
  const configured = uploadPublicAccess?.trim().toLowerCase();
  if (configured) {
    return configured === 'true';
  }

  return nodeEnv !== 'production';
}
