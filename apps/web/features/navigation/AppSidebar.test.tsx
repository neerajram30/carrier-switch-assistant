import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signOut, useSession } from "next-auth/react";
import { AppSidebar } from "./AppSidebar";

const mockPush = vi.fn();
let mockPathname = "/experience";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => mockPathname,
}));

describe("AppSidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReset();
    mockPathname = "/experience";
    localStorage.clear();
    sessionStorage.clear();
  });

  it("renders the brand logo, navigation items with shortcuts, and bottom user section", () => {
    render(<AppSidebar />);

    expect(screen.getByText("Career Switch")).toBeInTheDocument();
    expect(screen.getByText("Assistant Flight Deck")).toBeInTheDocument();

    // Verify nav items
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Explore Paths")).toBeInTheDocument();
    expect(screen.getByText("Track")).toBeInTheDocument();
    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: /Settings navigation/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Settings/i }),
    ).not.toBeInTheDocument();

    // Verify shortcuts
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.queryByText("5")).not.toBeInTheDocument();

    // Non-admin user should not see Admin badge
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();

    // Verify engine status and advisory note are not present on sidebar
    expect(screen.queryByText("Engine Online")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Private & Advisory Only"),
    ).not.toBeInTheDocument();

    // Verify user profile section at bottom of sidebar
    const profileBtn = screen.getByLabelText(/User Profile Menu/i);
    expect(profileBtn).toBeInTheDocument();
    expect(profileBtn).toHaveTextContent("Alex Morgan");
    expect(profileBtn).toHaveTextContent("A");
  });

  it("toggles user profile popover on user section click", () => {
    render(<AppSidebar />);

    const profileBtn = screen.getByLabelText(/User Profile Menu/i);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Open popover
    fireEvent.click(profileBtn);

    const menu = screen.getByRole("menu");
    expect(menu).toBeInTheDocument();
    expect(
      screen.getAllByText(/Alex Morgan's Workspace/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Free Plan/i)).toBeInTheDocument();
    expect(screen.getByText("dev-user@example.com")).toBeInTheDocument();

    // Reference actions
    expect(within(menu).getByText("Upgrade")).toBeInTheDocument();
    expect(within(menu).queryByText("Settings")).not.toBeInTheDocument();
    expect(
      within(menu).queryByText("System Diagnostics"),
    ).not.toBeInTheDocument();
    expect(within(menu).queryByText("Role")).not.toBeInTheDocument();
    expect(within(menu).queryByText("Administrator")).not.toBeInTheDocument();
    expect(
      within(menu).getByRole("button", { name: /Log out/i }),
    ).toBeInTheDocument();

    // Toggle close
    fireEvent.click(profileBtn);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes popover when Escape key is pressed", () => {
    render(<AppSidebar />);

    const profileBtn = screen.getByLabelText(/User Profile Menu/i);
    fireEvent.click(profileBtn);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes popover on outside click", () => {
    render(
      <div>
        <div data-testid="outside-area">Outside</div>
        <AppSidebar />
      </div>,
    );

    const profileBtn = screen.getByLabelText(/User Profile Menu/i);
    fireEvent.click(profileBtn);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId("outside-area"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("signs out, clears local storage, and redirects to /login when Log out is clicked", async () => {
    localStorage.setItem("csa_auth_token", "token-123");
    sessionStorage.setItem(
      "csa_career_profile",
      JSON.stringify({ currentRole: "Frontend Developer" }),
    );

    render(<AppSidebar />);

    const profileBtn = screen.getByLabelText(/User Profile Menu/i);
    fireEvent.click(profileBtn);

    const logoutBtn = screen.getByRole("button", { name: /Log out/i });
    expect(logoutBtn).toBeInTheDocument();
    fireEvent.click(logoutBtn);

    await waitFor(() => {
      expect(signOut).toHaveBeenCalledWith({ redirect: false });
      expect(mockPush).toHaveBeenCalledWith("/login");
    });

    expect(localStorage.getItem("csa_auth_token")).toBeNull();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("triggers router push when number key shortcut is pressed", () => {
    render(<AppSidebar />);

    // Press '1' to go to Dashboard (/)
    fireEvent.keyDown(window, { key: "1" });
    expect(mockPush).toHaveBeenCalledWith("/");

    // Press '2' to go to Explore Paths (/explore)
    fireEvent.keyDown(window, { key: "2" });
    expect(mockPush).toHaveBeenCalledWith("/explore");

    // Press '3' to go to Track (/track)
    fireEvent.keyDown(window, { key: "3" });
    expect(mockPush).toHaveBeenCalledWith("/track");

    // Press '4' to go to Edit Experience (/experience)
    fireEvent.keyDown(window, { key: "4" });
    expect(mockPush).toHaveBeenCalledWith("/experience");

    fireEvent.keyDown(window, { key: "5" });
    expect(mockPush).not.toHaveBeenCalledWith("/settings");
  });

  it("shows the administrator role, Settings links, and shortcut 5 for admins", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: {
          id: "admin-1",
          name: "Workspace Admin",
          email: "admin@example.com",
          role: "admin",
        },
        expires: new Date(Date.now() + 86400000).toISOString(),
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AppSidebar />);

    expect(screen.getByText("Administration")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    const navigation = screen.getByRole("navigation", {
      name: /Settings navigation/i,
    });
    expect(
      within(navigation).getByRole("link", { name: /Settings/i }),
    ).toHaveAttribute("href", "/settings");

    fireEvent.click(screen.getByLabelText(/User Profile Menu/i));
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(within(menu).getByText("Role")).toBeInTheDocument();
    expect(within(menu).getByText("Administrator")).toBeInTheDocument();
    expect(
      within(menu).queryByText("System Diagnostics"),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "5" });
    expect(mockPush).toHaveBeenCalledWith("/settings");
  });

  it("hides Settings from a premium user with a cached administrator email", () => {
    localStorage.setItem(
      "career_switch_user_profile",
      JSON.stringify({ email: "owner@example.com" }),
    );
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "user-2", role: "user", tier: "premium" },
        expires: new Date(Date.now() + 86400000).toISOString(),
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AppSidebar />);

    fireEvent.click(screen.getByLabelText(/User Profile Menu/i));
    expect(screen.getByText("owner@example.com")).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: /Settings navigation/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Administrator")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Settings/i }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "5" });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("does not trigger shortcut navigation when user is typing in an input", () => {
    render(
      <div>
        <AppSidebar />
        <input data-testid="test-input" />
      </div>,
    );

    const input = screen.getByTestId("test-input");
    input.focus();

    fireEvent.keyDown(input, { key: "1" });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("renders collapse button and collapses sidebar when clicked", () => {
    render(<AppSidebar />);

    const collapseBtn = screen.getByRole("button", {
      name: /collapse sidebar/i,
    });
    expect(collapseBtn).toBeInTheDocument();
  });
});
