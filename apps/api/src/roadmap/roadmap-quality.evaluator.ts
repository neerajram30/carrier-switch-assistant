import type {
  DailyTaskTemplate,
  MilestoneSprintTemplate,
} from './dynamic-roadmap-generator.service.js';

export interface RoadmapQualityInput {
  targetRole: string;
  bridgeSkills?: string[];
  currentSkills?: string[];
}

export interface RoadmapQualityReport {
  passed: boolean;
  score: number;
  sprintCount: number;
  totalTasks: number;
  bridgeSkillCoverage: number;
  coveredBridgeSkills: string[];
  missingBridgeSkills: string[];
  actionableRatio: number;
  placeholderTaskCount: number;
  duplicateTitles: string[];
  redundantIntroTasks: string[];
  issues: string[];
  warnings: string[];
}

const GENERIC_TITLE_PATTERN = /^Day \d+ Deep Dive$/i;
const GENERIC_ACTION_TEXT = 'complete hands-on engineering lab challenge.';

const ACTIONABLE_VERB_PATTERN =
  /\b(build|implement|write|design|configure|deploy|benchmark|profile|test|refactor|create|diagram|draft|migrate|audit|instrument|containerize|automate|debug|simulate|set up|provision|compare|measure|integrate|optimize|secure|validate|document|construct|model|run)\b/i;

const INTRO_TITLE_PATTERN =
  /\b(intro|introduction|basics|fundamentals|getting started|overview|101|primer)\b/i;

