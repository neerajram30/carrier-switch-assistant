import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DailyTaskTemplate } from './dynamic-roadmap-generator.service.js';

export interface MissionStep {
  id: string;
  title: string;
  instruction: string;
  complete: boolean;
  values?: string[];
  firstAttemptAt?: string;
  practiceAt?: string[];
  feedback?: string;
  independent?: boolean;
  scenario?: { vpc: string; occupied: string[]; prefix: number };
  choices?: { label: string; value: string }[];
}

export interface MissionTask extends DailyTaskTemplate {
  steps: MissionStep[];
}

export function hydrateTask(
  task: DailyTaskTemplate & { steps?: MissionStep[] },
  profileSkills: string[] = [],
): MissionTask {
  if (task.steps?.length) {
    return {
      ...task,
      steps: withTransfer(task.steps, task.isCompleted, profileSkills, task.title),
    };
  }
  const javascript = /\b(event loop|promises?|async\/await|microtasks?)\b/i.test(task.title);
  if (!task.isCompleted && javascript) {
    const repair = profileSkills.some((skill) => /javascript|typescript/i.test(skill));
    return { ...task, steps: [javascriptChallenge(repair)] };
  }
  if (!task.isCompleted && /\b(caching|cache strategy|cache invalidation)\b/i.test(task.title)) {
    return { ...task, steps: [{
      id: 'cache-tradeoff-v1', title: 'Choose a cache strategy', complete: false,
      instruction: 'Orders must show updates immediately. The existing database query is within the response-time target. What is the best first move?',
      choices: [
        { label: 'Cache every response for ten minutes.', value: 'ttl' },
        { label: 'Keep the direct query and measure when it becomes a bottleneck.', value: 'measure' },
        { label: 'Cache responses until the server restarts.', value: 'forever' },
      ],
    }] };
  }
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
    steps: withTransfer(
      definitions.map(([id, title, instruction]) => ({
        id,
        title,
        instruction,
        complete: task.isCompleted,
      })),
      task.isCompleted,
      profileSkills,
      task.title,
    ),
  };
}

function javascriptChallenge(repair: boolean): MissionStep {
  return repair
    ? {
        id: 'repair-empty-v1',
        title: 'Repair the empty result state',
        complete: false,
        instruction:
          'A search component always returns “Loading…” when its results array is empty. The request has already finished. Which condition should decide when to show Loading?',
        choices: [
          { label: 'results.length === 0', value: 'empty' },
          { label: 'requestPending === true', value: 'pending' },
          { label: 'Boolean(results)', value: 'array' },
        ],
      }
    : {
        id: 'predict-output-v1',
        title: 'Predict the JavaScript output',
        complete: false,
        instruction:
          'console.log("A"); Promise.resolve().then(() => console.log("B")); console.log("C");',
        choices: [
          { label: 'A, B, C', value: 'abc' },
          { label: 'B, A, C', value: 'bac' },
          { label: 'A, C, B', value: 'acb' },
        ],
      };
}

function withTransfer(
  steps: MissionStep[],
  completed: boolean,
  skills: string[],
  title: string,
): MissionStep[] {
  if (
    completed ||
    !steps.some((step) => step.id === 'predict-overlap-v1') ||
    steps.some((step) => step.id === 'transfer-v1')
  )
    return steps;
  const advanced = skills.some((skill) => /\b(cidr|subnet|vpc|networking)\b/i.test(skill));
  const octet = skills.length
    ? [...title].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 256, 0)
    : 0;
  const base = advanced ? `172.20.${octet}` : `10.4.${octet}`;
  const scenario = advanced
    ? { vpc: `${base}.0/24`, occupied: [`${base}.0/25`, `${base}.128/26`], prefix: 27 }
    : { vpc: `${base}.0/24`, occupied: [`${base}.0/26`, `${base}.64/26`], prefix: 26 };
  const transfer: MissionStep = {
    id: 'transfer-v1',
    title: 'Make room for a third team',
    instruction: `This network is different. In ${scenario.vpc}, teams already use ${scenario.occupied.join(' and ')}. Allocate one /${scenario.prefix} subnet for a third team.`,
    scenario,
    complete: false,
  };
  return [...steps.filter((step) => step.id !== 'review'), transfer];
}

