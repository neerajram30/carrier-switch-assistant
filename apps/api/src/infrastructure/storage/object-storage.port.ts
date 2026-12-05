export const OBJECT_STORAGE_PORT = Symbol('OBJECT_STORAGE_PORT');

export type StorageProvider = 'vercel-blob' | 's3';
export type UploadStrategy = 'vercel-blob' | 'presigned-put';

export type UploadFileBody =
  | string
  | Buffer
  | Blob
  | ArrayBuffer
  | ReadableStream
  | NodeJS.ReadableStream;

export interface UploadFileOptions {
  contentType?: string;
  access?: 'private' | 'public';
}

export interface UploadFileResult {
  url: string;
  pathname: string;
  contentType?: string;
}

export interface GenerateUploadTokenOptions {
  pathname: string;
  contentType: string;
  maximumSizeInBytes: number;
  contentLength?: number;
  access?: 'private' | 'public';
}

export interface UploadTokenResult {
  clientToken: string;
  uploadStrategy?: UploadStrategy;
  uploadUrl?: string;
  uploadMethod?: 'PUT';
  uploadHeaders?: Record<string, string>;
}

export interface StorageMetadata {
  size: number;
  uploadedAt: Date;
  pathname: string;
  contentType: string;
  url: string;
}

export interface ObjectStoragePort {
  upload(
    pathname: string,
    body: UploadFileBody,
    options?: UploadFileOptions,
  ): Promise<UploadFileResult>;
  delete(storageKey: string): Promise<void>;
  generateUploadToken(
    options: GenerateUploadTokenOptions,
  ): Promise<UploadTokenResult>;
  exists(storageKey: string): Promise<boolean>;
  head(storageKey: string): Promise<StorageMetadata | null>;
  download(storageKey: string): Promise<Buffer | null>;
}
