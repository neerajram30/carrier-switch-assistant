-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserTier" AS ENUM ('FREE', 'PREMIUM');

-- CreateEnum
CREATE TYPE "AiProvider" AS ENUM ('GEMINI');

-- AlterTable
ALTER TABLE "users"
ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER',
ADD COLUMN "tier" "UserTier" NOT NULL DEFAULT 'FREE',
ADD COLUMN "resumeExtractionsUsed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "roadmapGenerationsUsed" INTEGER NOT NULL DEFAULT 0;

-- Promote designated admin user if already present
UPDATE "users"
SET "role" = 'ADMIN'
WHERE LOWER("email") = 'neerajramachandran30@gmail.com';

-- CreateTable
CREATE TABLE "ai_tier_configs" (
    "id" TEXT NOT NULL,
    "tier" "UserTier" NOT NULL,
    "provider" "AiProvider" NOT NULL DEFAULT 'GEMINI',
    "modelId" TEXT NOT NULL,
    "encryptedApiKey" TEXT,
    "encryptionIv" TEXT,
    "encryptionTag" TEXT,
    "apiKeyPreview" TEXT,
    "validatedAt" TIMESTAMP(3),
    "latencyMs" INTEGER,
    "updatedByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_tier_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage_events" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "tier" "UserTier" NOT NULL,
    "modelId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_tier_configs_tier_key" ON "ai_tier_configs"("tier");

-- CreateIndex
CREATE INDEX "ai_usage_events_userId_action_idx" ON "ai_usage_events"("userId", "action");

-- AddForeignKey
ALTER TABLE "ai_usage_events" ADD CONSTRAINT "ai_usage_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
