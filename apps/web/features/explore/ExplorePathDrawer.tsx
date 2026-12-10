import { useId } from 'react';
import Link from 'next/link';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { ArrowRight, Loader2, X } from 'lucide-react';
import type { ActiveRoadmapSummary, CareerPathOption } from './ExplorePathsPage';
import styles from './ExplorePathDrawer.module.css';

interface ExplorePathDrawerProps {
  path: CareerPathOption | null;
  roadmap?: ActiveRoadmapSummary;
  generatingRole?: string;
  isGenerating: boolean;
  error?: string;
  onClose: () => void;
  onGenerate: (path: CareerPathOption) => void;
}

export function ExplorePathDrawer({
  path,
  roadmap,
  generatingRole,
  isGenerating,
  error,
  onClose,
  onGenerate,
}: ExplorePathDrawerProps) {
  const headingId = useId();

  return (
    <Dialog
      isOpen={path !== null}
      onOpenChange={(open) => { if (!open) onClose(); }}
      position={{ top: 0, bottom: 0 }}
      width={440}
      maxHeight="100dvh"
      padding={0}
      aria-labelledby={headingId}
      className={styles.drawer}
      style={{
        background: 'var(--color-carbon-surface, #151621)',
        left: 'auto',
        right: 0,
        maxWidth: '100dvw',
        overflowY: 'auto',
        height: '100dvh',
        margin: 0,
        borderRadius: 0,
      }}
    >
      {path && (
        <div className="flex min-h-[100dvh] flex-col text-[var(--color-frost)]">
          <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
            <header className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">{path.category}</p>
                <h2 id={headingId} className="text-xl font-semibold text-white sm:text-2xl">{path.title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close career path details"
                data-autofocus
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-gunmetal)] text-slate-300 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <p className="text-sm leading-relaxed">{path.description}</p>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-[var(--color-gunmetal)] bg-[var(--color-void-black)] p-4 text-sm">
              {[
                ['Readiness match', `${path.matchScore}%`],
                ['Estimated timeline', path.timeline],
                ['Market demand', path.marketDemand],
                ['Estimated compensation', path.salaryRange],
              ].map(([label, value]) => (
                <div className="min-w-0" key={label}>
                  <dt className="text-xs text-slate-300">{label}</dt>
                  <dd className="mt-1 break-words font-semibold text-white">{value}</dd>
                </div>
              ))}
            </dl>

            {path.bridgeSkills.length > 0 && (
              <section>
                <h3 className="mb-2 text-sm font-semibold text-white">Skills to build</h3>
                <ul className="flex flex-wrap gap-2">
                  {path.bridgeSkills.map((skill, index) => (
                    <li key={`${skill}-${index}`} className="rounded-md border border-indigo-400/30 bg-indigo-400/10 px-2.5 py-1 text-xs">
                      {skill}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {error && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--color-gunmetal)] p-4 sm:p-6">
            {isGenerating ? (
              <>
                <div role="status" className="flex items-center gap-2 text-sm font-medium text-indigo-200">
                  <Loader2 size={16} aria-hidden="true" className="motion-safe:animate-spin" />
                  Generating roadmap...
                </div>
                <Link href="/track" className="text-sm font-semibold text-indigo-200 underline underline-offset-4">
                  View generation progress
                </Link>
              </>
            ) : roadmap ? (
              <Link
                href={`/track?roadmapId=${encodeURIComponent(roadmap.id)}`}
                className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-500/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500/40"
              >
                Open in Track <ArrowRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Button
                  label={error ? 'Retry roadmap generation' : 'Set as Target & Update Roadmap'}
                  variant="primary"
                  isDisabled={Boolean(generatingRole)}
                  onClick={() => onGenerate(path)}
                />
                {generatingRole && (
                  <p className="text-xs text-slate-300">
                    You can start another roadmap once the {generatingRole} roadmap is ready.
                  </p>
                )}
              </>
            )}
            <p className="text-xs leading-relaxed text-slate-400">Career guidance is advisory. Readiness and compensation figures are estimates.</p>
          </div>
        </div>
      )}
    </Dialog>
  );
}
