import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { UploadService } from './upload.service';

describe('UploadService', () => {
  const uploadRoot = join(process.cwd(), 'tmp-upload-service-test');
  const configService = {
    get: jest.fn((key: string) => (key === 'UPLOAD_DIR' ? uploadRoot : undefined)),
    getOrThrow: jest.fn((key: string) => {
      if (key === 'JWT_SECRET') {
        return 'upload-signing-secret-with-enough-length';
      }
      throw new Error(`Missing config ${key}`);
    }),
  } as unknown as ConfigService;

  let service: UploadService;

  beforeEach(() => {
    rmSync(uploadRoot, { recursive: true, force: true });
    mkdirSync(join(uploadRoot, 'images'), { recursive: true });
    writeFileSync(join(uploadRoot, 'images', 'sample.jpg'), 'sample');
    jest.useRealTimers();
    service = new UploadService(configService);
  });

  afterEach(() => {
    rmSync(uploadRoot, { recursive: true, force: true });
  });

  it('creates signed URLs for persisted upload paths', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);

    const result = service.createSignedUrl('/uploads/images/sample.jpg', 120);

    expect(result.expiresAt).toBe(1_700_000_120);
    expect(result.url).toContain('/api/upload/private/uploads%2Fimages%2Fsample.jpg');
    expect(result.url).toContain('signature=');
  });

  it('clamps signed URL TTL to the supported window', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);

    expect(service.createSignedUrl('/uploads/images/sample.jpg', 1).expiresAt).toBe(1_700_000_060);
    expect(service.createSignedUrl('/uploads/images/sample.jpg', 7_200).expiresAt).toBe(1_700_003_600);
  });

  it('creates public signed URLs only for public upload paths', () => {
    const result = service.createPublicSignedUrl('/uploads/images/sample.jpg', 120);

    expect(result.url).toContain('/api/upload/private/uploads%2Fimages%2Fsample.jpg');
    expect(() => service.createPublicSignedUrl('/uploads/avatar/member.jpg', 120)).toThrow(
      UnauthorizedException,
    );
    expect(() => service.createPublicSignedUrl('/uploads/private/sample.jpg', 120)).toThrow(
      UnauthorizedException,
    );
    expect(() => service.createPublicSignedUrl('/uploads/images/..', 120)).toThrow(
      UnauthorizedException,
    );
  });

  it('creates response signed URLs for any valid uploaded image path', () => {
    const avatarUrl = service.createResponseSignedUrl('/uploads/avatar/member.jpg');

    expect(avatarUrl).toContain('/api/upload/private/uploads%2Favatar%2Fmember.jpg');
    expect(service.createResponseSignedUrl('')).toBe('');
    expect(service.createResponseSignedUrl('https://example.com/avatar.jpg')).toBe(
      'https://example.com/avatar.jpg',
    );
  });

  it('resolves valid signed file paths inside upload root', () => {
    const signed = service.createSignedUrl('/uploads/images/sample.jpg', 120);
    const parsed = new URL(`http://localhost${signed.url}`);

    const filePath = service.resolveSignedFile(
      decodeURIComponent(parsed.pathname.replace('/api/upload/private/', '')),
      Number(parsed.searchParams.get('expires')),
      parsed.searchParams.get('signature') || '',
    );

    expect(filePath).toBe(join(uploadRoot, 'images', 'sample.jpg'));
  });

  it('rejects expired or tampered signatures', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    const signed = service.createSignedUrl('/uploads/images/sample.jpg', 60);
    const parsed = new URL(`http://localhost${signed.url}`);

    jest.spyOn(Date, 'now').mockReturnValue(1_700_000_061_000);
    expect(() =>
      service.resolveSignedFile(
        'uploads/images/sample.jpg',
        Number(parsed.searchParams.get('expires')),
        parsed.searchParams.get('signature') || '',
      ),
    ).toThrow(UnauthorizedException);

    jest.spyOn(Date, 'now').mockReturnValue(1_700_000_010_000);
    expect(() =>
      service.resolveSignedFile('uploads/images/sample.jpg', signed.expiresAt, '00'),
    ).toThrow(UnauthorizedException);
  });

  it('rejects invalid paths and missing files', () => {
    expect(() => service.createSignedUrl('/uploads/../secret.txt')).toThrow(UnauthorizedException);
    expect(() => service.createSignedUrl('/uploads/private/secret.txt')).toThrow(
      UnauthorizedException,
    );
    expect(() => service.createSignedUrl('/uploads/images/..')).toThrow(UnauthorizedException);

    const signed = service.createSignedUrl('/uploads/images/missing.jpg', 120);
    const parsed = new URL(`http://localhost${signed.url}`);
    expect(() =>
      service.resolveSignedFile(
        'uploads/images/missing.jpg',
        Number(parsed.searchParams.get('expires')),
        parsed.searchParams.get('signature') || '',
      ),
    ).toThrow(NotFoundException);
  });
});
