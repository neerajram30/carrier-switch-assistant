import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReviewOnboardingPage from './ReviewOnboardingPage';
import type { ExtractedCareerData } from '../types';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe('ReviewOnboardingPage', () => {
  const mockInitialData: ExtractedCareerData = {
    name: 'Alice Developer',
    currentRole: 'Senior Cloud Engineer',
    yearsOfExperience: 6,
    skills: ['AWS', 'Kubernetes', 'Go'],
    workExperience: [],
    education: [],
    projects: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
    });
  });

  it('renders extracted data and confirms profile to dashboard', async () => {
    const mockSaveProfile = vi.fn().mockResolvedValue({
      id: 'prof-rev-1',
      userId: 'user-1',
      currentRole: 'Senior Cloud Engineer',
      yearsOfExperience: 6,
      skills: ['AWS', 'Kubernetes', 'Go'],
      summary: '',
      targetRole: '',
      createdAt: '2026-10-20T00:00:00Z',
      updatedAt: '2026-10-20T00:00:00Z',
    });

    render(
      <ReviewOnboardingPage
        initialData={mockInitialData}
        getProfileFn={vi.fn().mockResolvedValue(null)}
        saveProfileFn={mockSaveProfile}
      />,
    );

    expect(screen.getByText('Review extracted career data')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Senior Cloud Engineer')).toBeInTheDocument();
    expect(screen.getByDisplayValue('6')).toBeInTheDocument();
    expect(screen.getByText('AWS')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', {
      name: /Confirm & Save Profile →/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockSaveProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          currentRole: 'Senior Cloud Engineer',
          yearsOfExperience: '6',
          skills: expect.arrayContaining(['AWS', 'Kubernetes', 'Go']),
        }),
        false,
      );
    });

    expect(
      screen.getByText(/Career profile saved successfully!/i),
    ).toBeInTheDocument();
  });

  it.each([
    ['keep', 'Keep roadmaps and progress'],
    ['clear', 'Clear roadmaps and progress'],
  ] as const)('asks before recalibrating an existing profile and sends %s', async (action, label) => {
    const storedProfile = JSON.stringify({ currentRole: 'Previous baseline' });
    sessionStorage.setItem('csa_career_profile', storedProfile);
    const saveProfile = vi.fn().mockResolvedValue({
      targetRole: action === 'keep' ? 'Engineering Manager' : null,
    });
    render(
      <ReviewOnboardingPage
        initialData={mockInitialData}
        getProfileFn={vi.fn().mockResolvedValue({ roadmaps: [{ id: 'existing-roadmap' }] })}
        saveProfileFn={saveProfile}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Save Profile/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Recalibrate career profile' });
    const save = within(dialog).getByRole('button', { name: 'Save recalibrated profile' });
    expect(save).toBeDisabled();
    expect(saveProfile).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('csa_career_profile')).toBe(storedProfile);
    fireEvent.click(within(dialog).getByRole('radio', { name: label }));
    fireEvent.click(save);

    await waitFor(() => {
      expect(saveProfile).toHaveBeenCalledWith(
        expect.objectContaining({ currentRole: mockInitialData.currentRole, roadmapAction: action }),
        true,
      );
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('does not render manual entry button in review flow', () => {
    render(<ReviewOnboardingPage initialData={mockInitialData} />);

    expect(
      screen.queryByRole('button', {
        name: /Switch to manual form/i,
      }),
    ).not.toBeInTheDocument();
  });

  it('allows navigating back to upload page', () => {
    render(<ReviewOnboardingPage initialData={mockInitialData} />);

    const backBtn = screen.getByRole('button', {
      name: /← Back to upload/i,
    });
    fireEvent.click(backBtn);

    expect(mockPush).toHaveBeenCalledWith('/onboarding');
  });
});
