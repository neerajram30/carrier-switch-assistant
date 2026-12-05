import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  GenerateUploadTokenOptions,
  ObjectStoragePort,
  StorageMetadata,
  UploadFileBody,
  UploadFileOptions,
  UploadFileResult,
  UploadTokenResult,
} from './object-storage.port.js';

const DEFAULT_PRESIGN_EXPIRES_SECONDS = 300;
const MIN_PRESIGN_EXPIRES_SECONDS = 60;
const MAX_PRESIGN_EXPIRES_SECONDS = 3600;

@Injectable()
export class S3StorageAdapter implements ObjectStoragePort, OnModuleInit {
  private readonly logger = new Logger(S3StorageAdapter.name);
  private readonly bucket?: string;
  private readonly region?: string;
  private readonly endpoint?: string;
  private readonly kmsKeyId?: string;
  private readonly presignExpiresSeconds: number;
  private readonly client: S3Client;

  constructor(private readonly configService: ConfigService) {
    this.bucket = this.configService.get<string>('S3_BUCKET')?.trim();
    this.region = this.configService.get<string>('S3_REGION')?.trim();
    this.endpoint = this.configService.get<string>('S3_ENDPOINT')?.trim();
    this.kmsKeyId = this.configService.get<string>('S3_KMS_KEY_ID')?.trim();
    this.presignExpiresSeconds = this.parsePresignTtl(
      this.configService.get<string>('S3_PRESIGN_EXPIRES_SECONDS'),
    );

    const forcePathStyle =
      this.configService.get<string>('S3_FORCE_PATH_STYLE')?.trim() === 'true';
    const accessKeyId = this.configService
      .get<string>('S3_ACCESS_KEY_ID')
      ?.trim();
    const secretAccessKey = this.configService
      .get<string>('S3_SECRET_ACCESS_KEY')
      ?.trim();

    const clientConfig: S3ClientConfig = {
      region: this.region || 'us-east-1',
      ...(this.endpoint ? { endpoint: this.endpoint } : {}),
      ...(forcePathStyle ? { forcePathStyle: true } : {}),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    };

    this.client = new S3Client(clientConfig);
  }

  onModuleInit(): void {
    const isTestEnv =
      process.env.NODE_ENV === 'test' ||
      this.configService.get<string>('NODE_ENV') === 'test';

    if (isTestEnv) {
      return;
    }

    const missing: string[] = [];
    if (!this.bucket) missing.push('S3_BUCKET');
    if (!this.region) missing.push('S3_REGION');

    if (missing.length > 0) {
      throw new Error(
        `${missing.join(' and ')} environment variable(s) required when S3StorageAdapter is enabled.`,
      );
    }
  }

