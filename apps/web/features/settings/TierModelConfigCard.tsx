'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Sparkles,
  Users,
} from 'lucide-react';
import type { UserTier } from '@/lib/admin';
import {
  CUSTOM_MODEL_VALUE,
  GEMINI_MODEL_OPTIONS,
  getEffectiveModelId,
  type TierModelConfig,
} from './types';

interface TierModelConfigCardProps {
  tier: UserTier;
  config: TierModelConfig;
  apiKeyValue: string;
  hasOtherTierKey: boolean;
  onApiKeyChange: (tier: UserTier, value: string) => void;
  onCopyOtherTierKey: (tier: UserTier) => void;
  onModelSelect: (tier: UserTier, modelValue: string) => void;
  onCustomModelChange: (tier: UserTier, customId: string) => void;
  onSubmitValidate: (tier: UserTier) => Promise<void>;
}

const TIER_META: Record<
  UserTier,
  { title: string; badge: string; description: string; otherLabel: string }
> = {
  free: {
    title: 'Free Users Model',
    badge: 'Free Tier',
    description: 'Configure the Gemini model and API key serving Free Plan users.',
    otherLabel: 'Premium',
  },
  premium: {
    title: 'Premium Users Model',
    badge: 'Premium Tier',
    description: 'Configure the Gemini model and API key serving Premium Plan users.',
    otherLabel: 'Free',
  },
};

