import { BadGatewayException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  DynamicRoadmapGeneratorService,
  type MilestoneSprintTemplate,
} from '../src/roadmap/dynamic-roadmap-generator.service.js';

const milestones: MilestoneSprintTemplate[] = [{
  weekRange: 'Week 1 - 2',
  title: 'Networking foundations',
  description: 'Build and verify a small network design.',
  category: 'Cloud',
  duration: '4 hrs',
  dailyTasks: [],
}];

describe('Roadmap generation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userIds: string[] = [];
  const generate = vi.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DynamicRoadmapGeneratorService)
      .useValue({ generateRoadmapForRole: generate })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }));
    await app.init();
    prisma = app.get(PrismaService);

    const users = await Promise.all(['roadmap-owner', 'roadmap-other'].map((name) =>
      prisma.user.create({
        data: {
          email: `${name}-${Date.now()}@example.com`,
          careerProfile: { create: { currentRole: 'Developer', yearsOfExperience: 3 } },
        },
      }),
    ));
    userIds = users.map((user) => user.id);
  });

  afterAll(async () => {
    if (prisma && userIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await app?.close();
  });

  const selectPath = (pathId: string, title: string, userId = userIds[0]) =>
    request(app.getHttpServer())
      .post('/career-paths/select')
      .set('x-user-id', userId)
      .send({ pathId, title, bridgeSkills: ['Network design'] });

  const generationStatus = (userId: string) =>
    request(app.getHttpServer()).get('/roadmap/generation').set('x-user-id', userId);

  it('shows the active path only to its owner and rejects a second request before calling the generator', async () => {
    let reportStarted!: () => void;
    let finish!: (value: MilestoneSprintTemplate[]) => void;
    const started = new Promise<void>((resolve) => { reportStarted = resolve; });
    const paused = new Promise<MilestoneSprintTemplate[]>((resolve) => { finish = resolve; });
    generate.mockImplementationOnce(() => {
      reportStarted();
      return paused;
    });

    const firstRequest = selectPath('platform', 'Platform Engineer').then((response) => response);
    try {
      await started;
      const active = await generationStatus(userIds[0]).expect(200);
      expect(active.body.generation).toMatchObject({
        pathId: 'platform',
        targetRole: 'Platform Engineer',
        status: 'GENERATING',
        roadmapId: null,
      });
      const other = await generationStatus(userIds[1]).expect(200);
      expect(other.body.generation).toBeNull();
      await request(app.getHttpServer()).get('/roadmap/generation').expect(401);

      await selectPath('data', 'Data Engineer').expect(409);
      expect(generate).toHaveBeenCalledTimes(1);
    } finally {
      finish(milestones);
    }

    const result = await firstRequest;
    expect(result.status).toBe(201);
    expect(result.body.milestones).toHaveLength(1);
    const complete = await generationStatus(userIds[0]).expect(200);
    expect(complete.body.generation).toMatchObject({
      pathId: 'platform',
      status: 'COMPLETED',
      roadmapId: result.body.id,
    });
  });

  it('releases a failed generation, refunds it, and allows another path to start', async () => {
    const userId = userIds[1];
    generate.mockRejectedValueOnce(new BadGatewayException('Generation unavailable'));
    await selectPath('data', 'Data Engineer', userId).expect(502);

    const failed = await generationStatus(userId).expect(200);
    expect(failed.body.generation).toMatchObject({ pathId: 'data', status: 'FAILED', roadmapId: null });
    const profile = await prisma.careerProfile.findUniqueOrThrow({ where: { userId } });
    expect(profile.targetRole).toBeNull();

    generate.mockResolvedValueOnce(milestones);
    await selectPath('data', 'Data Engineer', userId).expect(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.roadmapGenerationsUsed).toBe(1);
  });
});
