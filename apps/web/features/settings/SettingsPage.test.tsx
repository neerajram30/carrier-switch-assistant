import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSession } from "next-auth/react";
import { SettingsPage } from "./SettingsPage";
import { SETTINGS_STORAGE_KEY } from "./types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/settings",
}));

function mockAdminSession() {
  vi.mocked(useSession).mockReturnValue({
    data: {
      user: {
        id: "admin-1",
        name: "Workspace Admin",
        email: "admin@example.com",
        role: "admin",
        tier: "free",
      },
      expires: new Date(Date.now() + 86400000).toISOString(),
    },
    status: "authenticated",
    update: vi.fn(),
  });
}

describe("SettingsPage", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    delete process.env.NEXT_PUBLIC_ADMIN_EMAIL;
    delete process.env.NEXT_PUBLIC_ADMIN_EMAILS;
    global.fetch = vi.fn().mockRejectedValue(
      new Error("API disabled in SettingsPage unit test"),
    ) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("blocks non-admin users from configuring models and hides the configured admin address", () => {
    process.env.NEXT_PUBLIC_ADMIN_EMAIL = "admin@example.com";

    vi.mocked(useSession).mockReturnValue({
      data: {
        user: {
          id: "user-1",
          name: "Alex Morgan",
          email: "dev-user@example.com",
          role: "user",
          tier: "free",
        },
        expires: new Date(Date.now() + 86400000).toISOString(),
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<SettingsPage />);

    expect(
      screen.getByText("Administrator Access Required"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/admin@example\.com/i)).not.toBeInTheDocument();
    expect(screen.getByText("Free Plan")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Gemini API Key/i)).not.toBeInTheDocument();
  });

  it("allows admin users to configure Gemini models for Free and Premium users", () => {
    mockAdminSession();

    render(<SettingsPage />);

    expect(screen.getByText("Free Users")).toBeInTheDocument();
    expect(screen.getByText("Premium Users")).toBeInTheDocument();
    expect(screen.getByText("Free Users Model")).toBeInTheDocument();
    expect(screen.getByText("Premium Users Model")).toBeInTheDocument();
    expect(screen.getAllByText("Google Gemini").length).toBe(2);
    expect(screen.getAllByText("Gemini only").length).toBe(2);
    expect(screen.queryByText("Admin Console")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Reset Defaults/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Return to Dashboard/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Integrate Google Gemini models with API keys/i),
    ).not.toBeInTheDocument();
  });

  it("validates live model communication on submit for Free and Premium tiers independently", async () => {
    mockAdminSession();

    const validateMock = vi.fn().mockResolvedValue({
      ok: true,
      modelId: "gemini-2.5-pro",
      latencyMs: 142,
      replyPreview: "OK",
      validatedAt: "2026-12-03T00:00:00.000Z",
    });

    render(<SettingsPage validateModelFn={validateMock} />);

    const freeModelSelect = screen.getByLabelText("Gemini Model", {
      selector: "#free-model-select",
    });
    fireEvent.change(freeModelSelect, {
      target: { value: "gemini-2.5-flash" },
    });

    const freeKeyInput = screen.getByLabelText("Gemini API Key", {
      selector: "#free-api-key-input",
    });
    fireEvent.change(freeKeyInput, {
      target: { value: "AIzaSyFreeTierTestKey123" },
    });

    const submitFreeBtn = screen.getByRole("button", {
      name: /Validate & Save Free Tier/i,
    });
    fireEvent.click(submitFreeBtn);

    await waitFor(() => {
      expect(validateMock).toHaveBeenCalledWith({
        modelId: "gemini-2.5-flash",
        apiKey: "AIzaSyFreeTierTestKey123",
      });
    });

    expect(
      await screen.findByText(/Verified · gemini-2\.5-flash \(142 ms\)/i, undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();

    const stored = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) || "{}",
    );
    expect(stored.free.modelId).toBe("gemini-2.5-flash");
    expect(stored.free.apiKeyPreview).toBe("AIza••••y123");
  });

  it("displays validation error when Gemini model communication fails", async () => {
    mockAdminSession();

    const validateMock = vi.fn().mockResolvedValue({
      ok: false,
      modelId: "gemini-2.5-pro",
      error: "Gemini rejected the API key or request parameters.",
    });

    render(<SettingsPage validateModelFn={validateMock} />);

    const premiumKeyInput = screen.getByLabelText("Gemini API Key", {
      selector: "#premium-api-key-input",
    });
    fireEvent.change(premiumKeyInput, {
      target: { value: "AIzaSyInvalidKey123456" },
    });

    const submitPremiumBtn = screen.getByRole("button", {
      name: /Validate & Save Premium Tier/i,
    });
    fireEvent.click(submitPremiumBtn);

    expect(
      await screen.findByText("Model Validation Failed", undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Gemini rejected the API key or request parameters."),
    ).toBeInTheDocument();
  });

  it("loads and saves tier configs through backend API functions when provided", async () => {
    mockAdminSession();

    const fetchMock = vi.fn().mockResolvedValue({
      free: {
        tier: "free",
        provider: "gemini",
        modelId: "gemini-2.5-flash-lite",
        apiKeyPreview: "AIza••••1111",
        isConfigured: true,
        validatedAt: "2026-12-03T00:00:00.000Z",
        latencyMs: 110,
      },
      premium: {
        tier: "premium",
        provider: "gemini",
        modelId: "gemini-2.5-pro",
        apiKeyPreview: null,
        isConfigured: false,
        validatedAt: null,
        latencyMs: null,
      },
    });

    const saveMock = vi.fn().mockResolvedValue({
      tier: "premium",
      provider: "gemini",
      modelId: "gemini-2.5-pro",
      apiKeyPreview: "AIza••••9999",
      isConfigured: true,
      validatedAt: "2026-12-03T00:01:00.000Z",
      latencyMs: 95,
      modelResponsePreview: "OK",
    });

    render(<SettingsPage fetchConfigsFn={fetchMock} saveConfigFn={saveMock} />);

    expect(
      await screen.findByText(/Verified · gemini-2\.5-flash-lite \(110 ms\)/i),
    ).toBeInTheDocument();

    const premiumKeyInput = screen.getByLabelText("Gemini API Key", {
      selector: "#premium-api-key-input",
    });
    fireEvent.change(premiumKeyInput, {
      target: { value: "AIzaSyBackendKey9999" },
    });

    const submitPremiumBtn = screen.getByRole("button", {
      name: /Validate & Save Premium Tier/i,
    });
    fireEvent.click(submitPremiumBtn);

    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith("premium", {
        modelId: "gemini-2.5-pro",
        apiKey: "AIzaSyBackendKey9999",
      });
    });

    expect(
      await screen.findByText(/Verified · gemini-2\.5-pro \(95 ms\)/i),
    ).toBeInTheDocument();
  });

  it("exposes custom model input directly on Premium tier and submits the custom model ID", async () => {
    mockAdminSession();

    const saveMock = vi.fn().mockResolvedValue({
      tier: "premium",
      provider: "gemini",
      modelId: "gemini-3.8-flash",
      apiKeyPreview: "AIza••••8888",
      isConfigured: true,
      validatedAt: "2026-12-10T00:00:00.000Z",
      latencyMs: 80,
      modelResponsePreview: "OK",
    });

    render(<SettingsPage saveConfigFn={saveMock} />);

    const premiumCustomInput = screen.getByLabelText(
      "Custom Gemini Model ID (Optional)",
      { selector: "#premium-custom-model-input" },
    );
    expect(premiumCustomInput).toBeInTheDocument();

    fireEvent.change(premiumCustomInput, {
      target: { value: "gemini-3.8-flash" },
    });

    const premiumKeyInput = screen.getByLabelText("Gemini API Key", {
      selector: "#premium-api-key-input",
    });
    fireEvent.change(premiumKeyInput, {
      target: { value: "AIzaSyCustomPremium8888" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Validate & Save Premium Tier/i }),
    );

    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith("premium", {
        modelId: "gemini-3.8-flash",
        apiKey: "AIzaSyCustomPremium8888",
      });
    });
  });
});