export function TierModelConfigCard({
  tier,
  config,
  apiKeyValue,
  hasOtherTierKey,
  onApiKeyChange,
  onCopyOtherTierKey,
  onModelSelect,
  onCustomModelChange,
  onSubmitValidate,
}: TierModelConfigCardProps) {
  const [showKey, setShowKey] = useState(false);
  const meta = TIER_META[tier];
  const isValidating = config.validationStatus === 'validating';
  const selectValue = config.useCustomModel ? CUSTOM_MODEL_VALUE : config.modelId;
  const effectiveModelId = getEffectiveModelId(config);
  const selectedPreset = GEMINI_MODEL_OPTIONS.find((m) => m.id === config.modelId);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmitValidate(tier);
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      aria-labelledby={`${tier}-tier-heading`}
      style={{
        background: 'var(--color-carbon-surface, #151621)',
        border: '1px solid var(--color-gunmetal, #1f2433)',
        boxShadow:
          'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
        borderRadius: 14,
        padding: 'clamp(14px, 2.5vw, 20px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Card Header */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                color: 'var(--color-periwinkle-glow, #98a4f7)',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {tier === 'premium' ? (
                <Sparkles size={16} aria-hidden="true" />
              ) : (
                <Users size={16} aria-hidden="true" />
              )}
            </span>
            <h3
              id={`${tier}-tier-heading`}
              style={{
                fontSize: '1rem',
                fontWeight: 500,
                color: 'var(--color-pure-white, #ffffff)',
                margin: 0,
                letterSpacing: '-0.01em',
              }}
            >
              {meta.title}
            </h3>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 500,
                color: 'var(--color-muted-steel, #646e87)',
              }}
            >
              · {meta.badge}
            </span>
          </div>
          <p
            style={{
              fontSize: '0.78rem',
              color: 'var(--color-muted-steel, #646e87)',
              margin: 0,
            }}
          >
            {meta.description}
          </p>
        </div>

        {/* Provider Row (Gemini Only) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            borderRadius: 10,
            border: '1px solid var(--color-gunmetal, #1f2433)',
            background: 'var(--color-void-black, #0f101a)',
            padding: '8px 12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cpu
              size={14}
              aria-hidden="true"
              style={{ color: 'var(--color-periwinkle-glow, #98a4f7)' }}
            />
            <span
              style={{
                fontSize: '0.82rem',
                fontWeight: 500,
                color: 'var(--color-pure-white, #ffffff)',
              }}
            >
              Google Gemini
            </span>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.72rem',
              color: 'var(--color-muted-steel, #646e87)',
            }}
          >
            <Lock size={11} aria-hidden="true" />
            <span>Gemini only</span>
          </span>
        </div>

        {/* Model Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label
            htmlFor={`${tier}-model-select`}
            style={{
              fontSize: '0.78rem',
              fontWeight: 500,
              color: 'var(--color-frost, #c9d3ee)',
            }}
          >
            Gemini Model
          </label>
          <select
            id={`${tier}-model-select`}
            value={selectValue}
            disabled={isValidating}
            onChange={(e) => onModelSelect(tier, e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px',
              fontSize: '0.82rem',
              color: '#ffffff',
            }}
          >
            {GEMINI_MODEL_OPTIONS.map((option) => (
              <option
                key={option.id}
                value={option.id}
                style={{ background: '#151621', color: '#ffffff' }}
              >
                {option.label} ({option.id})
              </option>
            ))}
            <option
              value={CUSTOM_MODEL_VALUE}
              style={{ background: '#151621', color: '#ffffff' }}
            >
              Custom Gemini Model ID...
            </option>
          </select>
          {!config.useCustomModel && selectedPreset && (
            <p
              style={{
                fontSize: '0.72rem',
                color: 'var(--color-muted-steel, #646e87)',
                margin: 0,
              }}
            >
              {selectedPreset.summary}
            </p>
          )}
        </div>

        {/* Custom Model ID Input */}
        {config.useCustomModel && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              htmlFor={`${tier}-custom-model-input`}
              style={{
                fontSize: '0.78rem',
                fontWeight: 500,
                color: 'var(--color-frost, #c9d3ee)',
              }}
            >
              Custom Gemini Model ID
            </label>
            <input
              id={`${tier}-custom-model-input`}
              type="text"
              value={config.customModelId}
              disabled={isValidating}
              onChange={(e) => onCustomModelChange(tier, e.target.value)}
              placeholder="e.g. gemini-2.5-flash-preview-05-20"
              style={{
                width: '100%',
                padding: '9px 12px',
                fontSize: '0.82rem',
                color: '#ffffff',
              }}
            />
            <p
              style={{
                fontSize: '0.72rem',
                color: 'var(--color-muted-steel, #646e87)',
                margin: 0,
              }}
            >
              Must be a valid Google Gemini model identifier starting with{' '}
              <code style={{ color: 'var(--color-periwinkle-glow, #98a4f7)' }}>
                gemini-
              </code>
              .
            </p>
          </div>
        )}

        {/* API Key Input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <label
              htmlFor={`${tier}-api-key-input`}
              style={{
                fontSize: '0.78rem',
                fontWeight: 500,
                color: 'var(--color-frost, #c9d3ee)',
              }}
            >
              Gemini API Key
            </label>
            {hasOtherTierKey && (
              <button
                type="button"
                disabled={isValidating}
                onClick={() => onCopyOtherTierKey(tier)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.72rem',
                  fontWeight: 500,
                  color: 'var(--color-periwinkle-glow, #98a4f7)',
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                <Copy size={11} aria-hidden="true" />
                <span>Use {meta.otherLabel} key</span>
              </button>
            )}
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id={`${tier}-api-key-input`}
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              value={apiKeyValue}
              disabled={isValidating}
              onChange={(e) => onApiKeyChange(tier, e.target.value)}
              placeholder={
                config.apiKeyPreview
                  ? `Saved (${config.apiKeyPreview}) — enter key to update`
                  : 'AIzaSy...'
              }
              aria-describedby={`${tier}-api-key-help`}
              style={{
                width: '100%',
                padding: '9px 38px 9px 12px',
                fontSize: '0.82rem',
                color: '#ffffff',
              }}
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? `Hide ${meta.badge} API key` : `Show ${meta.badge} API key`}
              style={{
                position: 'absolute',
                right: 8,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 4,
                background: 'transparent',
                border: 'none',
                color: 'var(--color-muted-steel, #646e87)',
                cursor: 'pointer',
              }}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <p
            id={`${tier}-api-key-help`}
            style={{
              fontSize: '0.72rem',
              color: 'var(--color-muted-steel, #646e87)',
              margin: 0,
            }}
          >
            {config.apiKeyPreview
              ? `Active encrypted key: ${config.apiKeyPreview}. Leave blank to keep it or enter a new key to rotate.`
              : 'Validated on the server with the selected Gemini model and encrypted at rest.'}
          </p>
        </div>

        {/* Validation Status Output */}
        {config.validationStatus === 'verified' && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              borderRadius: 10,
              border: '1px solid rgba(16, 185, 129, 0.3)',
              background: 'rgba(16, 185, 129, 0.08)',
              padding: '10px 12px',
              fontSize: '0.78rem',
              color: '#86EFAC',
            }}
          >
            <CheckCircle2
              size={15}
              aria-hidden="true"
              style={{ marginTop: 2, flexShrink: 0, color: '#34D399' }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontWeight: 500, color: '#D1FAE5' }}>
                Verified · {effectiveModelId}
                {config.latencyMs ? ` (${config.latencyMs} ms)` : ''}
              </span>
              <span style={{ fontSize: '0.72rem', color: '#A7F3D0' }}>
                {config.validationMessage || 'Model responded successfully.'}
                {config.modelResponsePreview ? ` · Reply: "${config.modelResponsePreview}"` : ''}
              </span>
            </div>
          </div>
        )}

        {config.validationStatus === 'failed' && config.validationMessage && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              borderRadius: 10,
              border: '1px solid rgba(239, 68, 68, 0.3)',
              background: 'rgba(239, 68, 68, 0.08)',
              padding: '10px 12px',
              fontSize: '0.78rem',
              color: '#FCA5A5',
            }}
          >
            <AlertCircle
              size={15}
              aria-hidden="true"
              style={{ marginTop: 2, flexShrink: 0, color: '#F87171' }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontWeight: 500, color: '#FECACA' }}>
                Model Validation Failed
              </span>
              <span style={{ fontSize: '0.72rem', color: '#FCA5A5' }}>
                {config.validationMessage}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Submit Action */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderTop: '1px solid var(--color-gunmetal, #1f2433)',
          paddingTop: 14,
        }}
      >
        <span
          style={{
            fontSize: '0.74rem',
            color: 'var(--color-muted-steel, #646e87)',
          }}
        >
          Target:{' '}
          <span style={{ color: 'var(--color-frost, #c9d3ee)' }}>
            {meta.badge}
          </span>
        </span>
        <button
          type="submit"
          disabled={isValidating}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            borderRadius: 9999,
            border: 'none',
            padding: '8px 18px',
            fontSize: '0.8rem',
            fontWeight: 500,
            color: '#ffffff',
            background:
              'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
            boxShadow:
              'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
            opacity: isValidating ? 0.6 : 1,
            cursor: isValidating ? 'not-allowed' : 'pointer',
          }}
        >
          {isValidating ? (
            <>
              <Loader2 size={14} aria-hidden="true" className="animate-spin" />
              <span>Communicating with Gemini...</span>
            </>
          ) : (
            <span>Validate &amp; Save {meta.badge}</span>
          )}
        </button>
      </div>
    </form>
  );
}