  async upload(
    pathname: string,
    body: UploadFileBody,
    options?: UploadFileOptions,
  ): Promise<UploadFileResult> {
    const bucket = this.requireBucket();
    const normalizedBody = await this.normalizeBody(body);

    this.logger.debug(`Uploading file to S3: ${pathname}`);

    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: pathname,
          Body: normalizedBody,
          ContentType: options?.contentType,
          ...(this.kmsKeyId
            ? {
                ServerSideEncryption: 'aws:kms',
                SSEKMSKeyId: this.kmsKeyId,
              }
            : !this.endpoint
              ? { ServerSideEncryption: 'AES256' }
              : {}),
        }),
      );

      return {
        url: this.buildS3Uri(bucket, pathname),
        pathname,
        contentType: options?.contentType,
      };
    } catch (error) {
      this.logger.error(
        `Failed to upload file to S3 at "${pathname}": ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async delete(storageKey: string): Promise<void> {
    const bucket = this.requireBucket();
    this.logger.debug(`Deleting file from S3: ${storageKey}`);

    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );
    } catch (error) {
      this.logger.error(
        `Failed to delete file from S3 at "${storageKey}": ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async generateUploadToken(
    options: GenerateUploadTokenOptions,
  ): Promise<UploadTokenResult> {
    const bucket = this.requireBucket();
    this.logger.debug(`Generating presigned S3 upload URL: ${options.pathname}`);

    try {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: options.pathname,
        ContentType: options.contentType,
        ...(options.contentLength !== undefined
          ? { ContentLength: options.contentLength }
          : {}),
      });

      const uploadUrl = await getSignedUrl(this.client, command, {
        expiresIn: this.presignExpiresSeconds,
      });

      return {
        clientToken: '',
        uploadStrategy: 'presigned-put',
        uploadUrl,
        uploadMethod: 'PUT',
        uploadHeaders: {
          'Content-Type': options.contentType,
        },
      };
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned S3 upload URL for "${options.pathname}": ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async head(storageKey: string): Promise<StorageMetadata | null> {
    const bucket = this.requireBucket();
    this.logger.debug(`Fetching metadata from S3: ${storageKey}`);

    try {
      const metadata = await this.client.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );

      return {
        url: this.buildS3Uri(bucket, storageKey),
        pathname: storageKey,
        size: metadata.ContentLength ?? 0,
        contentType: metadata.ContentType ?? 'application/octet-stream',
        uploadedAt: metadata.LastModified ?? new Date(),
      };
    } catch (error) {
      if (this.isNotFoundError(error)) {
        return null;
      }
      this.logger.error(
        `Failed to fetch metadata from S3 at "${storageKey}": ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async exists(storageKey: string): Promise<boolean> {
    const metadata = await this.head(storageKey);
    return metadata !== null;
  }

  async download(storageKey: string): Promise<Buffer | null> {
    const bucket = this.requireBucket();
    this.logger.debug(`Downloading file from S3: ${storageKey}`);

    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );

      if (!response.Body) {
        return null;
      }

      if (typeof response.Body.transformToByteArray === 'function') {
        const bytes = await response.Body.transformToByteArray();
        return Buffer.from(bytes);
      }

      return this.streamToBuffer(response.Body as NodeJS.ReadableStream);
    } catch (error) {
      if (this.isNotFoundError(error)) {
        return null;
      }
      this.logger.error(
        `Failed to download file from S3 at "${storageKey}": ${(error as Error).message}`,
      );
      throw error;
    }
  }

  private requireBucket(): string {
    if (!this.bucket) {
      throw new Error('S3_BUCKET environment variable is not configured.');
    }
    return this.bucket;
  }

  private buildS3Uri(bucket: string, key: string): string {
    return `s3://${bucket}/${key}`;
  }

  private parsePresignTtl(raw?: string): number {
    if (!raw) return DEFAULT_PRESIGN_EXPIRES_SECONDS;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return DEFAULT_PRESIGN_EXPIRES_SECONDS;
    return Math.min(
      Math.max(parsed, MIN_PRESIGN_EXPIRES_SECONDS),
      MAX_PRESIGN_EXPIRES_SECONDS,
    );
  }

  private isNotFoundError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const err = error as {
      name?: string;
      Code?: string;
      $metadata?: { httpStatusCode?: number };
    };
    return (
      err.$metadata?.httpStatusCode === 404 ||
      err.name === 'NotFound' ||
      err.name === 'NoSuchKey' ||
      err.Code === 'NoSuchKey'
    );
  }

  private async normalizeBody(
    body: UploadFileBody,
  ): Promise<string | Buffer | Uint8Array> {
    if (typeof body === 'string' || Buffer.isBuffer(body)) {
      return body;
    }
    if (body instanceof ArrayBuffer) {
      return Buffer.from(body);
    }
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
      return Buffer.from(await body.arrayBuffer());
    }
    if (
      typeof ReadableStream !== 'undefined' &&
      body instanceof ReadableStream
    ) {
      const chunks: Uint8Array[] = [];
      const reader = body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
      return Buffer.concat(chunks);
    }
    return this.streamToBuffer(body as NodeJS.ReadableStream);
  }

  private async streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(
        typeof chunk === 'string'
          ? Buffer.from(chunk)
          : Buffer.from(chunk as Uint8Array),
      );
    }
    return Buffer.concat(chunks);
  }
}
