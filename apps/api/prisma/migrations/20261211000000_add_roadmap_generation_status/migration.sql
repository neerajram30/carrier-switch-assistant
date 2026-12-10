CREATE TYPE "RoadmapGenerationStatus" AS ENUM ('GENERATING', 'SAVING', 'COMPLETED', 'FAILED');

CREATE TABLE "roadmap_generations" (
    "id" TEXT NOT NULL,
    "careerProfileId" TEXT NOT NULL,
    "pathId" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "status" "RoadmapGenerationStatus" NOT NULL,
    "roadmapId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roadmap_generations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roadmap_generations_careerProfileId_key" ON "roadmap_generations"("careerProfileId");
CREATE UNIQUE INDEX "roadmap_generations_roadmapId_key" ON "roadmap_generations"("roadmapId");

ALTER TABLE "roadmap_generations" ADD CONSTRAINT "roadmap_generations_careerProfileId_fkey" FOREIGN KEY ("careerProfileId") REFERENCES "career_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "roadmap_generations" ADD CONSTRAINT "roadmap_generations_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
