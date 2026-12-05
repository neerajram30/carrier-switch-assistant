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
      icon: <Users size={16} aria-hidden="true" />,
      config: configs.free,
    },
    {
      id: 'premium' as const,
      title: 'Premium Users',
      subtitle: 'Deep trajectory synthesis, priority model routing & multi-roadmap planning',
      badge: 'Premium Tier',
      icon: <Sparkles size={16} aria-hidden="true" />,
      config: configs.premium,
    },
  ];

  return (
    <section aria-labelledby="tier-routing-heading" className="flex flex-col gap-4">
      {/* UI Preview Mode Banner */}
      <div
        role="note"
        style={{
          background: 'var(--color-carbon-surface, #151621)',
          border: '1px solid var(--color-gunmetal, #1f2433)',
          boxShadow:
            'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
          borderRadius: 14,
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Info
          size={16}
          aria-hidden="true"
          style={{ color: 'var(--color-periwinkle-glow, #98a4f7)', flexShrink: 0 }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span
            style={{
              fontSize: '0.82rem',
              fontWeight: 500,
              color: 'var(--color-pure-white, #ffffff)',
            }}
          >
            Encrypted Backend Storage · Signed in as Admin ({adminEmail})
          </span>
          <span
            style={{
              fontSize: '0.74rem',
              color: 'var(--color-muted-steel, #646e87)',
              lineHeight: 1.45,
            }}
          >
            Submitting validates live communication on the server against Google Gemini,
            encrypts keys with AES-256-GCM, and stores tier routing in PostgreSQL.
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
              style={{
                background: 'var(--color-carbon-surface, #151621)',
                border: '1px solid var(--color-gunmetal, #1f2433)',
                boxShadow:
                  'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
                borderRadius: 14,
                padding: 'clamp(14px, 2.5vw, 20px)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      color: 'var(--color-periwinkle-glow, #98a4f7)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {tier.icon}
                  </span>
                  <h2
                    id={tier.id === 'free' ? 'tier-routing-heading' : undefined}
                    style={{
                      fontSize: '1rem',
                      fontWeight: 500,
                      color: 'var(--color-pure-white, #ffffff)',
                      margin: 0,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {tier.title}
                  </h2>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 500,
                      color: 'var(--color-muted-steel, #646e87)',
                    }}
                  >
                    · {tier.badge}
                  </span>
                </div>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    borderRadius: 9999,
                    padding: '3px 10px',
                    fontSize: '0.72rem',
                    fontWeight: 500,
                    border: isVerified
                      ? '1px solid rgba(16, 185, 129, 0.35)'
                      : '1px solid var(--color-gunmetal, #1f2433)',
                    background: isVerified
                      ? 'rgba(16, 185, 129, 0.1)'
                      : 'var(--color-void-black, #0f101a)',
                    color: isVerified ? '#86EFAC' : 'var(--color-frost, #c9d3ee)',
                  }}
                >
                  {isVerified ? (
                    <CheckCircle2 size={12} aria-hidden="true" />
                  ) : (
                    <Cpu size={12} aria-hidden="true" />
                  )}
                  <span>{isVerified ? 'Connected' : 'Pending Key'}</span>
                </span>
              </div>

              <p
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--color-muted-steel, #646e87)',
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                {tier.subtitle}
              </p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  borderRadius: 10,
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                  background: 'var(--color-void-black, #0f101a)',
                  padding: '8px 12px',
                  fontSize: '0.78rem',
                }}
              >
                <span style={{ color: 'var(--color-muted-steel, #646e87)' }}>
                  Assigned Gemini Model
                </span>
                <code
                  style={{
                    fontFamily: 'var(--font-geist-mono, monospace)',
                    fontSize: '0.76rem',
                    color: 'var(--color-periwinkle-glow, #98a4f7)',
                  }}
                >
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
