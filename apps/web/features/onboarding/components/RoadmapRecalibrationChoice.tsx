import { useId } from 'react';
import type { RoadmapAction } from '../types';

const choices = [
  {
    value: 'keep',
    label: 'Keep roadmaps and progress',
    description: 'Continue your current plans with all completed tasks and activity.',
  },
  {
    value: 'clear',
    label: 'Clear roadmaps and progress',
    description: 'Permanently remove your current plans, progress, activity, and selected target.',
  },
] as const;

export function RoadmapRecalibrationChoice({
  value,
  onChange,
  disabled,
}: {
  value: RoadmapAction | null;
  onChange: (choice: RoadmapAction) => void;
  disabled?: boolean;
}) {
  const name = useId();

  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-white">
        What should happen to your current roadmaps?
      </legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="flex items-start gap-3 rounded-lg border border-white/15 p-3 text-sm text-white"
        >
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
            aria-labelledby={`${name}-${choice.value}-label`}
            aria-describedby={`${name}-${choice.value}`}
            className="mt-1 accent-indigo-400"
          />
          <span>
            <span id={`${name}-${choice.value}-label`} className="block font-medium">
              {choice.label}
            </span>
            <span
              id={`${name}-${choice.value}`}
              className="block text-xs leading-relaxed text-slate-300"
            >
              {choice.description}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
