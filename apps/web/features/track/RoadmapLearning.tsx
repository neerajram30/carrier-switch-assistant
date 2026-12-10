import { useId } from 'react';
import { ExternalLink } from 'lucide-react';
import type { DailyTask } from './TrackRoadmapPage';
import { getTaskTutorials } from './learning-resources';

export interface WeeklyProject {
  title: string;
  brief: string;
  deliverable: string;
  successCheck: string;
}

export function TaskTutorials({
  title,
  learningFocus,
}: Pick<DailyTask, 'title' | 'learningFocus'>) {
  const tutorials = getTaskTutorials(title, learningFocus);

  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
      <span className="font-semibold text-[var(--color-frost)]">Quick tutorials</span>
      {tutorials.map(({ label, href }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-sm text-[var(--color-periwinkle-glow)] underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          {label}
          <ExternalLink size={12} aria-hidden="true" className="shrink-0" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ))}
    </div>
  );
}

function projectFromTasks(tasks: DailyTask[]): WeeklyProject | null {
  const anchor = tasks.at(-1);
  if (!anchor) return null;

  const topics = tasks.map(({ title }) => title).join('; ');
  return {
    title: `${anchor.title} demo`,
    brief: `Combine these labs into one small demo: ${topics}.`,
    deliverable: `${anchor.actionItem} Include a README with the setup and what each lab contributed.`,
    successCheck: 'Record the expected and actual result for one normal case and one edge case.',
  };
}

export function WeeklyMiniProjects({
  startWeek,
  projects,
  tasks,
}: {
  startWeek: number;
  projects?: WeeklyProject[];
  tasks: DailyTask[];
}) {
  const heading = useId();
  const split = Math.ceil(tasks.length / 2);
  const weeklyProjects = projects?.length === 2
    ? projects
    : [projectFromTasks(tasks.slice(0, split)), projectFromTasks(tasks.slice(split))];

  if (!weeklyProjects.some(Boolean)) return null;

  return (
    <section aria-labelledby={heading} className="flex flex-col gap-2">
      <h3 id={heading} className="text-sm font-semibold text-[var(--color-frost)]">
        Weekly mini-projects
      </h3>
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        {weeklyProjects.map((project, index) => project && (
          <article
            key={startWeek + index}
            className="min-w-0 rounded-lg border border-[var(--color-gunmetal)] bg-[var(--color-carbon-surface)] p-3 text-sm break-words text-[var(--color-frost)]"
          >
            <p className="text-xs font-semibold text-[var(--color-periwinkle-glow)]">
              Week {startWeek + index}
            </p>
            <h4 className="mt-1 font-semibold text-white">{project.title}</h4>
            <p className="mt-2">{project.brief}</p>
            <dl className="mt-3 space-y-2 text-xs">
              <div>
                <dt className="font-semibold text-white">Deliverable</dt>
                <dd>{project.deliverable}</dd>
              </div>
              <div>
                <dt className="font-semibold text-white">How to verify</dt>
                <dd>{project.successCheck}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
