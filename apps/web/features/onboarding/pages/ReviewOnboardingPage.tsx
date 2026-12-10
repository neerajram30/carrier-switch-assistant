'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { ExtractedDataReviewStep } from '../components/ExtractedDataReviewStep';
import { RoadmapRecalibrationChoice } from '../components/RoadmapRecalibrationChoice';
import { getCareerProfile, saveCareerProfile } from '../services/career-profile.service';
import {
  clearExtractedDataFromStorage,
  getExtractedDataFromStorage,
  refreshSavedResumeProfile,
} from '../services/onboarding-storage';
import type { CareerProfileData, ExtractedCareerData, RoadmapAction } from '../types';

interface ReviewOnboardingPageProps {
  initialData?: ExtractedCareerData;
  getProfileFn?: typeof getCareerProfile;
  saveProfileFn?: typeof saveCareerProfile;
}

const DEFAULT_EXTRACTED_SAMPLE: ExtractedCareerData = {
  name: null,
  currentRole: '',
  yearsOfExperience: null,
  skills: [],
  summary: '',
  workExperience: [],
  education: [],
  projects: [],
};

export default function ReviewOnboardingPage({
  initialData,
  getProfileFn = getCareerProfile,
  saveProfileFn = saveCareerProfile,
}: ReviewOnboardingPageProps) {
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = null;
  }

  const [extractedData] = useState<ExtractedCareerData>(() => {
    if (initialData) return initialData;
    const fromStorage = getExtractedDataFromStorage();
    if (fromStorage) return fromStorage;
    return DEFAULT_EXTRACTED_SAMPLE;
  });
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [pendingProfile, setPendingProfile] = useState<CareerProfileData | null>(null);
  const [roadmapAction, setRoadmapAction] = useState<RoadmapAction | null>(null);

  const saveReviewedProfile = async (
    profile: CareerProfileData,
    isExisting: boolean,
    action?: RoadmapAction,
  ) => {
    const profileToSave = action
      ? { ...profile, suggestedPaths: profile.suggestedPaths ?? [], roadmapAction: action }
      : profile;
    const saved = await saveProfileFn(profileToSave, isExisting);
    refreshSavedResumeProfile(
      { ...profile, targetRole: saved.targetRole ?? undefined },
      action,
    );
    clearExtractedDataFromStorage();
    setPendingProfile(null);
    setSaveSuccess(true);
    router?.push('/');
  };

  const handleConfirm = async (
    profile: CareerProfileData,
    fullData?: ExtractedCareerData,
  ) => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    const fullProfileToSave: CareerProfileData = {
      ...profile,
      workExperience:
        fullData?.workExperience && fullData.workExperience.length > 0
          ? fullData.workExperience
          : extractedData.workExperience || [],
      education:
        fullData?.education && fullData.education.length > 0
          ? fullData.education
          : extractedData.education || [],
      projects:
        fullData?.projects && fullData.projects.length > 0
          ? fullData.projects
          : extractedData.projects || [],
      suggestedPaths:
        fullData?.suggestedPaths || extractedData.suggestedPaths || undefined,
      userPrompt: fullData?.summary || profile.summary || undefined,
    };

    try {
      const existingProfile = await getProfileFn();
      if (existingProfile?.roadmaps?.length) {
        setRoadmapAction(null);
        setPendingProfile(fullProfileToSave);
      } else {
        await saveReviewedProfile(fullProfileToSave, Boolean(existingProfile));
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const closeChoice = () => {
    setPendingProfile(null);
    setRoadmapAction(null);
    setSaveError(null);
  };

  const confirmChoice = async () => {
    if (!pendingProfile || !roadmapAction || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      await saveReviewedProfile(pendingProfile, true, roadmapAction);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        maxWidth: '100%',
        background: 'var(--color-void-black, #0f101a)',
        color: 'var(--color-pure-white, #ffffff)',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      {/* Main Full-Page Content - Clean View (Navbar removed) */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1360,
          margin: '0 auto',
          padding: 'clamp(16px, 3vw, 28px) clamp(12px, 3vw, 32px) clamp(120px, 16vw, 150px) clamp(12px, 3vw, 32px)',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {/* Success Banner if shown */}
        {saveSuccess && (
          <Card
            variant="green"
            elevation="none"
            style={{
              border:
                '1px solid var(--color-border-green, rgba(16, 185, 129, 0.3))',
              background:
                'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(6, 182, 212, 0.04) 100%)',
            }}
          >
            <VStack gap={4} padding={4}>
              <HStack justify="between" align="center" wrap="wrap" gap={2}>
                <HStack gap={3} align="center">
                  <StatusDot variant="success" label="Trajectory Locked" />
                  <VStack gap={1}>
                    <Heading
                      level={4}
                      weight="medium"
                      style={{ color: 'var(--color-text-green)' }}
                    >
                      Career profile saved successfully!
                    </Heading>
                    <Text
                      type="supporting"
                      style={{ color: 'var(--color-text-green)' }}
                    >
                      Trajectory locked &amp; baseline established. Your roadmap engine is ready.
                    </Text>
                  </VStack>
                </HStack>

                <Button
                  label="Go to Dashboard →"
                  variant="primary"
                  size="sm"
                  onClick={() => router?.push('/')}
                />
              </HStack>
            </VStack>
          </Card>
        )}

        {/* The Full Editable Report Form */}
        <ExtractedDataReviewStep
          initialData={extractedData}
          onConfirm={handleConfirm}
          onBack={() => router?.push('/onboarding')}
          isSaving={isSaving}
          saveError={pendingProfile ? null : saveError}
          onClearError={() => setSaveError(null)}
        />

        <Dialog
          isOpen={pendingProfile !== null}
          onOpenChange={(open) => {
            if (!open && !isSaving) closeChoice();
          }}
          purpose={isSaving ? 'required' : 'form'}
          width={460}
          aria-label="Recalibrate career profile"
          style={{ background: 'var(--color-carbon-surface, #151621)' }}
        >
          <div className="flex flex-col gap-4">
            <RoadmapRecalibrationChoice
              value={roadmapAction}
              onChange={setRoadmapAction}
              disabled={isSaving}
            />
            {pendingProfile && saveError && (
              <p role="alert" className="text-sm text-red-300">{saveError}</p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button label="Cancel" variant="secondary" onClick={closeChoice} isDisabled={isSaving} />
              <Button
                label={isSaving ? 'Saving...' : 'Save recalibrated profile'}
                variant="primary"
                onClick={confirmChoice}
                isDisabled={!roadmapAction || isSaving}
              />
            </div>
          </div>
        </Dialog>
      </main>
    </div>
  );
}
