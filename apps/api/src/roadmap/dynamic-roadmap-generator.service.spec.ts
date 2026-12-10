import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DynamicRoadmapGeneratorService } from './dynamic-roadmap-generator.service.js';

function createGeminiJsonResponse(
  topics: string[],
  actionVerb = 'Implement',
) {
  const milestones = topics.map((topic, sIdx) => ({
    weekRange: `Week ${sIdx * 2 + 1} - ${sIdx * 2 + 2}`,
    title: `Sprint ${sIdx + 1}: ${topic}`,
    description: `Architectural deep dive into ${topic}.`,
    category: 'Systems',
    duration: '15 hrs',
    weeklyProjects: ['Build', 'Extend'].map((verb) => ({
      title: ` ${verb} a ${topic} demo `,
      brief: 'Combine the labs from the week.',
      deliverable: 'Commit the example and its README.',
      successCheck: 'The documented demo succeeds on a clean checkout.',
      url: 'https://example.com/untrusted',
    })),
    dailyTasks: Array.from({ length: 5 }, (_, dIdx) => ({
      id: `d${dIdx + 1}`,
      dayNumber: dIdx + 1,
      dayLabel: `Day ${dIdx + 1}`,
      title: `${topic} Practice ${sIdx + 1}.${dIdx + 1}`,
      learningFocus: `Core specifications and failure patterns for ${topic}.`,
      actionItem: `${actionVerb} a production-ready ${topic} module for case ${dIdx + 1}.`,
      duration: '2.5 hrs',
      isCompleted: false,
    })),
  }));

  return {
    ok: true,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify({ milestones }) }],
          },
        },
      ],
    }),
  };
}

describe('DynamicRoadmapGeneratorService', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('throws BadGatewayException when GEMINI_API_KEY is missing', async () => {
    const service = new DynamicRoadmapGeneratorService(new ConfigService({}));

    await expect(
      service.generateRoadmapForRole({
        currentRole: 'Backend Developer',
        yearsOfExperience: 3,
        currentSkills: ['Node.js'],
        targetRole: 'Cloud Architect',
        bridgeSkills: ['Terraform'],
      }),
    ).rejects.toThrow(BadGatewayException);
  });

  it('makes only 1 Gemini API call when generated roadmap passes deterministic quality checks', async () => {
    const mockFetch = vi.fn().mockResolvedValueOnce(
      createGeminiJsonResponse([
        'Terraform IaC',
        'Kubernetes Scheduling',
        'AWS VPC Networking',
        'CI/CD Pipelines',
        'OpenTelemetry Tracing',
      ]),
    );
    global.fetch = mockFetch as unknown as typeof fetch;

    const service = new DynamicRoadmapGeneratorService(
      new ConfigService({ GEMINI_API_KEY: 'test-gemini-key' }),
    );

    const sprints = await service.generateRoadmapForRole({
      currentRole: 'Backend Developer',
      yearsOfExperience: 3,
      currentSkills: ['Node.js', 'PostgreSQL'],
      targetRole: 'Cloud Architect',
      bridgeSkills: ['Terraform', 'Kubernetes', 'OpenTelemetry'],
      modelId: 'gemini-2.5-flash',
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(sprints).toHaveLength(5);
    expect(sprints[0].dailyTasks).toHaveLength(5);
    expect(sprints[0].weeklyProjects).toHaveLength(2);
    expect(sprints[0].weeklyProjects?.[0]).toEqual({
      title: 'Build a Terraform IaC demo',
      brief: 'Combine the labs from the week.',
      deliverable: 'Commit the example and its README.',
      successCheck: 'The documented demo succeeds on a clean checkout.',
    });
  });

  it('runs 1 targeted quality-repair retry when attempt 1 misses required bridgeSkills', async () => {
    const mockFetch = vi
      .fn()
      // Attempt 1: completely ignores Terraform, Kubernetes, OpenTelemetry -> fails quality gate
      .mockResolvedValueOnce(
        createGeminiJsonResponse([
          'CSS Grid Layouts',
          'HTML Accessibility',
          'DOM Events',
          'Browser Storage',
          'Frontend Bundling',
        ]),
      )
      // Repair attempt: covers all bridgeSkills
      .mockResolvedValueOnce(
        createGeminiJsonResponse([
          'Terraform Modules',
          'Kubernetes Workloads',
          'AWS Networking',
          'OpenTelemetry Instrumentation',
          'Production Capstone',
        ]),
      );
    global.fetch = mockFetch as unknown as typeof fetch;

    const service = new DynamicRoadmapGeneratorService(
      new ConfigService({ GEMINI_API_KEY: 'test-gemini-key' }),
    );

    const sprints = await service.generateRoadmapForRole({
      currentRole: 'Frontend Developer',
      yearsOfExperience: 3,
      currentSkills: ['React', 'CSS'],
      targetRole: 'Cloud Platform Engineer',
      bridgeSkills: ['Terraform', 'Kubernetes', 'OpenTelemetry'],
      modelId: 'gemini-2.5-flash',
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    const secondCallBody = JSON.parse(
      (mockFetch.mock.calls[1][1] as RequestInit).body as string,
    );
    const repairPrompt = secondCallBody.contents[0].parts[0].text as string;
    expect(repairPrompt).toContain('QUALITY REPAIR INSTRUCTIONS');
    expect(repairPrompt).toContain('Terraform');
    expect(repairPrompt).toContain('Kubernetes');
    expect(repairPrompt).toContain('OpenTelemetry');
    expect(sprints[0].title).toContain('Terraform');
  });

  it('returns the highest-scoring candidate if repair retry still has partial coverage', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        createGeminiJsonResponse([
          'Unrelated Topic A',
          'Unrelated Topic B',
          'Unrelated Topic C',
          'Unrelated Topic D',
          'Unrelated Topic E',
        ]),
      )
      .mockResolvedValueOnce(
        createGeminiJsonResponse([
          'Terraform Foundations',
          'Cloud Storage',
          'Networking',
          'Security',
          'Monitoring',
        ]),
      );
    global.fetch = mockFetch as unknown as typeof fetch;

    const service = new DynamicRoadmapGeneratorService(
      new ConfigService({ GEMINI_API_KEY: 'test-gemini-key' }),
    );

    const sprints = await service.generateRoadmapForRole({
      currentRole: 'Backend Developer',
      yearsOfExperience: 2,
      currentSkills: ['Node.js'],
      targetRole: 'Platform Engineer',
      bridgeSkills: ['Terraform', 'Kubernetes', 'Helm'],
      modelId: 'gemini-2.5-flash',
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(sprints[0].title).toContain('Terraform');
  });
});
