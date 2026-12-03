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
      className="rounded-2xl border border-[#1f2433] bg-[#151621] p-5 flex flex-col justify-between gap-5"
    >
      <div className="flex flex-col gap-4">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#1f2433] bg-[#0f101a] text-[#98a4f7]">
              {tier === 'premium' ? (
                <Sparkles size={16} aria-hidden="true" />
              ) : (
                <Users size={16} aria-hidden="true" />
              )}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  id={`${tier}-tier-heading`}
                  className="text-base font-medium text-white tracking-tight"
                >
                  {meta.title}
                </h3>
                <span className="rounded-full border border-[#1f2433] bg-[#0f101a] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#c9d3ee]">
                  {meta.badge}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#646e87]">{meta.description}</p>
            </div>
          </div>
        </div>

        {/* Provider Row (Gemini Only) */}
        <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#1f2433] bg-[#0f101a] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Cpu size={14} aria-hidden="true" className="text-[#98a4f7]" />
            <span className="text-xs font-medium text-white">Google Gemini</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#646e87]">
            <Lock size={11} aria-hidden="true" />
            <span>Gemini only</span>
          </span>
        </div>

        {/* Model Selector */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${tier}-model-select`}
            className="text-xs font-medium text-[#c9d3ee]"
          >
            Gemini Model
          </label>
          <select
            id={`${tier}-model-select`}
            value={selectValue}
            disabled={isValidating}
            onChange={(e) => onModelSelect(tier, e.target.value)}
            className="w-full px-3 py-2.5 text-sm text-white"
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
            <p className="text-[11px] text-[#646e87]">{selectedPreset.summary}</p>
          )}
        </div>

        {/* Custom Model ID Input */}
        {config.useCustomModel && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${tier}-custom-model-input`}
              className="text-xs font-medium text-[#c9d3ee]"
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
              className="w-full px-3 py-2 text-sm text-white"
            />
            <p className="text-[11px] text-[#646e87]">
              Must be a valid Google Gemini model identifier starting with{' '}
              <code className="text-[#98a4f7]">gemini-</code>.
            </p>
          </div>
        )}

        {/* API Key Input */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${tier}-api-key-input`}
              className="text-xs font-medium text-[#c9d3ee]"
            >
              Gemini API Key
            </label>
            {hasOtherTierKey && (
              <button
                type="button"
                disabled={isValidating}
                onClick={() => onCopyOtherTierKey(tier)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#98a4f7] hover:text-white transition-colors cursor-pointer"
              >
                <Copy size={11} aria-hidden="true" />
                <span>Use {meta.otherLabel} key</span>
              </button>
            )}
          </div>

          <div className="relative flex items-center">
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
              className="w-full py-2.5 pl-3 pr-10 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? `Hide ${meta.badge} API key` : `Show ${meta.badge} API key`}
              className="absolute right-2.5 inline-flex items-center justify-center rounded p-1 text-[#646e87] hover:text-[#c9d3ee] transition-colors cursor-pointer"
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <p id={`${tier}-api-key-help`} className="text-[11px] text-[#646e87]">
            {config.apiKeyPreview
              ? `Last verified key: ${config.apiKeyPreview}. Submit to validate live model communication.`
              : 'Validated directly with the selected Gemini model on submit.'}
          </p>
        </div>

        {/* Validation Status Output */}
        {config.validationStatus === 'verified' && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
          >
            <CheckCircle2
              size={15}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-emerald-400"
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-emerald-100">
                Verified · {effectiveModelId}
                {config.latencyMs ? ` (${config.latencyMs} ms)` : ''}
              </span>
              <span className="text-[11px] text-emerald-200/85">
                {config.validationMessage || 'Model responded successfully.'}
                {config.modelResponsePreview ? ` · Reply: "${config.modelResponsePreview}"` : ''}
              </span>
            </div>
          </div>
        )}

        {config.validationStatus === 'failed' && config.validationMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <AlertCircle
              size={15}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-rose-400"
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-rose-100">Model Validation Failed</span>
              <span className="text-[11px] text-rose-200/90">
                {config.validationMessage}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Submit Action */}
      <div className="flex items-center justify-between gap-3 border-t border-[#1f2433] pt-4">
        <span className="text-[11px] text-[#646e87]">
          Target: <span className="text-[#c9d3ee]">{meta.badge}</span>
        </span>
        <button
          type="submit"
          disabled={isValidating}
          className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-medium text-white transition-opacity disabled:opacity-60 cursor-pointer"
          style={{
            background:
              'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
            boxShadow:
              'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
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
