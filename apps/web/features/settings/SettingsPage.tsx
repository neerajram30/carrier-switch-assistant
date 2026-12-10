"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import { InternalPageLayout } from "@/features/navigation/InternalPageLayout";
import { getPrimaryAdminEmail, isAdminUser, type UserTier } from "@/lib/admin";
import { AdminAccessGate } from "./AdminAccessGate";
import { TierModelConfigCard } from "./TierModelConfigCard";
import { UserTiersOverview } from "./UserTiersOverview";
import {
  fetchAdminAiSettings,
  saveAdminAiTierConfig,
  type BackendSanitizedAiTierConfig,
} from "./ai-settings.service";
import type {
  GeminiValidationInput,
  GeminiValidationResult,
} from "./gemini-validator";
import { maskApiKey } from "./gemini-validator";
import {
  CUSTOM_MODEL_VALUE,
  DEFAULT_TIER_CONFIGS,
  GEMINI_MODEL_OPTIONS,
  getEffectiveModelId,
  loadTierConfigsFromStorage,
  saveTierConfigsToStorage,
  type TierModelConfig,
  type TierModelConfigMap,
} from "./types";

interface SettingsPageProps {
  validateModelFn?: (
    input: GeminiValidationInput,
  ) => Promise<GeminiValidationResult>;
  fetchConfigsFn?: () => Promise<
    Record<UserTier, BackendSanitizedAiTierConfig>
  >;
  saveConfigFn?: (
    tier: UserTier,
    payload: { modelId: string; apiKey?: string },
  ) => Promise<BackendSanitizedAiTierConfig>;
}

const subscribeStorage = (onStoreChange: () => void) => {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
};

function readFallbackUserEmail(): string {
  try {
    const raw = localStorage.getItem("career_switch_user_profile");
    if (raw) {
      const parsed = JSON.parse(raw) as { email?: string };
      if (typeof parsed.email === "string" && parsed.email.trim()) {
        return parsed.email.trim();
      }
    }
  } catch {
    // ignore storage errors
  }
  return "dev-user@example.com";
}

function mapBackendConfigToUi(
  remote: BackendSanitizedAiTierConfig,
): TierModelConfig {
  const isPreset = GEMINI_MODEL_OPTIONS.some((m) => m.id === remote.modelId);
  return {
    tier: remote.tier,
    provider: "gemini",
    modelId: isPreset
      ? remote.modelId
      : DEFAULT_TIER_CONFIGS[remote.tier].modelId,
    useCustomModel: !isPreset,
    customModelId: isPreset ? "" : remote.modelId,
    apiKeyPreview: remote.apiKeyPreview,
    validationStatus: remote.isConfigured ? "verified" : "unconfigured",
    validationMessage: remote.isConfigured
      ? `Live communication verified for ${
          remote.tier === "free" ? "Free Users" : "Premium Users"
        }.`
      : null,
    validatedAt: remote.validatedAt,
    latencyMs: remote.latencyMs,
    modelResponsePreview: remote.modelResponsePreview ?? null,
  };
}

