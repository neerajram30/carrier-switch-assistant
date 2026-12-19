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
  let roadmapId: string;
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
    roadmapId = user.careerProfile!.roadmaps[0].id;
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

  it('persists wrong attempts, rejects a completion bypass, and credits the transfer result', async () => {
    const sprint = await db.roadmapMilestone.create({
      data: {
        roadmapId, title: 'Cloud networking', weekRange: 'Week 2', duration: '15 min',
        category: 'Networking', order: 2, description: JSON.stringify({
          summary: 'Subnet design',
          dailyTasks: [{ id: 'practice', title: 'IPv4 subnetting', isCompleted: false }],
        }),
      },
    });
    const save = (step: string, values: string[]) =>
      service.saveMissionStep(userId, sprint.id, 'practice', step, true, values);
    await save('predict-overlap-v1', ['separate']);
    expect((await service.getPractice(userId, 'Asia/Kolkata')).count).toBe(1);
    expect((await service.toggleDailyTask(userId, sprint.id, 'practice')).milestone.isCompleted).toBe(false);
    await save('predict-overlap-v1', ['overlap']);
    await save('network', ['10.0.0.0/16']);
    await save('subnets', ['10.0.1.0/24', '10.0.2.0/24']);
    const result = await save('transfer-v1', ['10.4.0.128/26']);
    expect(result.milestone.dailyTasks[0].isCompleted).toBe(true);
    expect((await service.getPractice(userId, 'Asia/Kolkata')).achievements).toHaveLength(1);
  });
});
