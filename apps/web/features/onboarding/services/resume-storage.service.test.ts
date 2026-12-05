import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as vercelBlobClient from '@vercel/blob/client';
import { processResume, uploadResumeDirectly } from './resume-storage.service';

vi.mock('@vercel/blob/client', () => ({
  put: vi.fn(),
}));

describe('uploadResumeDirectly Service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('completes the 3-step direct upload flow successfully with private storage access', async () => {
    const mockFile = new File(['content'], 'my-resume.pdf', {
      type: 'application/pdf',
    });

    const mockFetch = vi
      .fn()
      // Step 1: upload-intent response
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          resumeId: 'res-uuid-1',
          clientToken: 'mock-token-xyz',
          storageKey: 'users/u1/resumes/res-uuid-1/original.pdf',
        }),
      })
      // Step 3: complete response
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'res-uuid-1',
          status: 'UPLOADED',
          storageKey: 'users/u1/resumes/res-uuid-1/original.pdf',
        }),
      });

    global.fetch = mockFetch;

    vi.mocked(vercelBlobClient.put).mockResolvedValueOnce({
      url: 'https://store.blob.vercel-storage.com/uploaded.pdf',
      downloadUrl:
        'https://store.blob.vercel-storage.com/uploaded.pdf?download=1',
      pathname: 'users/u1/resumes/res-uuid-1/original.pdf',
      contentType: 'application/pdf',
      contentDisposition: 'inline',
      etag: 'mock-etag',
    });

    const result = await uploadResumeDirectly(
      mockFile,
      'http://localhost:3001',
      'dev-user-123',
    );

    // Verify Step 1: upload intent call
    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      'http://localhost:3001/api/v1/resumes/upload-intent',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'dev-user-123',
        },
        body: JSON.stringify({
          fileName: 'my-resume.pdf',
          contentType: 'application/pdf',
          fileSize: mockFile.size,
        }),
      }),
    );

    // Verify Step 2: Vercel Blob client upload with private access and contentType
    expect(vercelBlobClient.put).toHaveBeenCalledWith(
      'users/u1/resumes/res-uuid-1/original.pdf',
      mockFile,
      {
        access: 'private',
        token: 'mock-token-xyz',
        contentType: 'application/pdf',
      },
    );

    // Verify Step 3: complete verification call (canonical key verification)
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      'http://localhost:3001/api/v1/resumes/res-uuid-1/complete',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'dev-user-123',
        },
        body: JSON.stringify({}),
      }),
    );

    expect(result).toEqual({
      resumeId: 'res-uuid-1',
      blobUrl: 'https://store.blob.vercel-storage.com/uploaded.pdf',
      storageKey: 'users/u1/resumes/res-uuid-1/original.pdf',
      status: 'UPLOADED',
    });
  });

  it('throws error when upload-intent fails', async () => {
    const mockFile = new File(['content'], 'my-resume.pdf', {
      type: 'application/pdf',
    });

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        message: 'Invalid file size',
      }),
    });

    await expect(uploadResumeDirectly(mockFile)).rejects.toThrow(
      'Invalid file size',
    );

    expect(vercelBlobClient.put).not.toHaveBeenCalled();
  });

  it('throws error when server verification fails in step 3', async () => {
    const mockFile = new File(['content'], 'my-resume.pdf', {
      type: 'application/pdf',
    });

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          resumeId: 'res-uuid-1',
          clientToken: 'token',
          storageKey: 'key',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          message: 'Object does not exist in storage',
        }),
      });

    vi.mocked(vercelBlobClient.put).mockResolvedValueOnce({
      url: 'https://store.blob.vercel-storage.com/uploaded.pdf',
      downloadUrl:
        'https://store.blob.vercel-storage.com/uploaded.pdf?download=1',
      pathname: 'key',
      contentType: 'application/pdf',
      contentDisposition: 'inline',
      etag: 'mock-etag',
    });

    await expect(uploadResumeDirectly(mockFile)).rejects.toThrow(
      'Object does not exist in storage',
    );
  });

  it('completes the 3-step direct upload flow via presigned-put for S3 storage', async () => {
    const mockFile = new File(['content'], 'my-resume.pdf', {
      type: 'application/pdf',
    });

    const mockFetch = vi
      .fn()
      // Step 1: upload-intent response with presigned-put
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          resumeId: 'res-s3-1',
          clientToken: '',
          storageKey: 'users/u1/resumes/res-s3-1/original.pdf',
          uploadStrategy: 'presigned-put',
          uploadUrl: 'https://csa-resumes.s3.us-east-1.amazonaws.com/presigned',
          uploadMethod: 'PUT',
          uploadHeaders: { 'Content-Type': 'application/pdf' },
        }),
      })
      // Step 2: direct PUT to S3 presigned URL
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
      })
      // Step 3: complete verification call
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'res-s3-1',
          status: 'UPLOADED',
          storageKey: 'users/u1/resumes/res-s3-1/original.pdf',
        }),
      });

    global.fetch = mockFetch;

    const result = await uploadResumeDirectly(
      mockFile,
      'http://localhost:3001',
      'dev-user-123',
    );

    expect(vercelBlobClient.put).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      'https://csa-resumes.s3.us-east-1.amazonaws.com/presigned',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: mockFile,
      },
    );
    expect(result).toEqual({
      resumeId: 'res-s3-1',
      storageKey: 'users/u1/resumes/res-s3-1/original.pdf',
      status: 'UPLOADED',
      blobUrl: undefined,
    });
  });

  it('throws informative error when S3 presigned PUT upload fails', async () => {
    const mockFile = new File(['content'], 'my-resume.pdf', {
      type: 'application/pdf',
    });

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          resumeId: 'res-s3-2',
          clientToken: '',
          storageKey: 'users/u1/resumes/res-s3-2/original.pdf',
          uploadStrategy: 'presigned-put',
          uploadUrl: 'https://csa-resumes.s3.us-east-1.amazonaws.com/presigned',
          uploadMethod: 'PUT',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
      });

    await expect(uploadResumeDirectly(mockFile)).rejects.toThrow(
      /Direct upload failed with HTTP 403/i,
    );
  });
});

describe('processResume Service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('calls POST /api/v1/resumes/:id/process and returns structured data', async () => {
    const mockResponse = {
      id: 'res-uuid-1',
      userId: 'dev-user-123',
      originalFileName: 'my-resume.pdf',
      status: 'PROCESSED',
      extractedText: 'Extracted plain text resume content',
      characterCount: 36,
      structuredData: {
        name: 'Jane Doe',
        currentRole: 'Senior Software Engineer',
        yearsOfExperience: 6,
        skills: ['TypeScript', 'React'],
        workExperience: [],
        education: [],
        projects: [],
      },
      processedAt: '2026-10-15T00:00:00.000Z',
    };

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await processResume(
      'res-uuid-1',
      'http://localhost:3001',
      'dev-user-123',
    );

    expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:3001/api/v1/resumes/res-uuid-1/process',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'dev-user-123',
        },
      },
    );
    expect(result).toEqual(mockResponse);
  });

  it('throws informative error when extraction fails with error message', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        message: 'Unsupported document format',
      }),
    });

    await expect(
      processResume('res-uuid-1', 'http://localhost:3001', 'dev-user-123'),
    ).rejects.toThrow('Unsupported document format');
  });
});
