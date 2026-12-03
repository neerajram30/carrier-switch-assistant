'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { RefreshCw, Settings as SettingsIcon, ShieldCheck } from 'lucide-react';
import { InternalPageLayout } from '@/features/navigation/InternalPageLayout';
import { ADMIN_EMAIL, isAdminUser, type UserTier } from '@/lib/admin';
import { AdminAccessGate } from './AdminAccessGate';
import { TierModelConfigCard } from './TierModelConfigCard';
import { UserTiersOverview } from './UserTiersOverview';
import {
  maskApiKey,
  validateGeminiModelConnection,
  type GeminiValidationInput,
  type GeminiValidationResult,
} from './gemini-validator';
import {
  CUSTOM_MODEL_VALUE,
  DEFAULT_TIER_CONFIGS,
  getEffectiveModelId,
  loadTierConfigsFromStorage,
  saveTierConfigsToStorage,
  type TierModelConfigMap,
} from './types';

interface SettingsPageProps {
  validateModelFn?: (input: GeminiValidationInput) => Promise<GeminiValidationResult>;
}

const subscribeStorage = (onStoreChange: () => void) => {
  window.addEventListener('storage', onStoreChange);
  return () => window.removeEventListener('storage', onStoreChange);
};

function readFallbackUserEmail(): string {
  try {
    const raw = localStorage.getItem('career_switch_user_profile');
    if (raw) {
      const parsed = JSON.parse(raw) as { email?: string };
      if (typeof parsed.email === 'string' && parsed.email.trim()) {
        return parsed.email.trim();
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'dev-user@example.com';
}

export function SettingsPage({
  validateModelFn = validateGeminiModelConnection,
}: SettingsPageProps) {
  const { data: session } = useSession();
  const fallbackEmail = useSyncExternalStore(
    subscribeStorage,
    readFallbackUserEmail,
    () => 'dev-user@example.com',
  );

  const currentEmail = session?.user?.email || fallbackEmail;
  const userTier: UserTier = session?.user?.tier === 'premium' ? 'premium' : 'free';
  const isAdmin = isAdminUser({
    email: currentEmail,
    role: session?.user?.role,
  });

  const [configs, setConfigs] = useState<TierModelConfigMap>(() =>
    structuredClone(DEFAULT_TIER_CONFIGS),
  );
  const [apiKeys, setApiKeys] = useState<Record<UserTier, string>>({
    free: '',
    premium: '',
  });

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setConfigs(loadTierConfigsFromStorage());
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const updateConfigs = (
    updater: (prev: TierModelConfigMap) => TierModelConfigMap,
  ) => {
    setConfigs((prev) => {
      const next = updater(prev);
      saveTierConfigsToStorage(next);
      return next;
    });
  };

  const handleModelSelect = (tier: UserTier, modelValue: string) => {
    const isCustom = modelValue === CUSTOM_MODEL_VALUE;
    updateConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        useCustomModel: isCustom,
        modelId: isCustom ? prev[tier].modelId : modelValue,
        validationStatus: prev[tier].apiKeyPreview ? 'idle' : 'unconfigured',
        validationMessage: null,
      },
    }));
  };

  const handleCustomModelChange = (tier: UserTier, customId: string) => {
    updateConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        useCustomModel: true,
        customModelId: customId,
        validationStatus: prev[tier].apiKeyPreview ? 'idle' : 'unconfigured',
        validationMessage: null,
      },
    }));
  };

  const handleApiKeyChange = (tier: UserTier, value: string) => {
    setApiKeys((prev) => ({ ...prev, [tier]: value }));
    setConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        validationStatus: prev[tier].validationStatus === 'failed' ? 'idle' : prev[tier].validationStatus,
        validationMessage: prev[tier].validationStatus === 'failed' ? null : prev[tier].validationMessage,
      },
    }));
  };

  const handleCopyOtherTierKey = (targetTier: UserTier) => {
    const sourceTier: UserTier = targetTier === 'free' ? 'premium' : 'free';
    const sourceKey = apiKeys[sourceTier];
    if (!sourceKey.trim()) return;
    handleApiKeyChange(targetTier, sourceKey);
  };

  const handleSubmitValidate = async (tier: UserTier) => {
    const targetConfig = configs[tier];
    const effectiveModelId = getEffectiveModelId(targetConfig);
    const rawApiKey = apiKeys[tier];

    setConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        validationStatus: 'validating',
        validationMessage: null,
      },
    }));

    const result = await validateModelFn({
      modelId: effectiveModelId,
      apiKey: rawApiKey,
    });

    if (result.ok) {
      updateConfigs((prev) => ({
        ...prev,
        [tier]: {
          ...prev[tier],
          apiKeyPreview: maskApiKey(rawApiKey),
          validationStatus: 'verified',
          validationMessage: `Live communication verified for ${
            tier === 'free' ? 'Free Users' : 'Premium Users'
          }.`,
          validatedAt: result.validatedAt || new Date().toISOString(),
          latencyMs: result.latencyMs ?? null,
          modelResponsePreview: result.replyPreview ?? null,
        },
      }));
    } else {
      updateConfigs((prev) => ({
        ...prev,
        [tier]: {
          ...prev[tier],
          validationStatus: 'failed',
          validationMessage:
            result.error || 'Failed to validate Gemini model communication.',
          latencyMs: result.latencyMs ?? null,
          modelResponsePreview: null,
        },
      }));
    }
  };

  const handleResetDefaults = () => {
    setApiKeys({ free: '', premium: '' });
    const reset = structuredClone(DEFAULT_TIER_CONFIGS);
    setConfigs(reset);
    saveTierConfigsToStorage(reset);
  };

  const headerActions = (
    <div className="flex items-center gap-2.5 flex-wrap">
      {isAdmin && (
        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#1f2433] px-3.5 py-1.5 text-xs font-medium text-[#c9d3ee] hover:border-[#939db8] hover:text-white transition-colors cursor-pointer"
        >
          <RefreshCw size={12} aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      )}
      <Link
        href="/"
        className="inline-flex items-center rounded-full border border-[#1f2433] px-3.5 py-1.5 text-xs font-medium text-[#c9d3ee] hover:border-[#939db8] hover:text-white transition-colors"
      >
        ← Return to Dashboard
      </Link>
    </div>
  );

  return (
    <InternalPageLayout
      showHeader
      current="settings"
      badge={isAdmin ? 'Admin Console' : 'Settings'}
      badgeIcon={
        isAdmin ? (
          <ShieldCheck size={12} aria-hidden="true" />
        ) : (
          <SettingsIcon size={12} aria-hidden="true" />
        )
      }
      badgeSecondaryText={
        isAdmin ? 'Gemini Tier Routing · UI Preview' : 'Workspace Account'
      }
      title="Settings"
      description={
        isAdmin
          ? 'Integrate Google Gemini models with API keys and assign separate models for Free and Premium users.'
          : 'View your account plan and workspace configuration status.'
      }
      actions={headerActions}
      maxWidth={1200}
    >
      {!isAdmin ? (
        <AdminAccessGate
          currentEmail={currentEmail}
          adminEmail={ADMIN_EMAIL}
          userTier={userTier}
        />
      ) : (
        <div className="flex flex-col gap-6">
          <UserTiersOverview configs={configs} adminEmail={currentEmail} />

          <section
            aria-labelledby="tier-model-config-heading"
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2
                  id="tier-model-config-heading"
                  className="text-base font-medium text-white tracking-tight"
                >
                  Model &amp; API Key Configuration by User Tier
                </h2>
                <p className="text-xs text-[#646e87]">
                  Each tier validates live Gemini model communication upon submission.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <TierModelConfigCard
                tier="free"
                config={configs.free}
                apiKeyValue={apiKeys.free}
                hasOtherTierKey={apiKeys.premium.trim().length > 0}
                onApiKeyChange={handleApiKeyChange}
                onCopyOtherTierKey={handleCopyOtherTierKey}
                onModelSelect={handleModelSelect}
                onCustomModelChange={handleCustomModelChange}
                onSubmitValidate={handleSubmitValidate}
              />

              <TierModelConfigCard
                tier="premium"
                config={configs.premium}
                apiKeyValue={apiKeys.premium}
                hasOtherTierKey={apiKeys.free.trim().length > 0}
                onApiKeyChange={handleApiKeyChange}
                onCopyOtherTierKey={handleCopyOtherTierKey}
                onModelSelect={handleModelSelect}
                onCustomModelChange={handleCustomModelChange}
                onSubmitValidate={handleSubmitValidate}
              />
            </div>
          </section>
        </div>
      )}
    </InternalPageLayout>
  );
}

export default SettingsPage;
