import type { MissionStep } from '@/features/track/MissionCard';

export type CoachContext = {
  href: string;
  title: string;
  step?: MissionStep;
  open?: boolean;
};

export function resumeHref(
  roadmapId: string,
  milestoneId: string,
  taskId: string,
  stepId?: string,
) {
  const query = new URLSearchParams({ roadmapId, milestoneId, taskId });
  if (stepId) query.set('stepId', stepId);
  return `/track?${query}`;
}

export function coachReply(
  intent: 'hint' | 'explain' | 'next',
  context?: CoachContext,
  malayalam = false,
) {
  const step = context?.step;
  if (intent === 'next' && step)
    return malayalam
      ? `അടുത്ത ഘട്ടം: ${step.title}. Resume അമർത്തി തുടരാം.`
      : `Continue with “${step.title}”. Open the mission to pick up where you left off.`;
  if (step?.id === 'predict-overlap-v1') {
    if (intent === 'explain' && step.firstAttemptAt)
      return malayalam
        ? 'Team B തുടങ്ങുന്നത് Team A-യുടെ range-ന്റെ ഉള്ളിലാണ്. .128 മുതൽ .255 വരെ രണ്ട് range-ലും ഉണ്ട്.'
        : 'Team B starts inside Team A’s range. Both teams would claim the addresses from .128 through .255.';
    return malayalam
      ? 'ഓരോ subnet-ന്റെയും ആദ്യത്തെയും അവസാനത്തെയും വിലാസം താരതമ്യം ചെയ്യൂ.'
      : 'Compare the first and last address in each range. Does the second range start before the first one ends?';
  }
  if (step?.id === 'transfer-v1')
    return malayalam
      ? 'ഇത് സ്വതന്ത്രമായി ചെയ്യാനുള്ള challenge ആണ്. നിങ്ങളുടെ subnet പരീക്ഷിച്ചാൽ ഫലം കാണാം.'
      : (intent === 'explain' && step.feedback) ||
          'This is the independent challenge. Submit a subnet to see the validation result.';
  if (step?.id === 'network' || step?.id === 'subnets')
    return malayalam
      ? 'ഓരോ subnet-ഉം VPC-യുടെ ഉള്ളിലാണോ എന്ന് പരിശോധിക്കൂ. രണ്ട് range-കളും overlap ചെയ്യരുത്.'
      : (intent === 'explain' && step.feedback) ||
          'Check the alignment, then compare each subnet’s first and last address against the VPC and against the other subnet.';
  if (step?.id === 'predict-output-v1' || step?.id === 'repair-empty-v1') {
    if (intent === 'explain' && step.feedback && !malayalam) return step.feedback;
    return step.id === 'predict-output-v1'
      ? malayalam
        ? 'ആദ്യം synchronous statements ഏതൊക്കെയെന്ന് കണ്ടെത്തൂ. Promise callback എപ്പോൾ പ്രവർത്തിക്കും?'
        : 'Identify which statements run synchronously. Then consider when the promise callback runs.'
      : malayalam
        ? 'Request pending ആണോ എന്നതും results ശൂന്യമാണോ എന്നതും വേർതിരിച്ച് ചിന്തിക്കൂ.'
        : 'A request can finish with zero results. Which value tracks whether it is still running?';
  }
  if (step?.id === 'cache-tradeoff-v1') return malayalam
    ? 'പുതിയ order വിവരങ്ങൾ ഉടൻ കാണിക്കണം. Cache ചെയ്ത response പഴയതാകാൻ സാധ്യതയുണ്ടോ എന്ന് ചിന്തിക്കൂ.'
    : (intent === 'explain' && step.feedback) || 'Compare the freshness requirement with the current query time. What would caching change for each?';
  return (
    step?.instruction ??
    (malayalam
      ? 'Explore-ൽ ഒരു career path തിരഞ്ഞെടുക്കാം. ഒരു mission ഉണ്ടെങ്കിൽ Track-ൽ നിന്ന് തുടരാം.'
      : 'Choose a role in Explore to start a roadmap. If you already have a mission, you can open it in Track.')
  );
}
