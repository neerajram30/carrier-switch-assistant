import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from 'next-auth/react';
import { TrackRoadmapPage } from './TrackRoadmapPage';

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

const legacyRoadmap = {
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

const mockRoadmapData = {
  ...legacyRoadmap,
  milestones: legacyRoadmap.milestones.map((milestone) => ({
    ...milestone,
    dailyTasks: milestone.dailyTasks.map((task) => ({
      ...task,
      steps: [
        {
          id: 'concept',
          title: 'Concepts & Theory',
          instruction: task.learningFocus,
          complete: task.isCompleted,
        },
        {
          id: 'lab',
          title: 'Hands-on Lab Exercise',
          instruction: task.actionItem,
          complete: task.isCompleted,
        },
      ],
    })),
  })),
};
const completedSprint = {
  ...mockRoadmapData.milestones[0],
  isCompleted: true,
  dailyTasks: mockRoadmapData.milestones[0].dailyTasks.map((task) => ({
    ...task,
    isCompleted: true,
    steps: task.steps.map((step) => ({ ...step, complete: true })),
  })),
};

describe('TrackRoadmapPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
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
      screen.getByText('Analyze heartbeat timeouts and split-vote mitigation.'),
    ).toBeInTheDocument();
  });

  it('loads legacy missions without checklist steps and saves whole-mission progress', async () => {
    const legacySprint = legacyRoadmap.milestones[0];
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => legacyRoadmap,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          milestone: {
            ...legacySprint,
            isCompleted: true,
            dailyTasks: legacySprint.dailyTasks.map((task) => ({ ...task, isCompleted: true })),
          },
          progressPercent: 100,
        }),
      } as Response);

    render(<TrackRoadmapPage />);

    const taskCheckbox = await screen.findByRole('checkbox', {
      name: 'Toggle Day 2: Raft Consensus Protocol & Leader Election',
    });
    expect(taskCheckbox).not.toBeChecked();
    expect(screen.getByText(legacySprint.dailyTasks[1].learningFocus)).toBeInTheDocument();
    expect(screen.getByText(legacySprint.dailyTasks[1].actionItem)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete step' })).not.toBeInTheDocument();

    fireEvent.click(taskCheckbox);

    await waitFor(() => expect(taskCheckbox).toBeChecked());
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/roadmap/milestones/m-1/tasks/d2/toggle'),
      expect.objectContaining({ method: 'PATCH' }),
    );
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
          milestone: completedSprint,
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

    await waitFor(() => expect(screen.getByText('2/2 missions')).toBeInTheDocument());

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
          milestone: completedSprint,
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

    await waitFor(() => expect(sprintCheckbox).toBeChecked());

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

  it('keeps a failed step open, retries the save, and resumes at the saved step on return', async () => {
    const sprint = mockRoadmapData.milestones[0];
    const savedSprint = {
      ...sprint,
      dailyTasks: sprint.dailyTasks.map((task) =>
        task.id === 'd2'
          ? {
              ...task,
              steps: task.steps.map((step) => ({ ...step, complete: step.id === 'concept' })),
            }
          : task,
      ),
    };
    const response = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;
    vi.mocked(fetch)
      .mockResolvedValueOnce(response(mockRoadmapData))
      .mockResolvedValueOnce(response({ message: 'Please retry this step.' }, false))
      .mockResolvedValueOnce(response({ milestone: savedSprint, progressPercent: 33 }))
      .mockResolvedValueOnce(response({ ...mockRoadmapData, milestones: [savedSprint] }));
    const first = render(<TrackRoadmapPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Complete step' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please retry this step.');
    expect(screen.getByText('0 of 2 steps complete')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Complete step' }));
    expect(await screen.findByText('1 of 2 steps complete')).toBeVisible();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/m-1/tasks/d2/steps/concept'),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ complete: true, values: [] }),
      }),
    );
    first.unmount();
    render(<TrackRoadmapPage />);
    expect(
      await screen.findByText('Implement a minimal Raft state-machine simulation.'),
    ).toBeVisible();
    expect(screen.getByText('1 of 2 steps complete')).toBeVisible();
  });

  it('renders multi-roadmap switcher tabs and switches active roadmap', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRoadmapData,
    } as unknown as Response);

    render(<TrackRoadmapPage />);

    await waitFor(() => {
      expect(screen.getByText('Switch roadmap')).toBeInTheDocument();
      expect(screen.getAllByText('Cloud Solutions Architect').length).toBeGreaterThan(0);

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

    fireEvent.click(screen.getByText('Switch roadmap'));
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
          milestone: completedSprint,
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
