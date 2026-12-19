import { describe, expect, it } from 'vitest';
import { coachReply, resumeHref } from './coach-context';

describe('coach context', () => {
  it('encodes the exact saved mission and step in the resume link', () => {
    const url = new URL(resumeHref('r&other=1', 'm1', 'd1', 'transfer-v1'), 'http://localhost');
    expect(url.pathname).toBe('/track');
    expect(url.searchParams.get('roadmapId')).toBe('r&other=1');
    expect(url.searchParams.get('stepId')).toBe('transfer-v1');
  });

  it('explains a saved unsuccessful prediction and supports Malayalam hints', () => {
    const context = {
      title: 'Networking',
      href: '/track',
      step: {
        id: 'predict-overlap-v1',
        title: 'Predict',
        instruction: '',
        complete: false,
        firstAttemptAt: '2026-12-19T12:00:00Z',
      },
    };
    expect(coachReply('explain', context)).toContain('.128 through .255');
    expect(coachReply('hint', context, true)).toMatch(/[\u0d00-\u0d7f]/);
  });
});