const SKILL_STOPWORDS = new Set([
  'and',
  'or',
  'the',
  'for',
  'with',
  'in',
  'of',
  'to',
  'fundamentals',
  'basics',
  'principles',
  'engineering',
  'architecture',
]);

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWholeSkill(haystack: string, skill: string): boolean {
  const normalizedSkill = normalizeText(skill);
  if (!normalizedSkill) return false;

  const escaped = escapeRegExp(normalizedSkill);
  const boundaryRegex = new RegExp(
    `(^|[^a-z0-9])${escaped}($|[^a-z0-9])`,
    'i',
  );
  if (boundaryRegex.test(haystack)) {
    return true;
  }

  // Handle multi-word bridge skills (e.g. "AWS VPC Networking") when key tokens all appear
  const tokens = normalizedSkill
    .split(/[\s/,&-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !SKILL_STOPWORDS.has(t));

  if (tokens.length >= 2) {
    return tokens.every((token) =>
      new RegExp(`(^|[^a-z0-9])${escapeRegExp(token)}($|[^a-z0-9])`, 'i').test(
        haystack,
      ),
    );
  }

  return false;
}

function isPlaceholderTask(task: DailyTaskTemplate): boolean {
  const title = task.title.trim();
  const focus = task.learningFocus.trim();
  const action = task.actionItem.trim();

  return (
    !title ||
    GENERIC_TITLE_PATTERN.test(title) ||
    focus.length < 12 ||
    action.length < 12 ||
    normalizeText(action) === GENERIC_ACTION_TEXT
  );
}

function isActionableTask(task: DailyTaskTemplate): boolean {
  const action = task.actionItem.trim();
  if (action.length < 15 || normalizeText(action) === GENERIC_ACTION_TEXT) {
    return false;
  }
  return ACTIONABLE_VERB_PATTERN.test(action);
}

function computeQualityScore(metrics: {
  sprintCount: number;
  totalTasks: number;
  bridgeSkillCoverage: number;
  actionableRatio: number;
  placeholderTaskCount: number;
  duplicateCount: number;
  redundantIntroCount: number;
}): number {
  const expectedTasks = 25;
  const structureScore =
    Math.min(1, metrics.sprintCount / 5) * 8 +
    Math.min(1, metrics.totalTasks / expectedTasks) * 12;
  const coverageScore = metrics.bridgeSkillCoverage * 40;
  const actionableScore = metrics.actionableRatio * 20;

  const penaltyRatio =
    metrics.totalTasks > 0
      ? Math.min(
          1,
          (metrics.placeholderTaskCount + metrics.duplicateCount) /
            Math.max(1, metrics.totalTasks),
        )
      : 1;
  const qualityScore = (1 - penaltyRatio) * 15;
  const redundancyScore = Math.max(0, 5 - metrics.redundantIntroCount * 2.5);

  return Math.round(
    structureScore +
      coverageScore +
      actionableScore +
      qualityScore +
      redundancyScore,
  );
}

/**
 * Evaluates generated roadmap sprints and daily tasks deterministically for
 * structural completeness, bridge-skill coverage, actionability, duplicates,
 * placeholders, and intro-level redundancy against existing verified skills.
 */
export function evaluateRoadmapQuality(
  sprints: MilestoneSprintTemplate[],
  input: RoadmapQualityInput,
): RoadmapQualityReport {
  const allTasks: Array<{ sprintIdx: number; task: DailyTaskTemplate }> = [];
  let emptyTaskSprints = 0;

  sprints.forEach((sprint, sprintIdx) => {
    const tasks = Array.isArray(sprint.dailyTasks) ? sprint.dailyTasks : [];
    if (tasks.length === 0) {
      emptyTaskSprints += 1;
    }
    for (const task of tasks) {
      allTasks.push({ sprintIdx, task });
    }
  });

  const totalTasks = allTasks.length;
  const seenTitles = new Map<string, string>();
  const duplicateTitles: string[] = [];
  let placeholderTaskCount = 0;
  let actionableCount = 0;

  for (const { task } of allTasks) {
    if (isPlaceholderTask(task)) {
      placeholderTaskCount += 1;
    }
    if (isActionableTask(task)) {
      actionableCount += 1;
    }
    const normTitle = normalizeText(task.title);
    if (normTitle) {
      if (seenTitles.has(normTitle)) {
        duplicateTitles.push(task.title.trim());
      } else {
        seenTitles.set(normTitle, task.title.trim());
      }
    }
  }

  const actionableRatio = totalTasks > 0 ? actionableCount / totalTasks : 0;

  const bridgeSkills = Array.from(
    new Set(
      (input.bridgeSkills ?? []).map((s) => s.trim()).filter((s) => s.length > 0),
    ),
  );
  const fullCorpus = normalizeText(
    sprints
      .map((s) =>
        [
          s.title,
          s.description,
          ...s.dailyTasks.map(
            (t) => `${t.title} ${t.learningFocus} ${t.actionItem}`,
          ),
        ].join(' '),
      )
      .join(' '),
  );

  const coveredBridgeSkills: string[] = [];
  const missingBridgeSkills: string[] = [];
  for (const skill of bridgeSkills) {
    if (matchesWholeSkill(fullCorpus, skill)) {
      coveredBridgeSkills.push(skill);
    } else {
      missingBridgeSkills.push(skill);
    }
  }

  const bridgeSkillCoverage =
    bridgeSkills.length > 0
      ? coveredBridgeSkills.length / bridgeSkills.length
      : 1;

  // Detect beginner intro tasks in Sprints 1-2 for skills the user already has
  const normalizedBridgeSet = new Set(bridgeSkills.map(normalizeText));
  const nonBridgeCurrentSkills = (input.currentSkills ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !normalizedBridgeSet.has(normalizeText(s)));

  const redundantIntroTasks: string[] = [];
  for (const { sprintIdx, task } of allTasks) {
    if (sprintIdx > 1) continue;
    if (!INTRO_TITLE_PATTERN.test(task.title)) continue;
    const taskText = normalizeText(`${task.title} ${task.learningFocus}`);
    const repeatedSkill = nonBridgeCurrentSkills.find((skill) =>
      matchesWholeSkill(taskText, skill),
    );
    if (repeatedSkill) {
      redundantIntroTasks.push(`${task.title} (repeats "${repeatedSkill}")`);
    }
  }

  const issues: string[] = [];
  const warnings: string[] = [];

  if (sprints.length === 0 || totalTasks < 15 || emptyTaskSprints > 0) {
    issues.push(
      `Incomplete curriculum structure: ${sprints.length} sprint(s), ${totalTasks} daily task(s), ${emptyTaskSprints} empty sprint(s).`,
    );
  } else if (sprints.length !== 5 || totalTasks !== 25) {
    warnings.push(
      `Expected 5 sprints / 25 tasks; received ${sprints.length} sprint(s) / ${totalTasks} task(s).`,
    );
  }

  if (placeholderTaskCount > 3) {
    issues.push(
      `${placeholderTaskCount} daily task(s) contain placeholder or missing fields.`,
    );
  } else if (placeholderTaskCount > 0) {
    warnings.push(
      `${placeholderTaskCount} daily task(s) fell back to default placeholder text.`,
    );
  }

  if (duplicateTitles.length > 2) {
    issues.push(
      `${duplicateTitles.length} duplicate daily task title(s) detected.`,
    );
  } else if (duplicateTitles.length > 0) {
    warnings.push(
      `Duplicate daily task title(s): ${duplicateTitles.slice(0, 3).join(', ')}.`,
    );
  }

  if (bridgeSkills.length > 0 && bridgeSkillCoverage < 0.6) {
    issues.push(
      `Low bridge-skill coverage (${Math.round(bridgeSkillCoverage * 100)}%): missing ${missingBridgeSkills.join(', ')}.`,
    );
  } else if (missingBridgeSkills.length > 0) {
    warnings.push(
      `Some bridge skills were not explicitly referenced: ${missingBridgeSkills.join(', ')}.`,
    );
  }

  if (totalTasks > 0 && actionableRatio < 0.6) {
    issues.push(
      `Only ${Math.round(actionableRatio * 100)}% of daily tasks have concrete hands-on action items.`,
    );
  }

  if (redundantIntroTasks.length > 0) {
    warnings.push(
      `Potential intro-level overlap with existing skills: ${redundantIntroTasks.join('; ')}.`,
    );
  }

  const score = computeQualityScore({
    sprintCount: sprints.length,
    totalTasks,
    bridgeSkillCoverage,
    actionableRatio,
    placeholderTaskCount,
    duplicateCount: duplicateTitles.length,
    redundantIntroCount: redundantIntroTasks.length,
  });

  return {
    passed: issues.length === 0,
    score,
    sprintCount: sprints.length,
    totalTasks,
    bridgeSkillCoverage,
    coveredBridgeSkills,
    missingBridgeSkills,
    actionableRatio,
    placeholderTaskCount,
    duplicateTitles,
    redundantIntroTasks,
    issues,
    warnings,
  };
}
