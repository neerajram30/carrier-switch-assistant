import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { S3StorageAdapter } from './s3-storage.adapter.js';

const { mockSend } = vi.hoisted(() => ({
  mockSend: vi.fn(),
}));

vi.mock('@aws-sdk/client-s3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@aws-sdk/client-s3')>();
  class MockS3Client {
    send = mockSend;
  }
  return {
    ...actual,
    S3Client: MockS3Client,
  };
});

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(),
}));

describe('S3StorageAdapter', () => {
  let adapter: S3StorageAdapter;
  let configService: ConfigService;

  beforeEach(() => {
    vi.clearAllMocks();
    configService = new ConfigService({
      S3_BUCKET: 'csa-resumes-prod',
      S3_REGION: 'us-east-1',
    });
    adapter = new S3StorageAdapter(configService);
  });

  describe('onModuleInit', () => {
    it('succeeds when S3_BUCKET and S3_REGION are configured', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        expect(() => adapter.onModuleInit()).not.toThrow();
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });

    it('throws when required S3 variables are missing in non-test environments', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const emptyConfig = new ConfigService({});
        const invalidAdapter = new S3StorageAdapter(emptyConfig);
        expect(() => invalidAdapter.onModuleInit()).toThrow(
          /S3_BUCKET and S3_REGION environment variable\(s\) required/i,
        );
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  describe('upload', () => {
    it('uploads a buffer with SSE-S3 encryption and returns s3 URI', async () => {
      mockSend.mockResolvedValueOnce({});
      const buffer = Buffer.from('pdf binary');

      const result = await adapter.upload(
        'users/u1/resumes/r1/original.pdf',
        buffer,
        { contentType: 'application/pdf' },
      );

      expect(mockSend).toHaveBeenCalledTimes(1);
      const cmd = mockSend.mock.calls[0][0];
      expect(cmd).toBeInstanceOf(PutObjectCommand);
      expect(cmd.input).toEqual({
        Bucket: 'csa-resumes-prod',
        Key: 'users/u1/resumes/r1/original.pdf',
        Body: buffer,
        ContentType: 'application/pdf',
        ServerSideEncryption: 'AES256',
      });
      expect(result).toEqual({
        url: 's3://csa-resumes-prod/users/u1/resumes/r1/original.pdf',
        pathname: 'users/u1/resumes/r1/original.pdf',
        contentType: 'application/pdf',
      });
    });

    it('propagates errors from S3Client', async () => {
      mockSend.mockRejectedValueOnce(new Error('S3 upload failure'));

      await expect(
        adapter.upload('users/u1/resumes/r1/original.pdf', Buffer.from('x')),
      ).rejects.toThrow('S3 upload failure');
    });
  });

  describe('delete', () => {
    it('deletes the object at the canonical key', async () => {
      mockSend.mockResolvedValueOnce({});

      await adapter.delete('users/u1/resumes/r1/original.pdf');

      const cmd = mockSend.mock.calls[0][0];
      expect(cmd).toBeInstanceOf(DeleteObjectCommand);
      expect(cmd.input).toEqual({
        Bucket: 'csa-resumes-prod',
        Key: 'users/u1/resumes/r1/original.pdf',
      });
    });
  });

  describe('generateUploadToken', () => {
    it('returns a presigned PUT URL and headers', async () => {
      vi.mocked(getSignedUrl).mockResolvedValueOnce(
        'https://csa-resumes-prod.s3.us-east-1.amazonaws.com/signed-url',
      );

      const result = await adapter.generateUploadToken({
        pathname: 'users/u1/resumes/r1/original.pdf',
        contentType: 'application/pdf',
        maximumSizeInBytes: 5 * 1024 * 1024,
        contentLength: 123456,
        access: 'private',
      });

      expect(getSignedUrl).toHaveBeenCalledTimes(1);
      const [, command, options] = vi.mocked(getSignedUrl).mock.calls[0];
      expect(command).toBeInstanceOf(PutObjectCommand);
      expect((command as PutObjectCommand).input).toEqual({
        Bucket: 'csa-resumes-prod',
        Key: 'users/u1/resumes/r1/original.pdf',
        ContentType: 'application/pdf',
        ContentLength: 123456,
      });
      expect(options).toEqual({ expiresIn: 300 });
      expect(result).toEqual({
        clientToken: '',
        uploadStrategy: 'presigned-put',
        uploadUrl:
          'https://csa-resumes-prod.s3.us-east-1.amazonaws.com/signed-url',
        uploadMethod: 'PUT',
        uploadHeaders: {
          'Content-Type': 'application/pdf',
        },
      });
    });
  });

  describe('head and exists', () => {
    it('maps HeadObject output to StorageMetadata', async () => {
      const lastModified = new Date('2026-12-05T00:00:00Z');
      mockSend.mockResolvedValueOnce({
        ContentLength: 2048,
        ContentType: 'application/pdf',
        LastModified: lastModified,
      });

      const meta = await adapter.head('users/u1/resumes/r1/original.pdf');

      const cmd = mockSend.mock.calls[0][0];
      expect(cmd).toBeInstanceOf(HeadObjectCommand);
      expect(meta).toEqual({
        url: 's3://csa-resumes-prod/users/u1/resumes/r1/original.pdf',
        pathname: 'users/u1/resumes/r1/original.pdf',
        size: 2048,
        contentType: 'application/pdf',
        uploadedAt: lastModified,
      });
    });

    it('returns null and exists=false when object is missing (404)', async () => {
      const notFoundErr = Object.assign(new Error('NotFound'), {
        name: 'NotFound',
        $metadata: { httpStatusCode: 404 },
      });
      mockSend.mockRejectedValue(notFoundErr);

      expect(await adapter.head('missing.pdf')).toBeNull();
      expect(await adapter.exists('missing.pdf')).toBe(false);
    });

    it('rethrows unexpected S3 errors in head', async () => {
      mockSend.mockRejectedValueOnce(new Error('AccessDenied'));

      await expect(adapter.head('restricted.pdf')).rejects.toThrow(
        'AccessDenied',
      );
    });
  });

  describe('download', () => {
    it('downloads S3 object bytes as a Buffer', async () => {
      const expected = Buffer.from('resume pdf contents');
      mockSend.mockResolvedValueOnce({
        Body: {
          transformToByteArray: vi
            .fn()
            .mockResolvedValue(new Uint8Array(expected)),
        },
      });

      const result = await adapter.download('users/u1/resumes/r1/original.pdf');

      const cmd = mockSend.mock.calls[0][0];
      expect(cmd).toBeInstanceOf(GetObjectCommand);
      expect(result).toEqual(expected);
    });

    it('returns null when NoSuchKey error occurs', async () => {
      const noSuchKey = Object.assign(new Error('NoSuchKey'), {
        name: 'NoSuchKey',
      });
      mockSend.mockRejectedValueOnce(noSuchKey);

      expect(await adapter.download('missing.pdf')).toBeNull();
    });
  });
});
