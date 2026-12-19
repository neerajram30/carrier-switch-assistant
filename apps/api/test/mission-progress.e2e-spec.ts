import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { DynamicRoadmapGeneratorService } from '../src/roadmap/dynamic-roadmap-generator.service.js';
import { RoadmapService } from '../src/roadmap/roadmap.service.js';

describe('persisted mission progress', () => {
  const db = new PrismaService();
  const service = new RoadmapService(db, new DynamicRoadmapGeneratorService(new ConfigService()));
  let userId: string;
  let sprintId: string;
  beforeAll(async () => {
    const user = await db.user.create({
      data: {
        email: `mission-test-${randomUUID()}@example.com`,
        careerProfile: {
          create: {
            currentRole: 'Engineer',
            yearsOfExperience: 2,
            roadmaps: {
              create: {
                targetRole: 'Platform Engineer',
                milestones: {
                  create: {
                    title: 'Consensus',
                    category: 'Architecture',
                    weekRange: 'Week 1',
                    duration: '2 hrs',
                    order: 1,
                    description: JSON.stringify({
                      summary: 'Explore consensus.',
                      dailyTasks: [
                        {
                          id: 'd1',
                          title: 'Leader election',
                          dayNumber: 1,
                          dayLabel: 'Day 1',
                          duration: '2 hrs',
                          learningFocus: 'Read about elections.',
                          actionItem: 'Simulate an election.',
                          isCompleted: false,
                        },
                      ],
                    }),
                  },
                },
              },
            },
          },
        },
      },
      include: { careerProfile: { include: { roadmaps: { include: { milestones: true } } } } },
    });
    userId = user.id;
    sprintId = user.careerProfile!.roadmaps[0].milestones[0].id;
  });

  afterAll(async () => {
    if (userId) await db.user.delete({ where: { id: userId } });
    await db.$disconnect();
  });

  it('checks ownership, serializes parallel saves, and synchronizes bulk and step completion', async () => {
    await expect(
      service.saveMissionStep(randomUUID(), sprintId, 'd1', 'lab', true),
    ).rejects.toMatchObject({ status: 403 });
    await Promise.all(
      ['concept', 'lab'].map((id) => service.saveMissionStep(userId, sprintId, 'd1', id, true)),
    );
    const loaded = await service.getRoadmap(userId);
    expect(loaded?.progressPercent).toBe(100);
    expect(
      loaded?.milestones[0].dailyTasks[0].steps.map((s: { complete: boolean }) => s.complete),
    ).toEqual([true, true]);
    const reopened = await service.toggleDailyTask(userId, sprintId, 'd1');
    expect(reopened.milestone.dailyTasks[0].steps.every((s) => !s.complete)).toBe(true);
    expect(reopened.progressPercent).toBe(0);
    expect((await service.toggleMilestone(userId, sprintId)).progressPercent).toBe(100);
  });
});
