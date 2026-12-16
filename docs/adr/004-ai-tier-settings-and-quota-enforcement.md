# ADR 004: Tiered AI Model Settings, Encrypted Key Storage, and Free-Tier Quota Enforcement

## Status

Accepted

## Context

Career Switch Assistant supports two user tiers (`FREE` and `PREMIUM`) and uses the stored `ADMIN` role to authorize access to `/settings`. Operators provision administrators using the seed command described in [ADR 003](003-authentication-session-management.md). Previously, `apps/api` read a single static `GEMINI_API_KEY` and `GEMINI_MODEL` environment variable across all users without distinguishing user plans or enforcing Free-tier usage limits.

For AWS deployment, we evaluated two secret-storage options for tier-configured Gemini API keys:
1. Storing each tier's Gemini API key directly in AWS Secrets Manager (`PutSecretValue` / `GetSecretValue` at runtime).
2. Storing a single master encryption key (`SETTINGS_ENCRYPTION_KEY`) in AWS Secrets Manager and storing AES-256-GCM encrypted API keys alongside model routing metadata in PostgreSQL.

## Decision

We selected **Option 2 (Master key in AWS Secrets Manager + AES-256-GCM encrypted keys in PostgreSQL)** paired with **atomic PostgreSQL quota enforcement**:

- **PostgreSQL as System of Record**: Added `role` (`USER` | `ADMIN`), `tier` (`FREE` | `PREMIUM`), `resumeExtractionsUsed`, and `roadmapGenerationsUsed` on `users`, plus `ai_tier_configs` and `ai_usage_events` tables.
- **Encrypted Key Storage**: Admin-configured Gemini API keys are validated server-side against `generativelanguage.googleapis.com` using the `x-goog-api-key` header, encrypted with AES-256-GCM using `SETTINGS_ENCRYPTION_KEY` (injected from AWS Secrets Manager in production), and stored with only a masked preview (`AIza••••1234`) returned to the UI.
- **Least-Privilege AWS IAM**: The NestJS API task role requires only read-only secret retrieval at startup rather than runtime secret mutation permissions.
- **Free-Tier Quotas**: New registrations default to `FREE`. Free users receive **3 AI resume extractions** (1 initial onboarding + 2 re-uploads/calibrations) and **2 AI roadmap generations**, enforced atomically via conditional `UPDATE` increments in PostgreSQL and refunded if AI extraction fails or falls back to deterministic heuristics. Manual profile edits and progress tracking remain unlimited and free.

## Consequences

- Admin model/key updates apply atomically with zero redeployment and invalidate the in-memory runtime config cache immediately.
- `SETTINGS_ENCRYPTION_KEY` is strictly required in `NODE_ENV=production` so unencrypted fallback keys can never be used in production.
- Separating `resumeExtractionsUsed` from `roadmapGenerationsUsed` prevents Free users from exhausting their roadmap capability during onboarding re-uploads.
