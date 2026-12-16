import type { ExtractedCareerData } from './dto/extracted-career-data.dto.js';

export const CAREER_DATA_EXTRACTOR = Symbol('CAREER_DATA_EXTRACTOR');

export interface ExtractorRuntimeConfig {
  apiKey?: string;
  modelId?: string;
}

export interface CareerDataExtractor {
  usesExternalResumeProcessing?(): boolean;
  extract(
    resumeText: string,
    userPrompt?: string,
    runtimeConfig?: ExtractorRuntimeConfig,
  ): Promise<ExtractedCareerData>;
}
