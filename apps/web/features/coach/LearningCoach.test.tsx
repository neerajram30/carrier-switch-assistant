import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LearningCoach } from './LearningCoach';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

afterEach(() => vi.unstubAllGlobals());

describe('LearningCoach', () => {
  it('loads the saved step and offers an exact resume link with a Malayalam reply', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          id: 'r1',
          milestones: [
            {
              id: 'm1',
              dailyTasks: [
                {
                  id: 'd1',
                  title: 'Network design',
                  isCompleted: false,
                  steps: [{ id: 'subnets', title: 'Choose two subnets', complete: false }],
                },
                {
                  id: 'd2', title: 'Address prediction', isCompleted: false,
                  steps: [{ id: 'predict-overlap-v1', title: 'Predict the overlap', complete: false }],
                },
              ],
            },
          ],
        }),
      })),
    );
    render(<LearningCoach />);
    fireEvent.click(screen.getByRole('button', { name: 'Ask assistant' }));
    const resume = await screen.findByRole('link', { name: 'Resume mission' });
    expect(resume).toHaveAttribute(
      'href',
      '/track?roadmapId=r1&milestoneId=m1&taskId=d1&stepId=subnets',
    );
    fireEvent.change(screen.getByLabelText('Reply language'), { target: { value: 'ml' } });
    fireEvent.change(screen.getByLabelText('Question or transcript'), {
      target: { value: 'ഞാൻ എവിടെയാണ് നിർത്തിയത്?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/ }));
    expect(screen.getByText(/അടുത്ത ഘട്ടം/)).toHaveAttribute('lang', 'ml');
    expect(screen.getByRole('link', { name: 'Try a short challenge' })).toHaveAttribute(
      'href', '/track?roadmapId=r1&milestoneId=m1&taskId=d2&stepId=predict-overlap-v1',
    );
  });

  it('keeps editable text available when browser speech is unsupported', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ milestones: [] }) })),
    );
    render(<LearningCoach />);
    fireEvent.click(screen.getByRole('button', { name: 'Ask assistant' }));
    await screen.findByText('No unfinished mission found.');
    fireEvent.click(screen.getByRole('button', { name: 'Speak Malayalam' }));
    expect(screen.getByRole('status')).toHaveTextContent('Speech input is unavailable');
    expect(screen.getByLabelText('Question or transcript')).toBeEnabled();
  });
});
