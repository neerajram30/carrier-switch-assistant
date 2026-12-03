import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InternalNavbar } from './InternalNavbar';
import { SidebarProvider, useSidebar } from './SidebarContext';

const mockPush = vi.fn();
let mockPathname = '/';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => mockPathname,
}));

function SidebarConsumer() {
  const { isOpen } = useSidebar();
  return <div data-testid="sidebar-state">{isOpen ? 'open' : 'closed'}</div>;
}

describe('InternalNavbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname = '/';
  });

  it('renders compact navbar containing only the breadcrumb', () => {
    render(<InternalNavbar />);

    const navbar = screen.getByTestId('internal-navbar');
    expect(navbar).toBeInTheDocument();
    expect(navbar).toHaveStyle({ height: '42px' });
    expect(navbar).toHaveStyle({ backdropFilter: 'blur(10px)' });

    // Breadcrumb items
    expect(screen.getByText('Career Switch Assistant')).toBeInTheDocument();
    expect(screen.getByText('Dashboard Overview')).toBeInTheDocument();

    // Verify mobile toggle button is present
    expect(screen.getByRole('button', { name: /toggle navigation menu/i })).toBeInTheDocument();
    // Desktop toggle button is hidden when sidebar is open to avoid duplicate buttons (AppSidebar header contains the collapse button)
    expect(screen.queryByRole('button', { name: /collapse sidebar/i })).not.toBeInTheDocument();

    // Verify no user profile or action items are populated on navbar
    expect(screen.queryByLabelText(/View system status/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/User Profile Menu/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Re-upload resume/i)).not.toBeInTheDocument();
  });

  it('infers section label from pathname dynamically', () => {
    mockPathname = '/explore';
    render(<InternalNavbar />);
    expect(screen.getByText('Explore Paths')).toBeInTheDocument();
  });

  it('infers Settings label when pathname is /dashboard/settings', () => {
    mockPathname = '/dashboard/settings';
    render(<InternalNavbar />);
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders custom title override when provided in breadcrumb', () => {
    render(<InternalNavbar title="Career Diagnostic" />);
    expect(screen.getByText('Career Diagnostic')).toBeInTheDocument();
  });

  it('toggles sidebar state when mobile hamburger button or desktop button is clicked', () => {
    render(
      <SidebarProvider>
        <InternalNavbar />
        <SidebarConsumer />
      </SidebarProvider>,
    );

    const hamburgerBtn = screen.getByRole('button', { name: /toggle navigation menu/i });
    const stateEl = screen.getByTestId('sidebar-state');

    // Initially open on desktop
    expect(stateEl.textContent).toBe('open');

    // Click hamburger button to toggle closed
    fireEvent.click(hamburgerBtn);
    expect(stateEl.textContent).toBe('closed');

    // Click desktop collapse/open button to toggle open again
    const desktopBtn = screen.getByRole('button', { name: /open sidebar/i });
    fireEvent.click(desktopBtn);
    expect(stateEl.textContent).toBe('open');
  });
});
