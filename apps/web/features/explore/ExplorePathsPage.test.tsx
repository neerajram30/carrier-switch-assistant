import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExplorePathsPage } from './ExplorePathsPage';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => '/explore',
}));

const mockPaths = [
  {
    id: 'cloud-architect',
    title: 'Cloud Solutions Architect',
    matchScore: 84,
    category: 'Architecture & Cloud',
    timeline: '4 - 6 Months',
    marketDemand: 'Very High',
    salaryRange: '$175k - $235k',
    description: 'Design fault-tolerant, scalable architectures on cloud.',
    bridgeSkills: ['Distributed Consensus', 'AWS Well-Architected'],
  },
  {
    id: 'ai-ml-engineer',
    title: 'AI / ML Platform Engineer',
    matchScore: 72,
    category: 'AI & Systems',
    timeline: '6 - 9 Months',
    marketDemand: 'Explosive',
    salaryRange: '$185k - $250k',
    description: 'Build infrastructure for LLM deployment and fine-tuning.',
    bridgeSkills: ['Python & PyTorch', 'Vector DBs'],
  },
];

describe('ExplorePathsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
    });
    // Default to desktop viewport in tests unless overridden
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    global.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/career-paths/select')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 'new-rm-123', targetRole: 'Cloud Solutions Architect' }),
        } as unknown as Response);
      }
      if (url.includes('/api/v1/career-paths')) {
        return Promise.resolve({
          ok: true,
          json: async () => mockPaths,
        } as unknown as Response);
      }
      if (url.includes('/api/v1/roadmap')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ roadmaps: [] }),
        } as unknown as Response);
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({}),
      } as unknown as Response);
    });
  });

  it('renders loading state then displays bubbles and central baseline hub', async () => {
    render(<ExplorePathsPage />);

    // Initially or upon fetch resolution
    await waitFor(() => {
      expect(screen.getByText('Technical Baseline')).toBeInTheDocument();
    });

    expect(screen.getByText('2 Paths Calibrated')).toBeInTheDocument();
    expect(screen.getByText('Cloud Solutions Architect')).toBeInTheDocument();
    expect(screen.getByText('AI / ML Platform Engineer')).toBeInTheDocument();

    // Verify no inspector pod is open initially
    expect(
      screen.queryByRole('button', {
        name: /Set as Target & Update Roadmap/i,
      }),
    ).not.toBeInTheDocument();
  });

  it('opens path details in a right drawer on click and closes it on request', async () => {
    render(<ExplorePathsPage />);

    const bubble = await screen.findByRole('button', { name: /AI \/ ML Platform Engineer/i });
    fireEvent.mouseEnter(bubble);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(bubble);
    const drawer = screen.getByRole('dialog', { name: 'AI / ML Platform Engineer' });
    expect(drawer).toHaveStyle({ height: '100dvh', margin: '0px', right: '0px', left: 'auto' });
    expect(within(drawer).getByText('AI & Systems')).toBeInTheDocument();
    expect(within(drawer).getByText('72%')).toBeInTheDocument();
    expect(within(drawer).getByText('6 - 9 Months')).toBeInTheDocument();
    expect(within(drawer).getByText('Explosive')).toBeInTheDocument();
    expect(within(drawer).getByText('$185k - $250k')).toBeInTheDocument();
    expect(within(drawer).getByText('Python & PyTorch')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: /Set as Target/i })).toBeEnabled();

    fireEvent.mouseLeave(bubble);
    expect(drawer).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close career path details' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('generates roadmap dynamically and navigates to track page with roadmapId', async () => {
    render(<ExplorePathsPage />);

    await waitFor(() => {
      expect(screen.getByText('Cloud Solutions Architect')).toBeInTheDocument();
    });

    const cloudBubble = screen.getByText('Cloud Solutions Architect');
    fireEvent.click(cloudBubble);

    const setTargetBtn = screen.getByRole('button', {
      name: /Set as Target & Update Roadmap/i,
    });
    fireEvent.click(setTargetBtn);

    await waitFor(() => {
      const stored = sessionStorage.getItem('csa_career_profile');
      expect(stored).toBeTruthy();
      const parsed = JSON.parse(stored!);
      expect(parsed.targetRole).toBe('Cloud Solutions Architect');
      expect(mockPush).toHaveBeenCalledWith('/track?roadmapId=new-rm-123');
    });
  });

  it('renders transparent error card with real message when career paths call fails', async () => {
    vi.mocked(global.fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/career-paths')) {
        return Promise.resolve({
          ok: false,
          status: 502,
          statusText: 'Bad Gateway',
          json: async () => ({ message: 'Gemini rate limit exceeded' }),
        } as unknown as Response);
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({}),
      } as unknown as Response);
    });

    render(<ExplorePathsPage />);

    await waitFor(() => {
      expect(
        screen.getByText('Trajectory Calibration Unavailable'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Gemini rate limit exceeded'),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Retry Calibration/i }),
      ).toBeInTheDocument();
    });
  });

  describe('Mobile Viewport (< 1024px)', () => {
    beforeEach(() => {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: query.includes('max-width: 1023px'),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    });

    it('renders stacked mobile cards with title before chips, high-level details, Read more, and Set as Target buttons', async () => {
      render(<ExplorePathsPage />);

      await waitFor(() => {
        expect(screen.getByTestId('explore-mobile-list')).toBeInTheDocument();
      });

      expect(screen.getByText('Explore paths based on your baseline')).toBeInTheDocument();
      expect(screen.getByText('2 Paths')).toBeInTheDocument();

      // Title precedes category/readiness chips inside the card
      const titleEl = screen.getByText('Cloud Solutions Architect');
      const chipEl = screen.getByText('84% Readiness Match');
      expect(
        titleEl.compareDocumentPosition(chipEl) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();

      expect(screen.getByText('4 - 6 Months')).toBeInTheDocument();
      expect(screen.getByText('Very High')).toBeInTheDocument();
      expect(screen.getByText('$175k - $235k')).toBeInTheDocument();

      expect(screen.getByRole('button', { name: /View details for Cloud Solutions Architect/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Set Cloud Solutions Architect as Target/i })).toBeInTheDocument();
    });

    it('opens the same details drawer on mobile', async () => {
      render(<ExplorePathsPage />);

      fireEvent.click(await screen.findByRole('button', { name: /View details for AI \/ ML Platform Engineer/i }));
      const drawer = screen.getByRole('dialog', { name: 'AI / ML Platform Engineer' });
      expect(within(drawer).getByText('Build infrastructure for LLM deployment and fine-tuning.')).toBeInTheDocument();
      expect(within(drawer).getByText('Python & PyTorch')).toBeInTheDocument();
      expect(within(drawer).getByText('Vector DBs')).toBeInTheDocument();
    });

    it('loads only the selected path and prevents another generation until it finishes', async () => {
      const fetchMock = vi.mocked(global.fetch);
      const previousImplementation = fetchMock.getMockImplementation()!;
      let finish!: (response: Response) => void;
      const pending = new Promise<Response>((resolve) => { finish = resolve; });
      fetchMock.mockImplementation((input, init) => {
        if (String(input).endsWith('/career-paths/select')) return pending;
        return previousImplementation(input, init);
      });

      render(<ExplorePathsPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Set Cloud Solutions Architect as Target' }));

      const loading = screen.getByRole('button', { name: 'Generating roadmap for Cloud Solutions Architect' });
      const other = screen.getByRole('button', { name: 'Set AI / ML Platform Engineer as Target' });
      expect(loading).toBeDisabled();
      expect(other).toBeDisabled();
      expect(other).not.toHaveTextContent('Generating');
      expect(screen.getByRole('link', { name: 'View generation progress' })).toHaveAttribute('href', '/track');

      fireEvent.click(screen.getByRole('button', { name: 'Close career path details' }));
      fireEvent.click(screen.getByRole('button', { name: 'View details for AI / ML Platform Engineer' }));
      const drawer = screen.getByRole('dialog', { name: 'AI / ML Platform Engineer' });
      expect(within(drawer).getByRole('button', { name: /Set as Target/i })).toBeDisabled();
      expect(within(drawer).queryByText('Generating roadmap...')).not.toBeInTheDocument();
      expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/career-paths/select'))).toHaveLength(1);

      await act(async () => {
        finish({ ok: true, json: async () => ({ id: 'new-rm' }) } as Response);
      });
      expect(mockPush).toHaveBeenCalledWith('/track?roadmapId=new-rm');
    });

    it('triggers Set as Target from a mobile list card and navigates to track page', async () => {
      render(<ExplorePathsPage />);

      await waitFor(() => {
        expect(screen.getByTestId('explore-mobile-list')).toBeInTheDocument();
      });

      fireEvent.click(
        screen.getByRole('button', { name: /Set Cloud Solutions Architect as Target/i }),
      );

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/track?roadmapId=new-rm-123');
      });
    });
  });
});
