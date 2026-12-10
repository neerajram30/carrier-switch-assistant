import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { isGeneratingRoadmap, type RoadmapGeneration } from './useRoadmapGeneration';

export function RoadmapGenerationProgress({
  generation,
  activeRoadmapId,
  onOpenRoadmap,
}: {
  generation: RoadmapGeneration;
  activeRoadmapId: string | null;
  onOpenRoadmap: (roadmapId: string) => void;
}) {
  const completedRoadmapId = generation.roadmapId;
  const isRunning = isGeneratingRoadmap(generation);
  if (generation.status === 'COMPLETED' && generation.roadmapId === activeRoadmapId) return null;

  return (
    <section
      aria-label="Roadmap generation"
      className="rounded-xl border border-[var(--color-gunmetal)] bg-[var(--color-carbon-surface)] p-4 sm:p-5"
    >
      <div role="status" className="flex items-start gap-3">
        {isRunning && (
          <Loader2 className="mt-1 shrink-0 text-[var(--color-periwinkle-glow)] motion-safe:animate-spin" size={18} aria-hidden="true" />
        )}
        <div>
          <h2 className="font-semibold text-white">
            {isRunning ? 'Building your roadmap' : generation.status === 'COMPLETED' ? 'Roadmap ready' : 'Roadmap generation failed'}
          </h2>
          <p className="mt-1 text-sm text-[var(--color-frost)]">{generation.targetRole}</p>
        </div>
      </div>

      {isRunning && (
        <ol aria-live="polite" className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
          <li
            aria-current={generation.status === 'GENERATING' ? 'step' : undefined}
            className="rounded-md border border-[var(--color-gunmetal)] px-3 py-2 text-slate-300 aria-[current=step]:border-indigo-400/60 aria-[current=step]:text-indigo-200"
          >
            {generation.status === 'SAVING' ? 'Tasks drafted' : 'Drafting sprints and tasks'}
          </li>
          <li
            aria-current={generation.status === 'SAVING' ? 'step' : undefined}
            className="rounded-md border border-[var(--color-gunmetal)] px-3 py-2 text-slate-300 aria-[current=step]:border-indigo-400/60 aria-[current=step]:text-indigo-200"
          >
            {generation.status === 'SAVING' ? 'Saving your roadmap' : 'Save roadmap'}
          </li>
        </ol>
      )}
      {generation.status === 'COMPLETED' && completedRoadmapId && (
        <button
          type="button"
          onClick={() => onOpenRoadmap(completedRoadmapId)}
          className="mt-3 inline-flex text-sm font-medium text-indigo-200 underline underline-offset-4"
        >
          Open new roadmap
        </button>
      )}
      {generation.status === 'FAILED' && (
        <Link href="/explore" className="mt-3 inline-flex text-sm font-medium text-indigo-200 underline underline-offset-4">
          Retry from Explore Paths
        </Link>
      )}
    </section>
  );
}