function practice(
  step: MissionStep,
  now: string,
): Pick<MissionStep, 'firstAttemptAt' | 'practiceAt'> {
  const minute = now.slice(0, 16);
  const prior = step.practiceAt ?? (step.firstAttemptAt ? [step.firstAttemptAt] : []);
  return {
    firstAttemptAt: step.firstAttemptAt ?? now,
    practiceAt: prior.at(-1)?.startsWith(minute) ? prior : [...prior.slice(-1007), now],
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
  const now = new Date().toISOString();
  if (id === 'predict-output-v1' || id === 'repair-empty-v1' || id === 'cache-tradeoff-v1') {
    if (
      !complete ||
      values.length !== 1 ||
      !step.choices?.some((choice) => choice.value === values[0])
    ) {
      throw new BadRequestException('Choose one of the listed answers.');
    }
    if (step.complete) return task;
    const outcomes = {
      'predict-output-v1': ['acb', 'A and C are synchronous. The promise callback runs after the current script, so B appears last.'],
      'repair-empty-v1': ['pending', 'A completed request can return an empty array. Only a pending request should show Loading.'],
      'cache-tradeoff-v1': ['measure', 'Caching could return stale orders, and the query already meets the latency target. Revisit caching once measurement shows a bottleneck and you have a reliable way to invalidate stale responses.'],
    };
    const [expected, feedback] = outcomes[id];
    const solved = values[0] === expected;
    return {
      ...task,
      isCompleted: solved,
      completedAt: solved ? now : null,
      steps: [{ ...step, ...practice(step, now), values, feedback, complete: solved }],
    };
  }
  if (id === 'predict-overlap-v1') {
    if (!complete || values.length !== 1 || !['overlap', 'separate'].includes(values[0])) {
      throw new BadRequestException('Choose whether the two ranges overlap.');
    }
    if (step.complete) return task;
    return {
      ...task,
      steps: task.steps.map((item) =>
        item === step
          ? {
              ...step,
              complete: values[0] === 'overlap',
              values,
              ...practice(step, now),
            }
          : item,
      ),
    };
  }
  if (complete && prediction && !prediction.complete) {
    throw new BadRequestException('Solve the address prediction first.');
  }
  if (id === 'transfer-v1') {
    if (!complete || values.length !== 1 || !step.scenario) {
      throw new BadRequestException('Enter the third subnet.');
    }
    if (!task.steps.find((item) => item.id === 'subnets')?.complete) {
      throw new BadRequestException('Save the first network before trying this challenge.');
    }
    if (step.complete) return task;
    const proposed = block(values[0]);
    const parent = block(step.scenario.vpc);
    const collision = step.scenario.occupied.find((cidr) => {
      const taken = block(cidr);
      return proposed.start <= taken.end && taken.start <= proposed.end;
    });
    const feedback =
      proposed.prefix !== step.scenario.prefix
        ? `Use a /${step.scenario.prefix} subnet.`
        : proposed.start < parent.start || proposed.end > parent.end
          ? 'Keep the subnet inside the VPC.'
          : collision
            ? `Your range overlaps ${collision}.`
            : undefined;
    const steps = task.steps.map((item) =>
      item === step
        ? {
            ...step,
            ...practice(step, now),
            values,
            feedback,
            complete: !feedback,
            independent: !feedback,
          }
        : item,
    );
    const done = steps.every((item) => item.complete);
    return { ...task, steps, isCompleted: done, completedAt: done ? now : null };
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
    const outside = ranges.some((r) => r.start < vpc.start || r.end > vpc.end);
    const overlap = ranges[0].start <= ranges[1].end && ranges[1].start <= ranges[0].end;
    if (outside || overlap) {
      const feedback = outside
        ? 'Both subnets must fit inside the VPC.'
        : 'The subnet ranges overlap.';
      if (!prediction) throw new BadRequestException(feedback);
      return {
        ...task,
        steps: task.steps.map((item) =>
          item === step ? { ...item, ...practice(item, now), feedback } : item,
        ),
      };
    }
  }
  if (
    id === 'review' &&
    complete &&
    !task.steps.find((s) => s.id === 'subnets' && s.complete)?.values?.length
  ) {
    throw new BadRequestException('Save both subnets before reviewing your plan.');
  }
  const changed = complete !== step.complete || values.join() !== (step.values ?? []).join();
  const index = task.steps.indexOf(step);
  const steps = task.steps.map((item, i) => {
    if (i === index)
      return {
        ...item,
        complete,
        values,
        feedback: undefined,
        ...(prediction && complete && (id === 'network' || id === 'subnets')
          ? practice(item, now)
          : {}),
      };
    if (changed && (id === 'network' || id === 'subnets') && i > index)
      return { ...item, complete: false, values: [], feedback: undefined, independent: undefined };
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
