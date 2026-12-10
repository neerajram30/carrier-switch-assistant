import type { UserTier } from '@/lib/admin';

export type AIProviderId = 'gemini';

export interface GeminiModelOption {
  id: string;
  label: string;
  summary: string;
  recommendedFor: UserTier | 'both';
}

export const CUSTOM_MODEL_VALUE = '__custom__';

export const GEMINI_MODEL_OPTIONS: GeminiModelOption[] = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    summary: 'Recommended latest fast Gemini model for extraction & roadmaps',
    recommendedFor: 'both',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash-Lite',
    summary: 'Ultra-low latency & cost-efficient baseline extraction',
    recommendedFor: 'free',
  },
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    summary: 'Balanced speed and reasoning for skill gap diagnostics',
    recommendedFor: 'both',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    summary: 'Deep multi-step reasoning for tailored career roadmaps',
    recommendedFor: 'premium',
  },
  {
    id: 'gemini-2.0-flash',
    label: 'Gemini 2.0 Flash',
    summary: 'Previous-generation stable fast Gemini model',
    recommendedFor: 'free',
  },
];

export type ValidationStatus =
  | 'unconfigured'
  | 'idle'
  | 'validating'
  | 'verified'
  | 'failed';

export interface TierModelConfig {
  tier: UserTier;
  provider: AIProviderId;
  modelId: string;
  useCustomModel: boolean;
  customModelId: string;
  apiKeyPreview: string | null;
  validationStatus: ValidationStatus;
  validationMessage: string | null;
  validatedAt: string | null;
  latencyMs: number | null;
  modelResponsePreview: string | null;
}

export type TierModelConfigMap = Record<UserTier, TierModelConfig>;

export const DEFAULT_TIER_CONFIGS: TierModelConfigMap = {
  free: {
    tier: 'free',
    provider: 'gemini',
    modelId: 'gemini-2.5-flash-lite',
    useCustomModel: false,
    customModelId: '',
    apiKeyPreview: null,
    validationStatus: 'unconfigured',
    validationMessage: null,
    validatedAt: null,
    latencyMs: null,
    modelResponsePreview: null,
  },
  premium: {
    tier: 'premium',
    provider: 'gemini',
    modelId: 'gemini-2.5-pro',
    useCustomModel: false,
    customModelId: '',
    apiKeyPreview: null,
    validationStatus: 'unconfigured',
    validationMessage: null,
    validatedAt: null,
    latencyMs: null,
    modelResponsePreview: null,
  },
};

export const SETTINGS_STORAGE_KEY = 'csa_admin_model_settings_v1';

export function getEffectiveModelId(config: TierModelConfig): string {
  return config.useCustomModel
    ? config.customModelId.trim()
    : config.modelId.trim();
}

export function loadTierConfigsFromStorage(): TierModelConfigMap {
  if (typeof window === 'undefined') {
    return structuredClone(DEFAULT_TIER_CONFIGS);
  }
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_TIER_CONFIGS);
    const parsed = JSON.parse(raw) as Partial<TierModelConfigMap>;
    return {
      free: { ...DEFAULT_TIER_CONFIGS.free, ...(parsed.free || {}), tier: 'free', provider: 'gemini' },
      premium: { ...DEFAULT_TIER_CONFIGS.premium, ...(parsed.premium || {}), tier: 'premium', provider: 'gemini' },
    };
  } catch {
    return structuredClone(DEFAULT_TIER_CONFIGS);
  }
}

export function saveTierConfigsToStorage(configs: TierModelConfigMap): void {
  if (typeof window === 'undefined') return;
  try {
    // Store only non-sensitive metadata and masked key preview; never persist raw API keys.
    const sanitized: TierModelConfigMap = {
      free: { ...configs.free, validationStatus: configs.free.validationStatus === 'validating' ? 'idle' : configs.free.validationStatus },
      premium: { ...configs.premium, validationStatus: configs.premium.validationStatus === 'validating' ? 'idle' : configs.premium.validationStatus },
    };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}
