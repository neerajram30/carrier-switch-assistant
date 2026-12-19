import { useState } from 'react';
import type { MissionStep, SaveStep } from './MissionCard';
import styles from './missions.module.css';

export function OverlapChallenge({
  step,
  busy,
  save,
}: {
  step: MissionStep;
  busy: boolean;
  save: SaveStep;
}) {
  const [answer, setAnswer] = useState('');
  return (
    <div className={styles.prediction}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save(step.id, true, [answer]);
        }}
      >
        <fieldset disabled={busy || step.complete}>
          <legend>{step.instruction}</legend>
          <label>
            <input
              type="radio"
              name="overlap"
              value="overlap"
              required
              checked={(step.complete ? step.values?.[0] : answer) === 'overlap'}
              onChange={(event) => setAnswer(event.target.value)}
            />{' '}
            They overlap
          </label>
          <label>
            <input
              type="radio"
              name="overlap"
              value="separate"
              required
              checked={!step.complete && answer === 'separate'}
              onChange={(event) => setAnswer(event.target.value)}
            />{' '}
            They can coexist
          </label>
          {!step.complete && (
            <button type="submit" className={styles.primary} disabled={!answer}>
              {busy ? 'Saving…' : 'Check prediction'}
            </button>
          )}
        </fieldset>
      </form>
      {step.firstAttemptAt && (
        <figure className={styles.overlapResult} aria-live="polite">
          <figcaption>
            {step.complete
              ? 'Correct. The two ranges overlap.'
              : 'These ranges share addresses. Compare them and try again.'}
          </figcaption>
          <div className={styles.rangeChart} aria-hidden="true">
            <div>Team A</div>
            <div>Team B</div>
            <span>.0</span>
            <span>.128</span>
            <span>.255</span>
          </div>
          <p>
            Both teams would claim <strong>10.0.1.128–10.0.1.255</strong>.
          </p>
        </figure>
      )}
      {!step.complete && (
        <details>
          <summary>Get a hint</summary>
          <p>
            Compare the first and last addresses in each range. Does Team B start before Team A
            ends?
          </p>
          <p lang="ml">
            രണ്ട് subnet-ുകളുടെയും ആദ്യത്തെയും അവസാനത്തെയും വിലാസങ്ങൾ താരതമ്യം ചെയ്യൂ. Team A-യുടെ
            range അവസാനിക്കുന്നതിന് മുമ്പാണോ Team B-യുടെ range തുടങ്ങുന്നത്?
          </p>
        </details>
      )}
    </div>
  );
}
