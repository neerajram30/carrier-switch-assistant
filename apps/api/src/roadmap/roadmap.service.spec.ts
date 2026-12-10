import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { DynamicRoadmapGeneratorService } from './dynamic-roadmap-generator.service.js';
import { RoadmapService } from './roadmap.service.js';

describe('RoadmapService weekly project persistence', () => {
  it.each(['task', 'milestone'] as const)('keeps weekly projects when toggling a %s', async (kind) => {
    const weeklyProjects = ['Build the API', 'Add integration tests'].map((title) => ({
      title,
      brief: 'Use the labs from this week.',
      deliverable: 'A runnable repository with instructions.',
      successCheck: 'The example runs from a clean checkout.',
    }));
    const milestone = {
      id: 'milestone',
      roadmapId: 'roadmap',
      isCompleted: false,
      roadmap: { careerProfile: { userId: 'owner' } },
      description: JSON.stringify({
        summary: 'Sprint summary',
        dailyTasks: [{ id: 'task', isCompleted: false }],
        weeklyProjects,
      }),
    };
    const update = vi.fn().mockImplementation(({ data }) => ({ ...milestone, ...data }));
    const prisma = {
      roadmapMilestone: {
        findUnique: vi.fn().mockResolvedValue(milestone),
        findMany: vi.fn().mockResolvedValue([milestone]),
        update,
      },
      roadmap: { update: vi.fn() },
    };
    const service = new RoadmapService(
      prisma as unknown as PrismaService,
      {} as DynamicRoadmapGeneratorService,
    );

    const result = kind === 'task'
      ? await service.toggleDailyTask('owner', 'milestone', 'task')
      : await service.toggleMilestone('owner', 'milestone');

    const [{ data }] = update.mock.calls[0];
    expect(JSON.parse(data.description)).toMatchObject({
      dailyTasks: [{ id: 'task', isCompleted: true }],
      weeklyProjects,
    });
    expect(result.milestone.weeklyProjects).toEqual(weeklyProjects);
    expect(result.progressPercent).toBe(100);
  });
});