export function SettingsPage({
  validateModelFn,
  fetchConfigsFn = fetchAdminAiSettings,
  saveConfigFn = saveAdminAiTierConfig,
}: SettingsPageProps) {
  const { data: session } = useSession();
  const fallbackEmail = useSyncExternalStore(
    subscribeStorage,
    readFallbackUserEmail,
    () => "dev-user@example.com",
  );

  const currentEmail = session?.user?.email || fallbackEmail;
  const userTier: UserTier =
    session?.user?.tier === "premium" ? "premium" : "free";
  const isAdmin = isAdminUser({
    email: currentEmail,
    role: session?.user?.role,
  });

  const [configs, setConfigs] = useState<TierModelConfigMap>(() =>
    structuredClone(DEFAULT_TIER_CONFIGS),
  );
  const [apiKeys, setApiKeys] = useState<Record<UserTier, string>>({
    free: "",
    premium: "",
  });
  const hasUserModifiedRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      const cached = loadTierConfigsFromStorage();
      if (active && !hasUserModifiedRef.current) {
        setConfigs(cached);
      }

      if (!isAdmin) return;

      try {
        const remote = await fetchConfigsFn();
        if (!active || !remote || hasUserModifiedRef.current) return;
        const merged: TierModelConfigMap = {
          free: remote.free ? mapBackendConfigToUi(remote.free) : cached.free,
          premium: remote.premium
            ? mapBackendConfigToUi(remote.premium)
            : cached.premium,
        };
        setConfigs(merged);
        saveTierConfigsToStorage(merged);
      } catch {
        // Retain local cached state when backend API is unavailable
      }
    }

    const timer = setTimeout(() => {
      void loadSettings();
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [fetchConfigsFn, isAdmin]);

  const updateConfigs = (
    updater: (prev: TierModelConfigMap) => TierModelConfigMap,
  ) => {
    hasUserModifiedRef.current = true;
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
        customModelId: isCustom ? prev[tier].customModelId : "",
        validationStatus: prev[tier].apiKeyPreview ? "idle" : "unconfigured",
        validationMessage: null,
      },
    }));
  };

  const handleCustomModelChange = (tier: UserTier, customId: string) => {
    const hasCustomValue = customId.trim().length > 0;
    updateConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        useCustomModel: hasCustomValue,
        customModelId: customId,
        validationStatus: prev[tier].apiKeyPreview ? "idle" : "unconfigured",
        validationMessage: null,
      },
    }));
  };

  const handleApiKeyChange = (tier: UserTier, value: string) => {
    hasUserModifiedRef.current = true;
    setApiKeys((prev) => ({ ...prev, [tier]: value }));
    setConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        validationStatus:
          prev[tier].validationStatus === "failed"
            ? "idle"
            : prev[tier].validationStatus,
        validationMessage:
          prev[tier].validationStatus === "failed"
            ? null
            : prev[tier].validationMessage,
      },
    }));
  };

  const handleCopyOtherTierKey = (targetTier: UserTier) => {
    const sourceTier: UserTier = targetTier === "free" ? "premium" : "free";
    const sourceKey = apiKeys[sourceTier];
    if (!sourceKey.trim()) return;
    handleApiKeyChange(targetTier, sourceKey);
  };

  const handleSubmitValidate = async (tier: UserTier) => {
    hasUserModifiedRef.current = true;
    const targetConfig = configs[tier];
    const effectiveModelId = getEffectiveModelId(targetConfig);
    const rawApiKey = apiKeys[tier];

    setConfigs((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        validationStatus: "validating",
        validationMessage: null,
      },
    }));

    if (validateModelFn) {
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
            validationStatus: "verified",
            validationMessage: `Live communication verified for ${
              tier === "free" ? "Free Users" : "Premium Users"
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
            validationStatus: "failed",
            validationMessage:
              result.error || "Failed to validate Gemini model communication.",
            latencyMs: result.latencyMs ?? null,
            modelResponsePreview: null,
          },
        }));
      }
      return;
    }

    try {
      const saved = await saveConfigFn(tier, {
        modelId: effectiveModelId,
        apiKey: rawApiKey || undefined,
      });
      setApiKeys((prev) => ({ ...prev, [tier]: "" }));
      updateConfigs((prev) => ({
        ...prev,
        [tier]: mapBackendConfigToUi(saved),
      }));
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to validate Gemini model communication.";
      updateConfigs((prev) => ({
        ...prev,
        [tier]: {
          ...prev[tier],
          validationStatus: "failed",
          validationMessage: message,
          modelResponsePreview: null,
        },
      }));
    }
  };

  return (
    <InternalPageLayout
      current="settings"
      title="Settings"
      maxWidth="100%"
      contentStyle={{
        padding: "16px clamp(12px, 2.5vw, 20px) 48px clamp(12px, 2.5vw, 20px)",
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        gap: 16,
      }}
    >
      {!isAdmin ? (
        <AdminAccessGate
          currentEmail={currentEmail}
          adminEmail={getPrimaryAdminEmail()}
          userTier={userTier}
        />
      ) : (
        <div className="w-full flex flex-col gap-4">
          <UserTiersOverview configs={configs} adminEmail={currentEmail} />

          <section
            aria-label="Model and API key configuration by user tier"
            className="w-full grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
          >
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
          </section>
        </div>
      )}
    </InternalPageLayout>
  );
}

export default SettingsPage;
