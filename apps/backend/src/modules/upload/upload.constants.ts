export const ALLOWED_UPLOAD_TYPES = ['logo', 'banner', 'avatar', 'images'] as const;

export type UploadType = (typeof ALLOWED_UPLOAD_TYPES)[number];

export const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

export function resolveUploadType(value: unknown): UploadType {
  return ALLOWED_UPLOAD_TYPES.includes(value as UploadType)
    ? (value as UploadType)
    : 'images';
}
