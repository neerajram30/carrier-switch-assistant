'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { getAuthHeaders } from '@/lib/auth-headers';
import styles from './missions.module.css';

type Practice = {
  today: string;
  count: number;
  goalDays: number;
  nextGoalDays: number;
  weeklyStreak: number;
  days: { date: string; missions: string[] }[];
  achievements: string[];
};

export function PracticeSummary() {
  const { data, status } = useSession();
  const pathname = usePathname();
  const userId = data?.user?.id;
  const token = data?.user?.apiToken;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ userId: string; practice: Practice }>();
  const [selected, setSelected] = useState<string>();
  const goalKey = `csa:practice-goal:${userId}`;
  const visible = pathname === '/' || pathname === '/track';
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener('csa:practice-saved', refresh);
    return () => window.removeEventListener('csa:practice-saved', refresh);
  }, []);
  useEffect(() => {
    if (status !== 'authenticated' || !userId || !visible) return;
    const controller = new AbortController();
    let goalHistory = '';
    try {
      goalHistory = localStorage.getItem(goalKey) ?? goalHistory;
    } catch {
      /* default goal */
    }
    const query = new URLSearchParams({
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      goalHistory,
    });
    const api = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');
    void fetch(`${api}/api/v1/roadmap/practice?${query}`, {
      headers: getAuthHeaders(userId, token),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.ok) {
          const practice: Practice = await response.json();
          if (!controller.signal.aborted) setResult({ userId, practice });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [status, userId, token, visible, revision, goalKey]);
  if (!visible || !result || result.userId !== userId) return null;
  const { practice } = result;
  const selectedDay = practice.days.find((day) => day.date === selected);
  return (
    <section className={styles.practiceSummary} aria-label="Weekly practice">
      <p>
        <strong>
          {practice.count} of {practice.goalDays} practice days
        </strong>{' '}
        this week
        {practice.weeklyStreak > 0 && ` · ${practice.weeklyStreak}-week streak`}
      </p>
      <div className={styles.practiceDays}>
        {practice.days.map((day, index) => (
          <button
            key={day.date}
            type="button"
            aria-pressed={selected === day.date}
            aria-label={`${day.date}: ${day.missions.length ? 'Practiced' : 'No practice'}`}
            data-practiced={day.missions.length > 0}
            data-today={day.date === practice.today}
            onClick={() => setSelected(day.date)}
          >
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}
          </button>
        ))}
      </div>
      {selectedDay && <p>{selectedDay.missions.join(', ') || 'No attempts saved for this day.'}</p>}
      {practice.achievements.length > 0 && (
        <p>Skill demonstrated · {practice.achievements.join(', ')}</p>
      )}
      <label>
        Next week’s goal{' '}
        <select
          value={practice.nextGoalDays}
          onChange={(event) => {
            try {
              const nextWeek = new Date(Date.parse(practice.days[0].date) + 7 * 86_400_000)
                .toISOString().slice(0, 10);
              const existing = (localStorage.getItem(goalKey) ?? '').split(',')
                .filter((value) => value && !value.startsWith(nextWeek));
              localStorage.setItem(goalKey, [...existing.slice(-155), `${nextWeek}:${event.target.value}`].join(','));
            } catch {
              return;
            }
            setRevision((value) => value + 1);
          }}
        >
          {Array.from({ length: 7 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} days
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
