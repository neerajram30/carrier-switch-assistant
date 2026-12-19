import { useState } from 'react';
import type { MissionStep, SaveStep } from './MissionCard';
import styles from './missions.module.css';

export function ChoiceChallenge({
  step,
  busy,
  save,
}: {
  step: MissionStep;
  busy: boolean;
  save: SaveStep;
}) {
  const [answer, setAnswer] = useState(step.values?.[0] ?? '');
  return (
    <form
      className={styles.prediction}
      onSubmit={(event) => {
        event.preventDefault();
        void save(step.id, true, [answer]);
      }}
    >
      <fieldset disabled={busy || step.complete}>
        <legend>
          {step.id === 'predict-output-v1' ? <code>{step.instruction}</code> : step.instruction}
        </legend>
        {step.choices?.map((choice) => (
          <label key={choice.value}>
            <input
              type="radio"
              name="answer"
              value={choice.value}
              checked={answer === choice.value}
              onChange={() => setAnswer(choice.value)}
              required
            />{' '}
            {choice.label}
          </label>
        ))}
        {!step.complete && (
          <button type="submit" className={styles.primary} disabled={!answer}>
            Check answer
          </button>
        )}
      </fieldset>
      {step.feedback && (
        <p role="status">
          {step.complete ? 'Solved. ' : 'Try again. '}
          {step.feedback}
        </p>
      )}
    </form>
  );
}
