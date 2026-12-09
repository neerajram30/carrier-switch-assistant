-- AlterTable
ALTER TABLE "career_profiles"
ADD COLUMN IF NOT EXISTS "userPrompt" TEXT,
ADD COLUMN IF NOT EXISTS "workExperience" JSONB,
ADD COLUMN IF NOT EXISTS "education" JSONB,
ADD COLUMN IF NOT EXISTS "projects" JSONB,
ADD COLUMN IF NOT EXISTS "suggestedPaths" JSONB;

-- AlterTable
ALTER TABLE "resumes"
ADD COLUMN IF NOT EXISTS "userPrompt" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "roadmaps" (
    "id" TEXT NOT NULL,
    "careerProfileId" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "estimatedMonths" INTEGER NOT NULL DEFAULT 6,
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roadmaps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "roadmap_milestones" (
    "id" TEXT NOT NULL,
    "roadmapId" TEXT NOT NULL,
    "weekRange" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "roadmap_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "roadmaps_careerProfileId_idx" ON "roadmaps"("careerProfileId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "roadmap_milestones_roadmapId_idx" ON "roadmap_milestones"("roadmapId");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'roadmaps_careerProfileId_fkey'
    ) THEN
        ALTER TABLE "roadmaps" ADD CONSTRAINT "roadmaps_careerProfileId_fkey" FOREIGN KEY ("careerProfileId") REFERENCES "career_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'roadmap_milestones_roadmapId_fkey'
    ) THEN
        ALTER TABLE "roadmap_milestones" ADD CONSTRAINT "roadmap_milestones_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
