import { describe, expect, it } from 'vitest';
import type { MilestoneSprintTemplate } from './dynamic-roadmap-generator.service.js';
import { evaluateRoadmapQuality } from './roadmap-quality.evaluator.js';

function buildValidRoadmap(overrides?: Partial<{
  topics: string[];
  actionPrefix: string;
}>): MilestoneSprintTemplate[] {
  const topics = overrides?.topics ?? [
    'Terraform State & Modules',
    'AWS VPC & Transit Gateways',
    'Kubernetes Pod Scheduling',
    'CI/CD GitHub Actions Pipelines',
    'Observability with OpenTelemetry',
  ];
  const actionPrefix = overrides?.actionPrefix ?? 'Build and deploy';

  return topics.map((topic, sIdx) => ({
    weekRange: `Week ${sIdx * 2 + 1} - ${sIdx * 2 + 2}`,
    title: `Sprint ${sIdx + 1}: ${topic}`,
    description: `Deep architecture trade-offs for ${topic}.`,
    category: 'Cloud',
    duration: '15 hrs',
    dailyTasks: Array.from({ length: 5 }, (_, dIdx) => ({
      id: `d${dIdx + 1}`,
      dayNumber: dIdx + 1,
      dayLabel: `Day ${dIdx + 1}`,
      title: `${topic} Lab ${sIdx + 1}.${dIdx + 1}`,
      learningFocus: `Production patterns and failure modes for ${topic} step ${dIdx + 1}.`,
      actionItem: `${actionPrefix} a working ${topic} configuration for scenario ${dIdx + 1}.`,
      duration: '2.5 hrs',
      isCompleted: false,
    })),
  }));
}

describe('evaluateRoadmapQuality', () => {
  it('passes with high score when all 5 sprints, 25 unique actionable tasks, and bridgeSkills are covered', () => {
    const sprints = buildValidRoadmap();

    const report = evaluateRoadmapQuality(sprints, {
      targetRole: 'Cloud Platform Engineer',
      bridgeSkills: ['Terraform', 'Kubernetes', 'CI/CD', 'OpenTelemetry'],
      currentSkills: ['TypeScript', 'React'],
    });

    expect(report.passed).toBe(true);
    expect(report.score).toBeGreaterThanOrEqual(95);
    expect(report.sprintCount).toBe(5);
    expect(report.totalTasks).toBe(25);
    expect(report.bridgeSkillCoverage).toBe(1);
    expect(report.missingBridgeSkills).toEqual([]);
    expect(report.actionableRatio).toBe(1);
    expect(report.placeholderTaskCount).toBe(0);
    expect(report.duplicateTitles).toEqual([]);
    expect(report.issues).toEqual([]);
  });

  it('uses word boundaries for short skills so "Go" does not match "Google"', () => {
    const sprints = buildValidRoadmap({
      topics: [
        'Google Cloud IAM',
        'Google Pub/Sub Messaging',
        'Google BigQuery Partitioning',
        'Kubernetes Ingress',
        'Terraform Modules',
      ],
    });

    const report = evaluateRoadmapQuality(sprints, {
      targetRole: 'Backend Go Engineer',
      bridgeSkills: ['Go', 'Kubernetes'],
      currentSkills: ['Node.js'],
    });

    expect(report.coveredBridgeSkills).toEqual(['Kubernetes']);
    expect(report.missingBridgeSkills).toEqual(['Go']);
    expect(report.bridgeSkillCoverage).toBe(0.5);
    expect(report.passed).toBe(false);
    expect(report.issues.some((i) => /Low bridge-skill coverage/i.test(i))).toBe(
      true,
    );
  });

  it('matches multi-word bridge skills across task text', () => {
    const sprints = buildValidRoadmap({
      topics: [
        'Configure AWS VPC Peering & Networking',
        'Distributed Caching',
        'Kubernetes Autoscaling',
        'CI/CD Security Gates',
        'Capstone Architecture',
      ],
    });

    const report = evaluateRoadmapQuality(sprints, {
      targetRole: 'Cloud Architect',
      bridgeSkills: ['AWS VPC Networking', 'Kubernetes'],
      currentSkills: [],
    });

    expect(report.coveredBridgeSkills).toEqual([
      'AWS VPC Networking',
      'Kubernetes',
    ]);
    expect(report.bridgeSkillCoverage).toBe(1);
  });

  it('fails quality gate when too many tasks use generic placeholders or duplicate titles', () => {
    const sprints = buildValidRoadmap();
    for (let d = 0; d < 5; d++) {
      sprints[0].dailyTasks[d] = {
        id: `d${d + 1}`,
        dayNumber: d + 1,
        dayLabel: `Day ${d + 1}`,
        title: `Day ${d + 1} Deep Dive`,
        learningFocus: 'Short',
        actionItem: 'Complete hands-on engineering lab challenge.',
        duration: '2 hrs',
        isCompleted: false,
      };
      sprints[1].dailyTasks[d].title = 'Repeated Architecture Topic';
    }

    const report = evaluateRoadmapQuality(sprints, {
      targetRole: 'Cloud Engineer',
      bridgeSkills: ['Terraform'],
    });

    expect(report.passed).toBe(false);
    expect(report.placeholderTaskCount).toBe(5);
    expect(report.duplicateTitles.length).toBe(4);
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/placeholder or missing fields/i),
        expect.stringMatching(/duplicate daily task title/i),
      ]),
    );
  });

  it('fails quality gate when action items are passive instead of hands-on', () => {
    const sprints = buildValidRoadmap({
      actionPrefix: 'Read articles about',
    });

    const report = evaluateRoadmapQuality(sprints, {
      targetRole: 'Platform Engineer',
      bridgeSkills: ['Terraform', 'Kubernetes'],
    });

    expect(report.passed).toBe(false);
    expect(report.actionableRatio).toBe(0);
    expect(
      report.issues.some((i) => /concrete hands-on action items/i.test(i)),
    ).toBe(true);
  });

  it('flags introductory tasks in Sprints 1-2 that repeat existing verified skills', () => {
    const sprints = buildValidRoadmap();
    sprints[0].dailyTasks[0].title = 'Introduction to React Fundamentals';
    sprints[0].dailyTasks[0].learningFocus =
      'Review React components, state, and JSX basics.';

    const report = evaluateRoadmapQuality(sprints, {
      targetRole: 'Full-Stack Architect',
      bridgeSkills: ['Terraform', 'Kubernetes', 'OpenTelemetry'],
      currentSkills: ['React', 'TypeScript'],
    });

    expect(report.redundantIntroTasks).toHaveLength(1);
    expect(report.redundantIntroTasks[0]).toMatch(/React/i);
    expect(report.warnings.some((w) => /intro-level overlap/i.test(w))).toBe(
      true,
    );
  });
});
