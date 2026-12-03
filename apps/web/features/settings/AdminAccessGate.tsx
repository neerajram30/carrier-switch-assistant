'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, ShieldAlert, User } from 'lucide-react';
import type { UserTier } from '@/lib/admin';

interface AdminAccessGateProps {
  currentEmail: string;
  adminEmail: string;
  userTier: UserTier;
}

export function AdminAccessGate({
  currentEmail,
  adminEmail,
  userTier,
}: AdminAccessGateProps) {
  const tierLabel = userTier === 'premium' ? 'Premium Plan' : 'Free Plan';

  return (
    <div className="flex flex-col gap-5 max-w-3xl">
      {/* Current User Account & Plan Card */}
      <section
        aria-labelledby="account-summary-heading"
        className="rounded-2xl border border-[#1f2433] bg-[#151621] p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#1f2433] bg-[#0f101a] text-[#98a4f7]">
              <User size={16} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="account-summary-heading"
                className="text-base font-medium text-white tracking-tight"
              >
                Account &amp; Plan Overview
              </h2>
              <p className="text-xs text-[#646e87]">{currentEmail}</p>
            </div>
          </div>

          <span className="rounded-full border border-[#1f2433] bg-[#0f101a] px-3 py-1 text-xs font-medium text-[#c9d3ee]">
            {tierLabel}
          </span>
        </div>
      </section>

      {/* Admin Access Restriction Card */}
      <section
        role="status"
        aria-labelledby="admin-restricted-heading"
        className="rounded-2xl border border-[#1f2433] bg-[#151621] p-6 flex flex-col gap-4"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-amber-500/30 bg-amber-500/10 text-amber-300">
            <ShieldAlert size={18} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h2
                id="admin-restricted-heading"
                className="text-base font-medium text-white tracking-tight"
              >
                Administrator Access Required
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1f2433] bg-[#0f101a] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#646e87]">
                <Lock size={10} aria-hidden="true" />
                <span>Restricted</span>
              </span>
            </div>
            <p className="text-xs text-[#c9d3ee] leading-relaxed">
              AI model selection, Gemini API key integration, and Free / Premium tier
              routing are restricted to the workspace administrator (
              <span className="text-[#98a4f7]">{adminEmail}</span>).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-[#1f2433] px-4 py-2 text-xs font-medium text-[#c9d3ee] hover:border-[#939db8] hover:text-white transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
