import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it('displays the floating inspector pod only when a bubble is hovered', async () => {
    render(<ExplorePathsPage />);

    await waitFor(() => {
      expect(screen.getByText('AI / ML Platform Engineer')).toBeInTheDocument();
    });

    const aiBubble = screen.getByText('AI / ML Platform Engineer');
    fireEvent.mouseEnter(aiBubble);

    expect(screen.getByText('AI & Systems')).toBeInTheDocument();
    expect(screen.getByText('72% Readiness Match')).toBeInTheDocument();
    expect(screen.getByText('6 - 9 Months')).toBeInTheDocument();
    expect(screen.getByText('Explosive')).toBeInTheDocument();
    expect(screen.getByText('$185k - $250k')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: /Set as Target & Update Roadmap/i,
      }),
    ).toBeInTheDocument();

    // Verify down item (y = 145 > 20) aligns to bottom: 16px to prevent button from going down
    const pod = screen.getByTestId('explore-inspector-pod');
    expect(pod).toHaveStyle({ bottom: '16px', top: 'auto' });
  });

  it('closes inspector pod when close button is clicked', async () => {
    render(<ExplorePathsPage />);

    await waitFor(() => {
      expect(screen.getByText('AI / ML Platform Engineer')).toBeInTheDocument();
    });

    const aiBubble = screen.getByText('AI / ML Platform Engineer');
    fireEvent.mouseEnter(aiBubble);

    const closeBtn = screen.getByRole('button', { name: /Close pod/i });
    fireEvent.click(closeBtn);

    expect(
      screen.queryByRole('button', {
        name: /Set as Target & Update Roadmap/i,
      }),
    ).not.toBeInTheDocument();
  });

  it('generates roadmap dynamically and navigates to track page with roadmapId', async () => {
    render(<ExplorePathsPage />);

    await waitFor(() => {
      expect(screen.getByText('Cloud Solutions Architect')).toBeInTheDocument();
    });

    const cloudBubble = screen.getByText('Cloud Solutions Architect');
    fireEvent.mouseEnter(cloudBubble);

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

      expect(screen.getByRole('button', { name: /Read more about Cloud Solutions Architect/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Set Cloud Solutions Architect as Target/i })).toBeInTheDocument();
    });

    it('expands inline as a single-active accordion on Read more click and collapses via Read less', async () => {
      render(<ExplorePathsPage />);

      await waitFor(() => {
        expect(screen.getByTestId('explore-mobile-list')).toBeInTheDocument();
      });

      // Expand first accordion card (AI / ML Platform Engineer)
      fireEvent.click(
        screen.getByRole('button', { name: /Read more about AI \/ ML Platform Engineer/i }),
      );

      expect(screen.getByTestId('explore-mobile-list')).toBeInTheDocument();
      expect(screen.getByTestId('mobile-path-expanded-ai-ml-engineer')).toBeInTheDocument();
      expect(
        screen.getByText('Build infrastructure for LLM deployment and fine-tuning.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Python & PyTorch')).toBeInTheDocument();
      expect(screen.getByText('Vector DBs')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Set as Target & Update Roadmap/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Advisory Trajectory:/i)).toBeInTheDocument();

      // Expanding a second card closes the first accordion (one active at a time)
      fireEvent.click(
        screen.getByRole('button', { name: /Read more about Cloud Solutions Architect/i }),
      );

      expect(screen.queryByTestId('mobile-path-expanded-ai-ml-engineer')).not.toBeInTheDocument();
      expect(screen.getByTestId('mobile-path-expanded-cloud-architect')).toBeInTheDocument();
      expect(
        screen.getByText('Design fault-tolerant, scalable architectures on cloud.'),
      ).toBeInTheDocument();

      // Collapse active accordion via Read less
      fireEvent.click(
        screen.getByRole('button', { name: /Show less about Cloud Solutions Architect/i }),
      );
      expect(screen.queryByTestId('mobile-path-expanded-cloud-architect')).not.toBeInTheDocument();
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
