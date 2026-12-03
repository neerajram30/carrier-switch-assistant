'use client';

import React from 'react';
import { CheckCircle2, Cpu, Info, Sparkles, Users } from 'lucide-react';
import { getEffectiveModelId, type TierModelConfigMap } from './types';

interface UserTiersOverviewProps {
  configs: TierModelConfigMap;
  adminEmail: string;
}

export function UserTiersOverview({ configs, adminEmail }: UserTiersOverviewProps) {
  const tiers = [
    {
      id: 'free' as const,
      title: 'Free Users',
      subtitle: 'Standard onboarding, baseline resume parsing & core roadmap access',
      badge: 'Free Tier',
      icon: <Users size={15} aria-hidden="true" />,
      config: configs.free,
    },
    {
      id: 'premium' as const,
      title: 'Premium Users',
      subtitle: 'Deep trajectory synthesis, priority model routing & multi-roadmap planning',
      badge: 'Premium Tier',
      icon: <Sparkles size={15} aria-hidden="true" />,
      config: configs.premium,
    },
  ];

  return (
    <section aria-labelledby="tier-routing-heading" className="flex flex-col gap-4">
      {/* UI Preview Mode Banner */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-2xl border border-[#1f2433] bg-[#151621] px-4 py-3 text-xs text-[#c9d3ee]"
      >
        <Info
          size={16}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[#98a4f7]"
        />
        <div className="flex flex-col gap-0.5 leading-relaxed">
          <span className="font-medium text-white">
            UI Preview Mode · Signed in as Admin ({adminEmail})
          </span>
          <span className="text-[#646e87]">
            Submitting validates live communication directly against the Google Gemini API.
            Non-sensitive status metadata is stored locally until backend persistence is confirmed.
          </span>
        </div>
      </div>

      {/* Tier Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tiers.map((tier) => {
          const effectiveModel = getEffectiveModelId(tier.config) || 'Not selected';
          const isVerified = tier.config.validationStatus === 'verified';
          return (
            <div
              key={tier.id}
              className="rounded-2xl border border-[#1f2433] bg-[#151621] p-4 flex flex-col gap-3"
              style={{
                boxShadow:
                  'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#1f2433] bg-[#0f101a] text-[#98a4f7]">
                    {tier.icon}
                  </span>
                  <div>
                    <h2
                      id={tier.id === 'free' ? 'tier-routing-heading' : undefined}
                      className="text-sm font-medium text-white tracking-tight"
                    >
                      {tier.title}
                    </h2>
                    <p className="text-[11px] text-[#646e87]">{tier.badge}</p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    isVerified
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-[#1f2433] bg-[#0f101a] text-[#c9d3ee]'
                  }`}
                >
                  {isVerified ? (
                    <CheckCircle2 size={12} aria-hidden="true" />
                  ) : (
                    <Cpu size={12} aria-hidden="true" />
                  )}
                  <span>{isVerified ? 'Connected' : 'Pending Key'}</span>
                </span>
              </div>

              <p className="text-xs text-[#c9d3ee] leading-relaxed">{tier.subtitle}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#1f2433] bg-[#0f101a] px-3 py-2 text-xs">
                <span className="text-[#646e87]">Assigned Gemini Model</span>
                <code className="font-mono text-[11px] text-[#98a4f7]">
                  {effectiveModel}
                </code>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
