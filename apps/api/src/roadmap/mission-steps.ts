import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DailyTaskTemplate } from './dynamic-roadmap-generator.service.js';

export interface MissionStep {
  id: string;
  title: string;
  instruction: string;
  complete: boolean;
  values?: string[];
  firstAttemptAt?: string;
}

export interface MissionTask extends DailyTaskTemplate {
  steps: MissionStep[];
}

export function hydrateTask(task: DailyTaskTemplate & { steps?: MissionStep[] }): MissionTask {
  if (task.steps?.length) return { ...task, steps: task.steps };
  const network =
    /\b(cidr|subnetting|subnet planning)\b/i.test(task.title) && !/ipv6/i.test(task.title);
  const definitions = network
    ? [
        [
          'network',
          'Choose the VPC address range',
          'Choose an aligned IPv4 CIDR block between /16 and /27 that leaves room for two subnets.',
        ],
        [
          'subnets',
          'Define two subnet ranges',
          'Enter two distinct subnet CIDRs within your saved VPC range.',
        ],
        [
          'review',
          'Check the network plan',
          'Review the two ranges on your blueprint and explain how you would use each subnet.',
        ],
      ]
    : [
        ['concept', 'Concepts & Theory', task.learningFocus],
        ['lab', 'Hands-on Lab Exercise', task.actionItem],
      ].filter(([, , instruction]) => instruction);
  if (!definitions.length) definitions.push(['lab', 'Complete the exercise', task.title]);
  if (network && !task.isCompleted) {
    definitions.unshift([
      'predict-overlap-v1',
      'Predict the address collision',
      'Team A uses 10.0.1.0/24. Team B proposes 10.0.1.128/25. Can both teams use those ranges without sharing addresses?',
    ]);
  }
  return {
    ...task,
    steps: definitions.map(([id, title, instruction]) => ({
      id,
      title,
      instruction,
      complete: task.isCompleted,
    })),
  };
}

function block(value: string) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(value);
  if (!match) throw new BadRequestException('Enter an IPv4 CIDR such as 10.0.0.0/16.');
  const parts = match.slice(1, 5).map(Number);
  const prefix = Number(match[5]);
  const start = parts.reduce((sum, octet) => sum * 256 + octet, 0);
  const size = 2 ** (32 - prefix);
  if (
    parts.some((n, i) => n > 255 || String(n) !== match[i + 1]) ||
    prefix < 16 ||
    prefix > 28 ||
    start % size !== 0
  ) {
    throw new BadRequestException('Use an aligned network address with a prefix from /16 to /28.');
  }
  return { start, end: start + size - 1, prefix };
}

export function saveStep(
  task: MissionTask,
  id: string,
  complete: boolean,
  values: string[] = [],
): MissionTask {
  const step = task.steps.find((item) => item.id === id);
  if (!step) throw new NotFoundException('Mission step not found.');
  const prediction = task.steps.find((item) => item.id === 'predict-overlap-v1');
  if (id === 'predict-overlap-v1') {
    if (!complete || values.length !== 1 || !['overlap', 'separate'].includes(values[0])) {
      throw new BadRequestException('Choose whether the two ranges overlap.');
    }
    if (step.complete) return task;
    return {
      ...task,
      steps: task.steps.map((item) => item === step ? {
        ...step,
        complete: values[0] === 'overlap',
        values,
        firstAttemptAt: step.firstAttemptAt ?? new Date().toISOString(),
      } : item),
    };
  }
  if (complete && prediction && !prediction.complete) {
    throw new BadRequestException('Solve the address prediction first.');
  }
  const fieldCount = id === 'network' ? 1 : id === 'subnets' ? 2 : 0;
  const expected = complete ? fieldCount : 0;
  if (values.length !== expected)
    throw new BadRequestException('Supply the required number of CIDR ranges.');
  const ranges = values.map(block);
  if (id === 'network' && ranges[0]?.prefix === 28) {
    throw new BadRequestException('Choose a VPC range large enough for two /28 subnets.');
  }
  if (id === 'subnets' && complete) {
    const parent = task.steps.find((s) => s.id === 'network' && s.complete)?.values?.[0];
    if (!parent) throw new BadRequestException('Save the VPC range first.');
    const vpc = block(parent);
    if (ranges.some((r) => r.start < vpc.start || r.end > vpc.end))
      throw new BadRequestException('Both subnets must fit inside the VPC.');
    if (ranges[0].start <= ranges[1].end && ranges[1].start <= ranges[0].end)
      throw new BadRequestException('The subnet ranges overlap.');
  }
  if (id === 'review' && complete && !task.steps.find((s) => s.id === 'subnets' && s.complete)?.values?.length) {
    throw new BadRequestException('Save both subnets before reviewing your plan.');
  }
  const changed = complete !== step.complete || values.join() !== (step.values ?? []).join();
  const index = task.steps.indexOf(step);
  const steps = task.steps.map((item, i) => {
    if (i === index) return { ...item, complete, values };
    if (changed && (id === 'network' || id === 'subnets') && i > index)
      return { ...item, complete: false, values: [] };
    return item;
  });
  const done = steps.every((s) => s.complete);
  return {
    ...task,
    steps,
    isCompleted: done,
    completedAt: done ? (task.completedAt ?? new Date().toISOString()) : null,
  };
}
