import { describe, expect, it } from 'vitest';
import { hydrateTask, saveStep } from './mission-steps.js';

const day = {
  id: 'd1',
  dayNumber: 1,
  dayLabel: 'Day 1',
  title: 'Advanced CIDR Planning & Subnetting',
  learningFocus: 'Compare available address spaces.',
  actionItem: 'Plan two subnets.',
  duration: '4 hrs',
  isCompleted: false,
};
const initial = hydrateTask(day);
const predictionId = 'predict-overlap-v1';
const predicted = saveStep(initial, predictionId, true, ['overlap']);
const parent = saveStep(predicted, 'network', true, ['10.0.0.0/16']);
const ranges = ['10.0.1.0/24', '10.0.2.0/24'];
const subnets = saveStep(parent, 'subnets', true, ranges);

describe('mission steps', () => {
  it('preserves legacy completion without inventing saved ranges', () => {
    const task = hydrateTask({ ...day, isCompleted: true });
    expect(task.steps.every((step) => step.complete && !step.values)).toBe(true);
  });

  it('uses the learning focus and lab for other missions', () => {
    const task = hydrateTask({ ...day, title: 'Leader election' });
    expect(task.steps.map((s) => s.instruction)).toEqual([day.learningFocus, day.actionItem]);
    expect(saveStep(task, 'lab', true).isCompleted).toBe(false);
  });

  it('records an incorrect attempt, unlocks repair on success, and preserves the first timestamp', () => {
    expect(() => saveStep(initial, 'network', true, ['10.0.0.0/16'])).toThrow(/prediction first/);
    expect(() => saveStep(initial, predictionId, true, ['10.0.0.0/16'])).toThrow(/Choose/);
    const wrong = saveStep(initial, predictionId, true, ['separate']);
    expect(wrong.steps[0]).toMatchObject({
      complete: false,
      values: ['separate'],
      firstAttemptAt: expect.any(String),
    });
    const correct = saveStep(wrong, predictionId, true, ['overlap']);
    expect(correct.steps[0]).toMatchObject({
      complete: true,
      firstAttemptAt: wrong.steps[0].firstAttemptAt,
    });
    expect(saveStep(correct, predictionId, true, ['separate'])).toEqual(correct);
    expect(hydrateTask({ ...day, steps: initial.steps.slice(1) }).steps).toEqual(
      initial.steps.slice(1),
    );
  });

  it.each(['10.0.0.4/16', '10.0.0.0/28', '300.0.0.0/16', 'invalid'])(
    'rejects invalid parent %s',
    (cidr) => {
      expect(() => saveStep(predicted, 'network', true, [cidr])).toThrow();
    },
  );

  it('enforces order, containment, and non-overlap', () => {
    expect(() => saveStep(predicted, 'subnets', true, ranges)).toThrow(/first/);
    expect(() => saveStep(parent, 'transfer-v1', true, ['10.4.0.128/26'])).toThrow(/before/);
    const overlap = saveStep(parent, 'subnets', true, ['10.0.0.0/24', '10.0.0.0/25']);
    expect(overlap.steps.find((step) => step.id === 'subnets')).toMatchObject({
      complete: false,
      feedback: expect.stringContaining('overlap'),
      firstAttemptAt: expect.any(String),
    });
    const outside = saveStep(parent, 'subnets', true, ['10.1.0.0/24', ranges[1]]);
    expect(outside.steps.find((step) => step.id === 'subnets')?.feedback).toContain('inside');
  });

  it('preserves saved work on repeat and invalidates dependent steps after an edit', () => {
    const wrong = saveStep(subnets, 'transfer-v1', true, ['10.4.0.0/26']);
    expect(wrong.steps.at(-1)).toMatchObject({
      complete: false,
      feedback: expect.stringContaining('overlaps'),
    });
    const finished = saveStep(wrong, 'transfer-v1', true, ['10.4.0.128/26']);
    expect(finished.steps.at(-1)).toMatchObject({ independent: true, complete: true });
    expect(finished.isCompleted).toBe(true);
    expect(saveStep(finished, 'subnets', true, ranges)).toEqual(finished);
    expect(hydrateTask(JSON.parse(JSON.stringify(finished)))).toEqual(finished);
    const edited = saveStep(finished, 'network', true, ['10.1.0.0/16']);
    expect(edited.steps.map((s) => s.complete)).toEqual([true, true, false, false]);
    expect(edited.steps[2].values).toEqual([]);
    expect(edited.completedAt).toBeNull();
    expect(() => saveStep(edited, 'unrelated', true)).toThrow(/not found/);
  });

  it('selects a more advanced reviewed variant for learners with networking skills', () => {
    expect(hydrateTask(day, ['AWS VPC']).steps.at(-1)?.scenario?.prefix).toBe(27);
    expect(hydrateTask(day).steps.at(-1)?.scenario?.prefix).toBe(26);
  });

  it('chooses a reviewed JavaScript exercise using the learner’s existing skills', () => {
    const task = { ...day, title: 'JavaScript promises' };
    const prediction = hydrateTask(task);
    const wrong = saveStep(prediction, 'predict-output-v1', true, ['abc']);
    expect(wrong.isCompleted).toBe(false);
    expect(wrong.steps[0].firstAttemptAt).toBeTruthy();
    expect(saveStep(wrong, 'predict-output-v1', true, ['acb']).isCompleted).toBe(true);
    const repair = hydrateTask(task, ['JavaScript']);
    expect(saveStep(repair, 'repair-empty-v1', true, ['pending']).isCompleted).toBe(true);
  });

  it('assesses the selected trade-off against the stated freshness and latency constraints', () => {
    const task = hydrateTask({ ...day, title: 'Database caching' });
    expect(saveStep(task, 'cache-tradeoff-v1', true, ['ttl']).isCompleted).toBe(false);
    expect(saveStep(task, 'cache-tradeoff-v1', true, ['measure']).isCompleted).toBe(true);
  });
});
