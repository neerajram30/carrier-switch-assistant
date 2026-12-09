import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import LandingLoginPage from '../features/landing/LandingLoginPage';
import LoginPage from '../app/login/page';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe('Landing & Login Page Unit and Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: { id: 'user-1', name: 'Alex Morgan', email: 'test.user@company.org' },
        token: 'mock-token',
      }),
    } as Response);
  });

  it('renders elegant focused login interface without marketing jargons', () => {
    render(<LoginPage />);

    // Header & Greeting
    expect(
      screen.getByRole('heading', { name: /Welcome back/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Please enter your details.')).toBeInTheDocument();

    // Form inputs and Controls
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument();
    expect(screen.getByText('Remember for 30 days')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Login$/i })).toBeInTheDocument();

    // OAuth buttons intentionally omitted from UI in this iteration
    expect(screen.queryByText(/OR SIGN IN WITH/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign in with Google/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign in with GitHub/i })).not.toBeInTheDocument();

    // Signup navigation
    expect(screen.getByText(/Don't have an account\?/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign up/i })).toHaveAttribute('href', '/signup');

    // Branding and Status
    expect(screen.getByText('Career Switch Assistant')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Systems Operational/i })).toBeInTheDocument();
  });

  it('toggles password visibility with the eye icon button', () => {
    render(<LandingLoginPage />);

    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const toggleButton = screen.getByRole('button', { name: /Show password/i });

    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');

    const hideButton = screen.getByRole('button', { name: /Hide password/i });
    fireEvent.click(hideButton);
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('validates email input and shows error message for empty or invalid email', async () => {
    render(<LandingLoginPage />);

    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /^Login$/i });

    // Empty email test
    fireEvent.change(emailInput, { target: { value: '' } });
    fireEvent.click(submitButton);

    expect(screen.getByText('Please enter your email address')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();

    // Invalid email test
    fireEvent.change(emailInput, { target: { value: 'invalid-email-format' } });
    fireEvent.click(submitButton);

    expect(screen.getByText('Please enter a valid email format')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('navigates to /onboarding upon valid login submission and triggers callback', async () => {
    const handleLoginSuccess = vi.fn();
    render(<LandingLoginPage onLoginSuccess={handleLoginSuccess} />);

    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /^Login$/i });

    fireEvent.change(emailInput, { target: { value: 'test.user@company.org' } });
    fireEvent.change(passwordInput, { target: { value: 'securePass123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(handleLoginSuccess).toHaveBeenCalledWith('test.user@company.org', 'Alex Morgan');
      expect(mockPush).toHaveBeenCalledWith('/onboarding');
    });
  });

  it('navigates to / upon valid login when user is an existing user with profile', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: { id: 'user-existing', name: 'Alex Morgan', email: 'existing@company.org', hasProfile: true },
        token: 'mock-token',
      }),
    } as Response);

    const handleLoginSuccess = vi.fn();
    render(<LandingLoginPage onLoginSuccess={handleLoginSuccess} />);

    fireEvent.change(screen.getByPlaceholderText('Enter your email'), { target: { value: 'existing@company.org' } });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: 'securePass123' } });
    fireEvent.click(screen.getByRole('button', { name: /^Login$/i }));

    await waitFor(() => {
      expect(handleLoginSuccess).toHaveBeenCalledWith('existing@company.org', 'Alex Morgan');
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('supports quick demo fill button', async () => {
    const handleLoginSuccess = vi.fn();
    render(<LandingLoginPage onLoginSuccess={handleLoginSuccess} />);

    const demoFillButton = screen.getByRole('button', { name: /Demo fill/i });
    fireEvent.click(demoFillButton);

    await waitFor(() => {
      expect(handleLoginSuccess).toHaveBeenCalledWith('dev-user@example.com', 'Alex Morgan');
      expect(mockPush).toHaveBeenCalledWith('/onboarding');
    });
  });

  it('displays error message when login API returns 401 Unauthorized', async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Invalid email or password' }),
    });

    try {
      render(<LandingLoginPage />);

      fireEvent.change(screen.getByPlaceholderText('Enter your email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
        target: { value: 'wrongPassword' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Login$/i }));

      await waitFor(() => {
        expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: /^Login$/i })).not.toBeDisabled();
      expect(mockPush).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('displays error and resets loading state when login API returns 500', async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ statusCode: 500, message: 'Internal server error' }),
    });

    try {
      render(<LandingLoginPage />);

      fireEvent.change(screen.getByPlaceholderText('Enter your email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
        target: { value: 'somePassword' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Login$/i }));

      await waitFor(() => {
        expect(
          screen.getByText('Server error while signing in. Please try again.'),
        ).toBeInTheDocument();
      });
      const loginBtn = screen.getByRole('button', { name: /^Login$/i });
      expect(loginBtn).not.toBeDisabled();
      expect(screen.queryByText(/Logging in\.\.\./i)).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });
});
