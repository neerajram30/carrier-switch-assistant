import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from 'next-auth/react';
import { TrackRoadmapPage } from './TrackRoadmapPage';
import { useRoadmapGeneration, type RoadmapGeneration } from './useRoadmapGeneration';

vi.mock('./useRoadmapGeneration', async (importOriginal) => ({
  ...await importOriginal<typeof import('./useRoadmapGeneration')>(),
  useRoadmapGeneration: vi.fn(),
}));

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => '/track',
  useSearchParams: () => ({
    get: (key: string) => (key === 'roadmapId' ? 'rm-1' : null),
  }),
}));

const mockRoadmapData = {
  id: 'rm-1',
  targetRole: 'Cloud Solutions Architect',
  estimatedMonths: 6,
  progressPercent: 20,
  roadmaps: [
    {
      id: 'rm-1',
      targetRole: 'Cloud Solutions Architect',
      progressPercent: 20,
      milestonesCount: 2,
    },
    {
      id: 'rm-2',
      targetRole: 'AI / ML Platform Engineer',
      progressPercent: 45,
      milestonesCount: 5,
    },
  ],
  milestones: [
    {
      id: 'm-1',
      weekRange: 'Week 1 - 2',
      title: 'Distributed Systems & Consensus Fundamentals',
      description: 'Master CAP theorem and Paxos/Raft consensus algorithms.',
      duration: '15 hrs',
      isCompleted: false,
      category: 'Architecture',
      dailyTasks: [
        {
          id: 'd1',
          dayNumber: 1,
          dayLabel: 'Day 1',
          title: 'CAP Theorem & PACELC Trade-off Deep Dive',
          learningFocus: 'Study consistency models and network partition scenarios.',
          actionItem: 'Draft a short engineering RFC on PACELC trade-offs.',
          duration: '2.5 hrs',
          isCompleted: true,
        },
        {
          id: 'd2',
          dayNumber: 2,
          dayLabel: 'Day 2',
          title: 'Raft Consensus Protocol & Leader Election',
          learningFocus: 'Analyze heartbeat timeouts and split-vote mitigation.',
          actionItem: 'Implement a minimal Raft state-machine simulation.',
          duration: '3.0 hrs',
          isCompleted: false,
        },
      ],
    },
    {
      id: 'm-2',
      weekRange: 'Week 3 - 4',
      title: 'AWS Well-Architected Framework & VPC Networking',
      description: 'Multi-AZ VPCs, Transit Gateways, and Direct Connect routing.',
      duration: '18 hrs',
      isCompleted: true,
      category: 'Cloud',
      dailyTasks: [
        {
          id: 'd3',
          dayNumber: 1,
          dayLabel: 'Day 1',
          title: 'VPC Subnetting & CIDR Block Allocation',
          learningFocus: 'RFC 1918 private networking guidelines.',
          actionItem: 'Write Terraform module for 3-tier VPC.',
          duration: '2.5 hrs',
          isCompleted: true,
        },
      ],
    },
  ],
};

