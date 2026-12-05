# ADR 005: Hybrid Vercel + AWS Deployment & Environment-Selectable S3 Storage

## Status

Accepted

## Context

Career Switch Assistant is an open-source monorepo with `apps/web` (Next.js) and `apps/api` (NestJS + Prisma + PostgreSQL). While [ADR 002](002-resume-object-storage.md) selected Vercel Blob for initial MVP development behind `ObjectStoragePort`, deploying the backend to AWS (ECS Fargate / App Runner + Amazon RDS) requires:

1. Storing uploaded resume objects inside AWS S3 in production so all backend state, security boundaries, and IAM access controls live within AWS.
2. Keeping `VercelBlobStorageAdapter` available for local/development workflows and allowing contributors or self-hosters to pick the storage provider via environment configuration.
3. Supporting multiple CORS origins (`WEB_ORIGIN`) so Vercel production domains and preview/staging URLs can call the AWS API safely.

## Decision

1. **Hybrid Deployment Split**:
   - `apps/web` is deployed on Vercel (`apps/web` root directory).
   - `apps/api` is containerized via [Dockerfile](../../apps/api/Dockerfile) and deployed on AWS (ECS Fargate or App Runner behind HTTPS ALB) with Amazon RDS for PostgreSQL 16 in private subnets.
2. **Dual Storage Adapters Behind `ObjectStoragePort`**:
   - Add `S3StorageAdapter` (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) implementing `ObjectStoragePort` with private bucket access, server-side encryption, and short-lived presigned `PUT` URLs for direct client uploads.
   - Keep `VercelBlobStorageAdapter` intact.
   - Select the active adapter in `StorageModule` using `STORAGE_PROVIDER` (`s3` | `vercel-blob`), defaulting to **`s3` when `NODE_ENV=production`** and **`vercel-blob` otherwise**.
   - Support optional `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE`, and `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` so self-hosters can use any S3-compatible store (e.g. MinIO) while AWS production uses IAM Task Role credentials.
3. **Provider-Agnostic Upload Intent Contract**:
   - `/api/v1/resumes/upload-intent` returns `uploadStrategy` (`vercel-blob` or `presigned-put`) along with the adapter-specific payload (`clientToken` or `uploadUrl` + `uploadHeaders`), keeping `ResumeService` independent of storage vendor SDKs.

## Architecture

```mermaid
flowchart TD
    Browser["Browser"] --> Web["apps/web (Vercel)"]
    Browser -->|"uploadStrategy=presigned-put"| S3["Private S3 Bucket (Prod)"]
    Browser -->|"uploadStrategy=vercel-blob"| Blob["Vercel Blob (Dev)"]
    Web --> API["apps/api (AWS ECS / App Runner)"]
    API --> RDS[("Amazon RDS PostgreSQL 16")]
    API --> Port["ObjectStoragePort"]
    Port -->|"prod / STORAGE_PROVIDER=s3"| S3
    Port -->|"dev / STORAGE_PROVIDER=vercel-blob"| Blob
```

## Consequences

- Production resumes remain private inside AWS S3 under `users/{userId}/resumes/{resumeId}/original.{ext}` with least-privilege IAM permissions.
- Existing development workflows using Vercel Blob continue working without S3 setup.
- Direct browser uploads to S3 require configuring S3 Bucket CORS to permit `PUT` requests with `Content-Type` from `WEB_ORIGIN`.
