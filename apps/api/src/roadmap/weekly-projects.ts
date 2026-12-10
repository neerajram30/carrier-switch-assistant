export interface WeeklyProject {
  title: string;
  brief: string;
  deliverable: string;
  successCheck: string;
}

export function normalizeWeeklyProjects(value: unknown): WeeklyProject[] {
  if (!Array.isArray(value) || value.length !== 2) return [];

  const projects: WeeklyProject[] = [];
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return [];

    const project = item as Record<string, unknown>;
    const title = readText(project.title, 120);
    const brief = readText(project.brief, 480);
    const deliverable = readText(project.deliverable, 320);
    const successCheck = readText(project.successCheck, 320);
    if (!title || !brief || !deliverable || !successCheck) return [];

    projects.push({ title, brief, deliverable, successCheck });
  }
  return projects;
}

function readText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}
