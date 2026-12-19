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
    expect(wrong.steps[0]).toMatchObject({ complete: false, values: ['separate'], firstAttemptAt: expect.any(String) });
    const correct = saveStep(wrong, predictionId, true, ['overlap']);
    expect(correct.steps[0]).toMatchObject({ complete: true, firstAttemptAt: wrong.steps[0].firstAttemptAt });
    expect(saveStep(correct, predictionId, true, ['separate'])).toEqual(correct);
    expect(hydrateTask({ ...day, steps: initial.steps.slice(1) }).steps).toEqual(initial.steps.slice(1));
  });

  it.each(['10.0.0.4/16', '10.0.0.0/28', '300.0.0.0/16', 'invalid'])(
    'rejects invalid parent %s',
    (cidr) => {
      expect(() => saveStep(predicted, 'network', true, [cidr])).toThrow();
    },
  );

  it('enforces order, containment, and non-overlap', () => {
    expect(() => saveStep(predicted, 'subnets', true, ranges)).toThrow(/first/);
    expect(() => saveStep(parent, 'review', true)).toThrow(/before/);
    expect(() => saveStep(parent, 'subnets', true, ['10.0.0.0/24', '10.0.0.0/25'])).toThrow(
      /overlap/,
    );
    expect(() => saveStep(parent, 'subnets', true, ['10.1.0.0/24', ranges[1]])).toThrow(/inside/);
  });

  it('preserves saved work on repeat and invalidates dependent steps after an edit', () => {
    const finished = saveStep(subnets, 'review', true);
    expect(finished.isCompleted).toBe(true);
    expect(saveStep(finished, 'subnets', true, ranges)).toEqual(finished);
    expect(hydrateTask(JSON.parse(JSON.stringify(finished)))).toEqual(finished);
    const edited = saveStep(finished, 'network', true, ['10.1.0.0/16']);
    expect(edited.steps.map((s) => s.complete)).toEqual([true, true, false, false]);
    expect(edited.steps[2].values).toEqual([]);
    expect(edited.completedAt).toBeNull();
    expect(() => saveStep(edited, 'unrelated', true)).toThrow(/not found/);
  });
});
