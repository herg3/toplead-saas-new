import { resolve } from 'path';
import { resolveUploadRootDir, shouldServeLocalUploads } from './upload-path.util';

describe('upload path utilities', () => {
  it('resolves relative upload directories from process cwd', () => {
    expect(resolveUploadRootDir('./tmp-uploads')).toBe(resolve(process.cwd(), './tmp-uploads'));
  });

  it('keeps local uploads private by default in production', () => {
    expect(shouldServeLocalUploads('production')).toBe(false);
    expect(shouldServeLocalUploads('development')).toBe(true);
  });

  it('uses explicit public access switch outside production validation', () => {
    expect(shouldServeLocalUploads('development', 'false')).toBe(false);
    expect(shouldServeLocalUploads('development', 'true')).toBe(true);
  });
});
