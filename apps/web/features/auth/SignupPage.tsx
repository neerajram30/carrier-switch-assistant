'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

interface SignupPageProps {
  onSignupSuccess?: (email: string, name: string) => void;
}

export default function SignupPage({ onSignupSuccess }: SignupPageProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const performSignup = async (targetEmail: string, targetName: string, targetPass: string) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    const apiUrl = (
      process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
    ).replace(/\/+$/, '');

    try {
      const res = await fetch(`${apiUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: targetName,
          email: targetEmail,
          password: targetPass,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const rawMsg = Array.isArray(errorData.message)
          ? errorData.message[0]
          : errorData.message;
        const fallbackMsg =
          res.status === 409
            ? 'An account with this email already exists'
            : res.status >= 500
              ? 'Server error while creating account. Please try again.'
              : 'Failed to create account';
        setErrorMessage(res.status >= 500 ? fallbackMsg : rawMsg || fallbackMsg);
        setIsSubmitting(false);
        return;
      }

      const data = await res.json().catch(() => ({}));
      const authToken = data.accessToken || data.token;
      if (authToken) {
        try {
          localStorage.setItem('csa_auth_token', authToken);
        } catch {
          // ignore
        }
      }
      if (data.user?.id) {
        try {
          localStorage.setItem('csa_user_id', data.user.id);
        } catch {
          // ignore
        }
      }

      // Synchronize NextAuth session on successful registration
      try {
        const { signIn } = await import('next-auth/react');
        await signIn('credentials', {
          email: targetEmail,
          password: targetPass,
          redirect: false,
        });
      } catch {
        // ignore in test or offline mode
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        setErrorMessage('Unable to connect to authentication server. Please try again.');
        setIsSubmitting(false);
        return;
      }
      // In development or when API is unreachable, fall back gracefully
    }

    if (onSignupSuccess) {
      onSignupSuccess(targetEmail, targetName);
    }

    // Set stored user info in localStorage for client profile sync
    try {
      localStorage.setItem(
        'career_switch_user_profile',
        JSON.stringify({
          name: targetName,
          email: targetEmail,
          currentRole: '',
          targetRole: '',
        }),
      );
    } catch {
      // Ignore localStorage availability issues in tests/sandboxes
    }

    setTimeout(() => {
      setIsSubmitting(false);
      router.push('/onboarding');
    }, 280);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Please enter your full name');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email format');
      return;
    }

    if (!password || password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    performSignup(trimmedEmail, trimmedName, password);
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 overflow-hidden bg-[#0a0b12] text-[#F8FAFC] selection:bg-indigo-500/30">
      {/* Background Ambient Curved Horizon Glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ contain: 'paint' }} aria-hidden="true">
        <div
          className="absolute -bottom-[420px] left-1/2 -translate-x-1/2 h-[680px] w-[1400px] rounded-[100%] bg-gradient-to-t from-indigo-950/40 via-violet-900/15 to-transparent blur-3xl"
          style={{ willChange: 'transform' }}
        />
        <div
          className="absolute -bottom-[220px] left-1/2 -translate-x-1/2 h-[320px] w-[950px] rounded-[100%] border-t border-indigo-500/15 shadow-[0_-25px_60px_rgba(99,102,241,0.12)]"
        />
        <div
          className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[420px] rounded-full animate-pulse-glow"
          style={{
            background: 'radial-gradient(circle, rgba(124, 58, 237, 0.14) 0%, transparent 70%)',
            willChange: 'opacity',
          }}
        />
      </div>

      {/* Main Centered Signup Card */}
      <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-[#1f2433] bg-[#151621]/95 p-8 shadow-2xl shadow-black/80 backdrop-blur-sm transition-all duration-300 animate-fade-in-up">
        {/* Subtle top rim highlight */}
        <div
          className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          aria-hidden="true"
        />

        {/* Card Header & Brand Icon */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative flex h-14 w-14 items-center justify-center mb-3">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-indigo-600/40 via-violet-500/30 to-cyan-400/20 blur-md" />
            <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#1a1c2e] to-[#12131f] border border-indigo-500/30 shadow-inner shadow-indigo-500/20">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 text-indigo-400 fill-current animate-float-slow"
                aria-hidden="true"
              >
                <path d="M12 2C10.5 4.5 10 7.5 12 10C9.5 10 6.5 9.5 4 11C6.5 12.5 9.5 12 12 14C12 16.5 11.5 19.5 13 22C14.5 19.5 14 16.5 12 14C14.5 14 17.5 14.5 20 13C17.5 11.5 14.5 12 12 10C12 7.5 12.5 4.5 12 2Z" opacity="0.9" />
              </svg>
            </div>
          </div>

          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
            Create an account
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#94A3B8]">
            Start your personalized career transition journey.
          </p>
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          {/* Error Message Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2 animate-fade-in-up"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Full Name Input */}
          <div className="space-y-1">
            <label
              htmlFor="name-input"
              className="sr-only"
            >
              Full Name
            </label>
            <input
              id="name-input"
              name="name"
              type="text"
              aria-label="Full Name"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={isSubmitting}
              className="w-full h-10 rounded-xl border border-[#1f2433] bg-[#0f101a] px-3.5 text-sm text-white placeholder-[#646e87] transition-all duration-200 hover:border-[#2d3447] focus:border-[#7c87f7] focus:outline-none focus:ring-1 focus:ring-[#7c87f7]/40 disabled:opacity-60"
            />
          </div>

          {/* Email Input */}
          <div className="space-y-1">
            <label
              htmlFor="signup-email-input"
              className="sr-only"
            >
              Email Address
            </label>
            <input
              id="signup-email-input"
              name="email"
              type="email"
              aria-label="Email Address"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={isSubmitting}
              className="w-full h-10 rounded-xl border border-[#1f2433] bg-[#0f101a] px-3.5 text-sm text-white placeholder-[#646e87] transition-all duration-200 hover:border-[#2d3447] focus:border-[#7c87f7] focus:outline-none focus:ring-1 focus:ring-[#7c87f7]/40 disabled:opacity-60"
            />
          </div>

          {/* Password Input */}
          <div className="space-y-1">
            <label
              htmlFor="signup-password-input"
              className="sr-only"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password-input"
                name="password"
                type={showPassword ? 'text' : 'password'}
                aria-label="Password"
                placeholder="Create password (min. 8 chars)"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting}
                className="w-full h-10 rounded-xl border border-[#1f2433] bg-[#0f101a] pl-3.5 pr-10 text-sm text-white placeholder-[#646e87] transition-all duration-200 hover:border-[#2d3447] focus:border-[#7c87f7] focus:outline-none focus:ring-1 focus:ring-[#7c87f7]/40 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#646e87] hover:text-[#c9d3ee] transition-colors p-1"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Confirm Password Input */}
          <div className="space-y-1">
            <label
              htmlFor="signup-confirm-password-input"
              className="sr-only"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="signup-confirm-password-input"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                aria-label="Confirm Password"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting}
                className="w-full h-10 rounded-xl border border-[#1f2433] bg-[#0f101a] pl-3.5 pr-10 text-sm text-white placeholder-[#646e87] transition-all duration-200 hover:border-[#2d3447] focus:border-[#7c87f7] focus:outline-none focus:ring-1 focus:ring-[#7c87f7]/40 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                tabIndex={-1}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#646e87] hover:text-[#c9d3ee] transition-colors p-1"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-xl bg-white text-[#0f101a] font-semibold text-sm transition-all duration-200 hover:bg-[#eaeef6] active:scale-[0.98] shadow-md shadow-white/5 flex items-center justify-center gap-2 disabled:opacity-75 disabled:pointer-events-none cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#0f101a]" />
                  <span>Creating account...</span>
                </>
              ) : (
                <span>Create account</span>
              )}
            </button>
          </div>
        </form>

        {/* Navigation to Login */}
        <div className="mt-6 text-center text-xs text-[#94A3B8]">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Log in
          </Link>
        </div>
      </div>

      {/* Subtle Bottom System Status & Brand Bar */}
      <div className="relative z-10 mt-6 flex items-center gap-3 text-[11px] text-[#646e87]">
        <span>Career Switch Assistant</span>
        <span>•</span>
        <Link
          href="/status"
          className="inline-flex items-center gap-1.5 transition-colors hover:text-[#94A3B8]"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>Systems Operational</span>
        </Link>
      </div>
    </div>
  );
}

