import { useId, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  GitBranch,
  Network,
  Terminal,
} from 'lucide-react';
import type { DailyTask } from './TrackRoadmapPage';
import { OverlapChallenge } from './OverlapChallenge';
import { ChoiceChallenge } from './ChoiceChallenge';
import styles from './missions.module.css';

export interface MissionStep {
  id: string;
  title: string;
  instruction: string;
  complete: boolean;
  values?: string[];
  firstAttemptAt?: string;
  feedback?: string;
  independent?: boolean;
  choices?: { label: string; value: string }[];
}

export type SaveStep = (stepId: string, complete: boolean, values?: string[]) => Promise<boolean>;

function Blueprint({ steps }: { steps: MissionStep[] }) {
  const network = steps.find((step) => step.id === 'network');
  const subnets = steps.find((step) => step.id === 'subnets');
  const nodes = network
    ? [
        { label: network.values?.[0] || 'VPC range', done: !!network.values?.length, Icon: Cloud },
        ...['Subnet A', 'Subnet B'].map((label, i) => ({
          label: subnets?.values?.[i] || label,
          done: !!subnets?.values?.[i],
          Icon: Network,
        })),
      ]
    : steps.map((step) => ({
        label: step.id === 'concept' ? 'Theory' : 'Lab',
        done: step.complete,
        Icon: step.id === 'concept' ? BookOpen : Terminal,
      }));
  return (
    <figure className={styles.blueprint}>
      <figcaption>
        <GitBranch size={15} />
        {network ? 'VPC network diagram' : 'Mission blueprint'}
      </figcaption>
      <ol className={styles.nodes} data-network={!!network}>
        {nodes.map(({ label, done, Icon }, index) => (
          <li key={index} data-built={done}>
            <span className={styles.nodeIcon}>
              <Icon size={26} strokeWidth={1.5} />
              {done && <Check size={12} className={styles.nodeCheck} />}
            </span>
            <span>{label}</span>
            <span className="sr-only">{done ? ' saved' : ' planned'}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function StepEditor({
  step,
  task,
  busy,
  save,
}: {
  step: MissionStep;
  task: DailyTask;
  busy: boolean;
  save: SaveStep;
}) {
  const labels =
    step.id === 'network'
      ? ['VPC CIDR']
      : step.id === 'transfer-v1'
        ? ['Third subnet CIDR']
      : step.id === 'subnets'
        ? ['Subnet A CIDR', 'Subnet B CIDR']
        : [];
  const [values, setValues] = useState(() => labels.map((_, i) => step.values?.[i] ?? ''));
  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        void save(
          step.id,
          true,
          values.map((value) => value.trim()),
        );
      }}
    >
      <p>{step.instruction}</p>
      {step.feedback && <p role="status">{step.feedback}</p>}
      {step.independent && <p role="status">Skill demonstrated. You allocated a third subnet in a new network.</p>}
      {labels.map((label, index) => (
        <label key={label}>
          {label}
          <input
            required
            readOnly={step.id === 'transfer-v1' && step.complete}
            value={values[index]}
            maxLength={18}
            autoComplete="off"
            spellCheck={false}
            placeholder={
              step.id === 'network' ? '10.0.0.0/16' : step.id === 'subnets' ? ['10.0.1.0/24', '10.0.2.0/24'][index] : undefined
            }
            onChange={(event) =>
              setValues(values.map((value, i) => (i === index ? event.target.value : value)))
            }
          />
        </label>
      ))}
      {['network', 'subnets', 'review'].includes(step.id) && (
        <details>
          <summary>{step.id === 'review' ? 'Hands-on Lab Exercise' : 'Concepts & Theory'}</summary>
          <p>{step.id === 'review' ? task.actionItem : task.learningFocus}</p>
        </details>
      )}
      <div className={styles.actions}>
        {(!step.complete || (labels.length > 0 && step.id !== 'transfer-v1')) && (
          <button className={styles.primary} disabled={busy} type="submit">
            {busy ? 'Saving…' : step.id === 'transfer-v1' ? 'Test subnet' : labels.length ? 'Save ranges' : 'Complete step'} <Check size={15} />
          </button>
        )}
        {step.complete && step.id !== 'transfer-v1' && (
          <button
            className={styles.textButton}
            disabled={busy}
            type="button"
            onClick={() => void save(step.id, false)}
          >
            Reopen step
          </button>
        )}
      </div>
    </form>
  );
}

export function MissionCard({
  task,
  expanded,
  onExpand,
  busy,
  onToggleTask,
  onNextMission,
  save,
  error,
  context,
  initialStepId,
  onAsk,
}: {
  task: DailyTask;
  expanded: boolean;
  onExpand: () => void;
  busy: boolean;
  onToggleTask: () => void;
  onNextMission?: () => void;
  save: SaveStep;
  error?: string;
  context?: string;
  initialStepId?: string | null;
  onAsk?: (step: MissionStep, open?: boolean) => void;
}) {
  const id = useId();
  const card = useRef<HTMLElement>(null);
  const steps = task.steps;
  const hasInteractiveExercise = steps.some((step) => step.id === 'predict-overlap-v1' || step.choices);
  const awaitingPrediction = steps.some((step) => step.id === 'predict-overlap-v1' && !step.complete);
  const hasChecklist = steps.length > 0;
  const disclosureLabel = hasChecklist
    ? expanded ? 'Hide steps' : `View ${steps.length} steps`
    : expanded ? 'Hide mission details' : 'View mission details';
  const next = steps.find((step) => !step.complete);
  const count = steps.filter((step) => step.complete).length;
  const [selected, setSelected] = useState<string | null | undefined>(() =>
    initialStepId && steps.some((step, index) =>
      step.id === initialStepId && (!awaitingPrediction || index === 0)) ? initialStepId : undefined,
  );
  const activeId = selected === undefined ? next?.id : selected;
  const Title = context ? 'h2' : 'h3';
  const selectNext = async (stepId: string, complete: boolean, values?: string[]) => {
    const saved = await save(stepId, complete, values);
    if (saved) {
      setSelected(undefined);
      requestAnimationFrame(() => {
        if (
          card.current &&
          (document.activeElement === document.body ||
            card.current.contains(document.activeElement))
        ) {
          const nextButton = card.current.querySelector<HTMLButtonElement>(
            'li[data-active="true"] > button, button[data-next-mission]',
          );
          (
            nextButton ?? card.current.querySelector<HTMLButtonElement>('button[aria-controls]')
          )?.focus();
        }
      });
    }
    return saved;
  };
  return (
    <article ref={card} className={styles.mission} data-expanded={expanded}>
      <div className={styles.missionHead}>
        <div className={styles.missionTitle}>
          <span className={styles.kicker}>
            {context && `Current mission · ${context} · `}
            {task.dayLabel}
            {task.duration && ` · ${task.duration}`}
          </span>
          <Title className={styles.taskName}>{task.title}</Title>
        </div>
        <button
          type="button"
          className={styles.disclosure}
          aria-expanded={expanded}
          aria-controls={id}
          onClick={onExpand}
        >
          {disclosureLabel}{' '}
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>
      <div className={styles.summary} aria-live="polite">
        <span>
          {hasChecklist
            ? `${count} of ${steps.length} steps complete`
            : task.isCompleted ? 'Mission complete' : 'Mission incomplete'}
        </span>
        {!expanded && next && <span>Up next · {next.title}</span>}
      </div>
      {expanded && !hasChecklist && (
        <div id={id} className={styles.workbench}>
          {task.learningFocus && (
            <div>
              <strong>Concepts &amp; Theory</strong>
              <p className={styles.description}>{task.learningFocus}</p>
            </div>
          )}
          {task.actionItem && (
            <div>
              <strong>Hands-on Lab Exercise</strong>
              <p className={styles.description}>{task.actionItem}</p>
            </div>
          )}
        </div>
      )}
      {expanded && hasChecklist && (
        <div id={id} className={styles.workbench}>
          <ol className={styles.steps}>
            {steps.map((step, index) => {
              const open = activeId === step.id;
              const panelId = id + '-step-' + index;
              return (
                <li key={step.id} data-active={open}>
                  <button
                    type="button"
                    className={styles.step}
                    aria-controls={panelId}
                    aria-expanded={open}
                    disabled={awaitingPrediction && index > 0}
                    onClick={() => {
                      setSelected(open ? null : step.id);
                      if (!open) onAsk?.(step, false);
                    }}
                  >
                    <span className={styles.marker} data-done={step.complete}>
                      {step.complete ? <Check size={15} /> : index + 1}
                    </span>
                    <span>
                      {step.title}
                      {step.id === 'network' || step.id === 'subnets' || step.id === 'review' ? (
                        <small className={styles.estimate}>
                          About {step.id === 'subnets' ? 15 : 5} min
                        </small>
                      ) : null}
                    </span>
                    {step.complete && <span className="sr-only"> complete</span>}
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {open && (
                    <div id={panelId}>
                      {onAsk && step.id !== 'transfer-v1' && <button type="button" className={styles.secondary} onClick={() => onAsk(step)}>Ask about this step</button>}
                      {step.id === 'predict-overlap-v1' ? (
                        <OverlapChallenge step={step} busy={busy} save={(stepId, complete, values) => {
                          setSelected(stepId);
                          return save(stepId, complete, values);
                        }} />
                      ) : step.choices ? <ChoiceChallenge step={step} busy={busy} save={(stepId, complete, values) => {
                        setSelected(stepId);
                        return save(stepId, complete, values);
                      }} /> : <StepEditor
                        key={step.id + JSON.stringify(step.values)}
                        step={step}
                        task={task}
                        busy={busy}
                        save={step.id === 'transfer-v1' || (step.id === 'subnets' && hasInteractiveExercise) ? (stepId, complete, values) => {
                          setSelected(stepId);
                          return save(stepId, complete, values);
                        } : selectNext}
                      />}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <Blueprint steps={steps} />
        </div>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {expanded && (
        <footer className={styles.footer}>
          {onNextMission && (
            <button
              type="button"
              data-next-mission
              className={styles.textButton}
              onClick={onNextMission}
            >
              Next mission <ArrowRight size={14} />
            </button>
          )}
          {next && activeId !== next.id && (
            <button
              type="button"
              className={styles.textButton}
              onClick={() => setSelected(next.id)}
            >
              Continue with step {steps.indexOf(next) + 1} <ArrowRight size={14} />
            </button>
          )}
          {!hasInteractiveExercise && <label>
            <input
              type="checkbox"
              checked={task.isCompleted}
              disabled={busy}
              onChange={onToggleTask}
              aria-label={`Toggle ${task.dayLabel}: ${task.title}`}
            />{' '}
            Mark whole mission complete
          </label>}
        </footer>
      )}
    </article>
  );
}