describe('TrackRoadmapPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    vi.mocked(useRoadmapGeneration).mockReturnValue({ generation: null, refresh: vi.fn() });
    // Reset global fetch mock
    global.fetch = vi.fn();
  });

  it('renders empty state when no target path or roadmap is set', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => null,
    } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(
        screen.getByText('No Target Career Path Selected Yet'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText('Explore & Select Career Path'),
    ).toBeInTheDocument();
  });

  it('shows the real generation stages and refreshes the roadmap list after completion', async () => {
    const generation: RoadmapGeneration = {
      id: 'generation',
      pathId: 'new-path',
      targetRole: 'Platform Engineer',
      status: 'GENERATING',
      roadmapId: null,
    };
    const refresh = vi.fn();
    vi.mocked(useRoadmapGeneration).mockReturnValue({ generation, refresh });
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => mockRoadmapData,
    } as Response);

    const { rerender } = render(<TrackRoadmapPage />);
    expect(screen.getByText('Building your roadmap')).toBeInTheDocument();
    expect(screen.getByText('Platform Engineer')).toBeInTheDocument();
    expect(screen.getByText('Drafting sprints and tasks')).toHaveAttribute('aria-current', 'step');
    await screen.findByText('Distributed Systems & Consensus Fundamentals');

    vi.mocked(useRoadmapGeneration).mockReturnValue({
      generation: { ...generation, status: 'SAVING' }, refresh,
    });
    rerender(<TrackRoadmapPage />);
    expect(screen.getByText('Saving your roadmap')).toHaveAttribute('aria-current', 'step');

    const beforeCompletion = vi.mocked(global.fetch).mock.calls.length;
    vi.mocked(useRoadmapGeneration).mockReturnValue({
      generation: { ...generation, status: 'COMPLETED', roadmapId: 'rm-2' }, refresh,
    });
    rerender(<TrackRoadmapPage />);
    expect(screen.getByText('Roadmap ready')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open new roadmap' })).toBeInTheDocument();
    await waitFor(() => {
      expect(vi.mocked(global.fetch).mock.calls.length).toBeGreaterThan(beforeCompletion);
    });
  });

  it('loads roadmap from API and displays milestones and daily tasks', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRoadmapData,
    } as unknown as Response);

    render(<TrackRoadmapPage />);

    // Target role is displayed
    await waitFor(() => {
      expect(
        screen.getAllByText('Cloud Solutions Architect').length,
      ).toBeGreaterThan(0);
    });

    // Milestone titles rendered
    expect(
      screen.getByText('Distributed Systems & Consensus Fundamentals'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('AWS Well-Architected Framework & VPC Networking'),
    ).toBeInTheDocument();

    // Verify first active milestone starts expanded showing daily tasks
    expect(
      screen.getByText('CAP Theorem & PACELC Trade-off Deep Dive'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Raft Consensus Protocol & Leader Election'),
    ).toBeInTheDocument();

    // Verify concepts & lab sections rendered
    expect(screen.getAllByText('Concepts & Theory').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Hands-on Lab Exercise').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Study consistency models and network partition scenarios.'),
    ).toBeInTheDocument();
  });

  it('adds weekly projects and tutorial searches to a previously saved sprint', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRoadmapData,
    } as Response);

    render(<TrackRoadmapPage />);
    const projects = await screen.findByRole('region', { name: 'Weekly mini-projects' });
    expect(within(projects).getByText('Week 1')).toBeInTheDocument();
    expect(within(projects).getByText('Week 2')).toBeInTheDocument();
    expect(within(projects).getByText(/Draft a short engineering RFC/)).toBeInTheDocument();

    const searches = screen.getAllByRole('link', { name: /Search for a tutorial/ });
    expect(searches).toHaveLength(2);
    expect(new URL(searches[0].getAttribute('href')!).searchParams.get('q'))
      .toBe('CAP Theorem & PACELC Trade-off Deep Dive tutorial');
  });

  it('shows saved project details and topic-specific learning links', async () => {
    const first = mockRoadmapData.milestones[0];
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ...mockRoadmapData,
        milestones: [{
          ...first,
          weekRange: 'Week 3 - 4',
          dailyTasks: [{ ...first.dailyTasks[0], title: 'VPC Peering vs. AWS Transit Gateway' }],
          weeklyProjects: [
            {
              title: 'Design a two-VPC network',
              brief: 'Draw the routes between two private networks.',
              deliverable: 'A network diagram and route table.',
              successCheck: 'Only the intended subnets can exchange traffic.',
            },
            {
              title: 'Add a third VPC',
              brief: 'Extend your design to a hub and spoke.',
              deliverable: 'A revised diagram and a decision record.',
              successCheck: 'The shared services VPC stays reachable from both spokes.',
            },
          ],
        }],
      }),
    } as Response);

    render(<TrackRoadmapPage />);
    const projects = await screen.findByRole('region', { name: 'Weekly mini-projects' });
    expect(within(projects).getByText('Week 3')).toBeInTheDocument();
    expect(within(projects).getByText('Week 4')).toBeInTheDocument();
    expect(within(projects).getByText('A network diagram and route table.')).toBeInTheDocument();
    expect(within(projects).getByText('Only the intended subnets can exchange traffic.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /AWS Transit Gateway walkthrough/ }))
      .toHaveAttribute('href', expect.stringContaining('docs.aws.amazon.com/vpc/latest/tgw/'));
    expect(screen.getByRole('link', { name: /AWS VPC peering guide/ }))
      .toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('toggles individual daily tasks and calls the API endpoint', async () => {
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockRoadmapData,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          milestone: { id: 'm-1', isCompleted: false },
          progressPercent: 66,
        }),
      } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(
        screen.getByText('Raft Consensus Protocol & Leader Election'),
      ).toBeInTheDocument();
    });

    // Find and click the checkbox for Day 2
    const taskCheckbox = screen.getByLabelText(
      'Toggle Day 2: Raft Consensus Protocol & Leader Election',
    );
    expect(taskCheckbox).not.toBeChecked();

    fireEvent.click(taskCheckbox);

    // Optimistically checked
    expect(taskCheckbox).toBeChecked();

    // Verify PATCH was sent to task toggle endpoint
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/roadmap/milestones/m-1/tasks/d2/toggle'),
      expect.objectContaining({
        method: 'PATCH',
      }),
    );
  });

  it('toggles full milestone completion state and calls API endpoint', async () => {
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockRoadmapData,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          milestone: { id: 'm-1', isCompleted: true },
          progressPercent: 100,
        }),
      } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(
        screen.getByText('Distributed Systems & Consensus Fundamentals'),
      ).toBeInTheDocument();
    });

    const sprintCheckbox = screen.getByLabelText(
      'Mark sprint Distributed Systems & Consensus Fundamentals as completed',
    );
    expect(sprintCheckbox).not.toBeChecked();

    fireEvent.click(sprintCheckbox);

    expect(sprintCheckbox).toBeChecked();

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/roadmap/milestones/m-1/toggle'),
      expect.objectContaining({
        method: 'PATCH',
      }),
    );
  });

  it('filters milestones by All, In Progress, and Completed', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRoadmapData,
    } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(
        screen.getByText('Distributed Systems & Consensus Fundamentals'),
      ).toBeInTheDocument();
    });

    // Click "Completed" filter
    fireEvent.click(screen.getByRole('button', { name: /Completed \(1\)/i }));

    // Completed milestone is present
    expect(
      screen.getByText('AWS Well-Architected Framework & VPC Networking'),
    ).toBeInTheDocument();

    // In-progress milestone is filtered out
    expect(
      screen.queryByText('Distributed Systems & Consensus Fundamentals'),
    ).not.toBeInTheDocument();

    // Click "In Progress" filter
    fireEvent.click(screen.getByRole('button', { name: /In Progress \(1\)/i }));

    expect(
      screen.getByText('Distributed Systems & Consensus Fundamentals'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('AWS Well-Architected Framework & VPC Networking'),
    ).not.toBeInTheDocument();
  });

  it('renders multi-roadmap switcher tabs and switches active roadmap', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRoadmapData,
    } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(screen.getByText('Active Roadmaps (2):')).toBeInTheDocument();
      expect(screen.getAllByText('Cloud Solutions Architect').length).toBeGreaterThan(0);
      expect(screen.getByText('AI / ML Platform Engineer')).toBeInTheDocument();
    });

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ...mockRoadmapData,
        id: 'rm-2',
        targetRole: 'AI / ML Platform Engineer',
        progressPercent: 45,
      }),
    } as unknown as Response);

    const aiTab = screen.getByRole('button', { name: /AI \/ ML Platform Engineer/i });
    fireEvent.click(aiTab);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('roadmapId=rm-2'),
        expect.anything(),
      );
    });
  });

  it('displays transparent error card when roadmap API fails (zero fallback)', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => ({ message: 'Roadmap engine failure' }),
    } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(
        screen.getByText('Roadmap Synchronization Error'),
      ).toBeInTheDocument();
      expect(screen.getByText('Roadmap engine failure')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Retry Synchronization/i }),
      ).toBeInTheDocument();
    });
  });

  it('sends Authorization Bearer token from NextAuth session on roadmap load and task toggle', async () => {
    localStorage.clear();
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: {
          id: 'user-prod-99',
          name: 'Prod User',
          email: 'prod@example.com',
          apiToken: 'prod-jwt-token-xyz',
        },
        expires: '2099-01-01',
      },
      status: 'authenticated',
      update: vi.fn(),
    });

    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockRoadmapData,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          milestone: { id: 'm-1', isCompleted: false },
          progressPercent: 66,
        }),
      } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/roadmap'),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer prod-jwt-token-xyz',
            'x-user-id': 'user-prod-99',
          }),
        }),
      );
    });

    const taskCheckbox = await screen.findByLabelText(
      'Toggle Day 2: Raft Consensus Protocol & Leader Election',
    );
    fireEvent.click(taskCheckbox);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/roadmap/milestones/m-1/tasks/d2/toggle'),
        expect.objectContaining({
          method: 'PATCH',
          headers: expect.objectContaining({
            Authorization: 'Bearer prod-jwt-token-xyz',
            'x-user-id': 'user-prod-99',
          }),
        }),
      );
    });
  });
});
