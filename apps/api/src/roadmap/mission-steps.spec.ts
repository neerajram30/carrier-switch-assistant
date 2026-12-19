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
const parent = saveStep(initial, 'network', true, ['10.0.0.0/16']);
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

  it.each(['10.0.0.4/16', '10.0.0.0/28', '300.0.0.0/16', 'invalid'])(
    'rejects invalid parent %s',
    (cidr) => {
      expect(() => saveStep(initial, 'network', true, [cidr])).toThrow();
    },
  );

  it('enforces order, containment, and non-overlap', () => {
    expect(() => saveStep(initial, 'subnets', true, ranges)).toThrow(/first/);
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
    expect(edited.steps.map((s) => s.complete)).toEqual([true, false, false]);
    expect(edited.steps[1].values).toEqual([]);
    expect(edited.completedAt).toBeNull();
    expect(() => saveStep(edited, 'unrelated', true)).toThrow(/not found/);
  });
});
