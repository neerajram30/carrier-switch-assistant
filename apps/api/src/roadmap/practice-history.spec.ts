import { describe, expect, it } from 'vitest';
import { type MissionTask } from './mission-steps.js';
import { summarizePractice } from './practice-history.js';

const mission: MissionTask = {
  id: 'd1',
  dayNumber: 1,
  dayLabel: 'Day 1',
  title: 'Plan a network',
  learningFocus: '',
  actionItem: '',
  duration: '5 min',
  isCompleted: false,
  steps: [
    {
      id: 'prediction',
      title: 'Predict',
      instruction: '',
      complete: false,
      practiceAt: ['2026-12-13T19:00:00Z', '2026-12-14T10:00:00Z', '2026-12-15T20:00:00Z'],
    },
  ],
};

describe('practice history', () => {
  it('applies scheduled goals from their effective week', () => {
    const result = summarizePractice([mission], 'Asia/Kolkata', '3',
      new Date('2026-12-16T14:00:00Z'), '2026-12-14:2,2026-12-21:4');
    expect(result).toMatchObject({ count: 2, goalDays: 2, nextGoalDays: 4, weeklyStreak: 1 });
  });
  it('credits unsuccessful attempts and deduplicates across missions by local day', () => {
    const result = summarizePractice(
      [mission, { ...mission, title: 'Plan another network' }],
      'Asia/Kolkata',
      '2',
      new Date('2026-12-16T14:00:00Z'),
    );
    expect(result.count).toBe(2);
    expect(result.days[0]).toEqual({
      date: '2026-12-14',
      missions: ['Plan a network', 'Plan another network'],
    });
    expect(result.weeklyStreak).toBe(1);
  });

  it('falls back to UTC and the default goal for invalid settings', () => {
    const result = summarizePractice(
      [],
      'Invalid/TimeZone',
      '18',
      new Date('2026-12-16T20:00:00Z'),
    );
    expect(result).toMatchObject({ today: '2026-12-16', count: 0, goalDays: 3, weeklyStreak: 0 });
  });
});
