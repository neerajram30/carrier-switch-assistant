import type { MissionTask } from './mission-steps.js';

const dayMs = 86_400_000;

export function summarizePractice(
  tasks: MissionTask[],
  timeZone = 'UTC',
  goal = '3',
  now = new Date(),
  goalHistory = '',
) {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short' });
  } catch {
    formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', dateStyle: 'short' });
  }
  const localDate = (value: Date) => formatter.format(value);
  const today = Date.parse(localDate(now) + 'T00:00:00Z');
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  const defaultGoal = /^[1-7]$/.test(goal) ? Number(goal) : 3;
  const changes = (typeof goalHistory === 'string' ? goalHistory.slice(0, 2048) : '')
    .split(',').filter((value) => /^\d{4}-\d{2}-\d{2}:[1-7]$/.test(value)).sort().reverse();
  const goalFor = (weekStart: string) =>
    Number(changes.find((value) => value.slice(0, 10) <= weekStart)?.slice(-1) ?? defaultGoal);
  const practiced = new Map<string, Set<string>>();
  for (const task of tasks) {
    for (const step of task.steps) {
      const timestamps = step.practiceAt ?? (step.firstAttemptAt ? [step.firstAttemptAt] : []);
      for (const stamp of timestamps) {
        const date = localDate(new Date(stamp));
        const titles = practiced.get(date) ?? new Set<string>();
        titles.add(task.title);
        practiced.set(date, titles);
      }
    }
  }
  const week = (offset: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today + (i - weekday - offset * 7) * dayMs).toISOString().slice(0, 10);
      return { date, missions: Array.from(practiced.get(date) ?? []) };
    });
  const days = week(0);
  const count = days.filter((day) => day.missions.length).length;
  const goalDays = goalFor(days[0].date);
  const previousWeeks = practiced.size;
  let weeklyStreak = count >= goalDays ? 1 : 0;
  for (let offset = 1; offset <= previousWeeks; offset++) {
    const previous = week(offset);
    if (previous.filter((day) => day.missions.length).length < goalFor(previous[0].date)) break;
    weeklyStreak++;
  }
  return {
    today: localDate(now),
    count,
    days,
    weeklyStreak,
    goalDays,
    nextGoalDays: goalFor(new Date(today + (7 - weekday) * dayMs).toISOString().slice(0, 10)),
    achievements: tasks.some((task) => task.steps.some((step) => step.independent))
      ? ['Allocate a non-overlapping IPv4 subnet']
      : [],
  };
}
