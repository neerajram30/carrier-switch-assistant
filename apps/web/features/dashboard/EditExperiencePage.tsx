"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Compass,
  FileUp,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react";
import { ExtractedDataReviewStep } from "@/features/onboarding/components/ExtractedDataReviewStep";
import { RoadmapRecalibrationChoice } from "@/features/onboarding/components/RoadmapRecalibrationChoice";
import { saveCareerProfile } from "@/features/onboarding/services/career-profile.service";
import {
  getExtractedDataFromStorage,
  refreshSavedResumeProfile,
  saveExtractedDataToStorage,
} from "@/features/onboarding/services/onboarding-storage";
import {
  uploadResumeDirectly,
  processResume,
} from "@/features/onboarding/services/resume-storage.service";
import { getAuthHeaders } from "@/lib/auth-headers";
import { fetchAiQuota, type UserQuotaStatus } from "@/lib/ai-quota";
import type {
  CareerProfileData,
  ExtractedCareerData,
  RoadmapAction,
} from "@/features/onboarding/types";

import { InternalPageLayout } from "@/features/navigation/InternalPageLayout";
import { ReviewPageSkeleton } from "@/features/onboarding/components/ReviewPageSkeleton";
import {
  invalidateClientCache,
  readClientCache,
  writeClientCache,
} from "@/lib/client-cache";

interface EditExperiencePageProps {
  initialData?: ExtractedCareerData;
  saveProfileFn?: typeof saveCareerProfile;
  uploadFn?: typeof uploadResumeDirectly;
  processFn?: typeof processResume;
}

export function EditExperiencePage({
  initialData,
  saveProfileFn = saveCareerProfile,
  uploadFn = uploadResumeDirectly,
  processFn = processResume,
}: EditExperiencePageProps) {
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = null;
  }

  const [extractedData, setExtractedData] =
    useState<ExtractedCareerData | null>(
      () =>
        initialData ||
        readClientCache<ExtractedCareerData>("experience:profile") ||
        null,
    );
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(
    () =>
      !initialData &&
      !readClientCache<ExtractedCareerData>("experience:profile"),
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profileNotFound, setProfileNotFound] = useState<boolean>(false);
  const [reloadTrigger, setReloadTrigger] = useState<number>(0);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Dialog and re-upload state
  const [isReuploadDialogOpen, setIsReuploadDialogOpen] =
    useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessingResume, setIsProcessingResume] = useState<boolean>(false);
  const [reuploadError, setReuploadError] = useState<string | null>(null);
  const [processedData, setProcessedData] =
    useState<ExtractedCareerData | null>(null);
  const [roadmapAction, setRoadmapAction] = useState<RoadmapAction | null>(null);
  const [reuploadCount, setReuploadCount] = useState<number>(0);
  const [reuploadBannerMessage, setReuploadBannerMessage] = useState<
    string | null
  >(null);
  const [quotaStatus, setQuotaStatus] = useState<UserQuotaStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialData || !isReuploadDialogOpen) return;
    let active = true;
    fetchAiQuota()
      .then((q) => {
        if (active && q) setQuotaStatus(q);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialData, isReuploadDialogOpen]);

  useEffect(() => {
    if (initialData) return;

    let isMounted = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    async function loadInitialProfileData() {
      // Yield to event loop to avoid cascading renders
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (!isMounted) return;

      let localData: ExtractedCareerData | null =
        readClientCache<ExtractedCareerData>("experience:profile");

      const fromStorage = getExtractedDataFromStorage();
      if (fromStorage && fromStorage.currentRole) {
        localData = { ...(localData || {}), ...fromStorage };
        setExtractedData(localData);
      }

      try {
        const storedProfile = sessionStorage.getItem("csa_career_profile");
        if (storedProfile) {
          const parsed = JSON.parse(storedProfile);
          if (parsed && typeof parsed === "object" && parsed.currentRole) {
            localData = {
              name: parsed.name || localData?.name || null,
              currentRole: parsed.currentRole,
              yearsOfExperience: Number(parsed.yearsOfExperience) || 0,
              skills: Array.isArray(parsed.skills) ? parsed.skills : [],
              targetRole:
                parsed.targetRole || localData?.targetRole || undefined,
              summary: parsed.summary || localData?.summary || undefined,
              workExperience: Array.isArray(parsed.workExperience)
                ? parsed.workExperience
                : localData?.workExperience || [],
              education: Array.isArray(parsed.education)
                ? parsed.education
                : localData?.education || [],
              projects: Array.isArray(parsed.projects)
                ? parsed.projects
                : localData?.projects || [],
            };
            setExtractedData(localData);
          }
        }
      } catch {
        // Fallback silently
      }

      if (!localData && isMounted) {
        setIsLoadingProfile(true);
      }

      // Fetch canonical career profile directly from PostgreSQL database
      try {
        const apiUrl =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
        const res = await fetch(`${apiUrl}/api/v1/career-profile`, {
          headers: getAuthHeaders(),
          signal: controller.signal,
        });
        if (!isMounted) return;

        if (res.ok) {
          const profile = await res.json();
          if (profile && profile.currentRole) {
            const next: ExtractedCareerData = {
              name: profile.name || localData?.name || null,
              currentRole: profile.currentRole,
              yearsOfExperience: Number(profile.yearsOfExperience) || 0,
              skills: Array.isArray(profile.skills) ? profile.skills : [],
              targetRole: profile.targetRole || undefined,
              summary: profile.summary || undefined,
              workExperience: Array.isArray(profile.workExperience)
                ? profile.workExperience
                : [],
              education: Array.isArray(profile.education)
                ? profile.education
                : [],
              projects: Array.isArray(profile.projects) ? profile.projects : [],
            };
            setExtractedData(next);
            setLoadError(null);
            setProfileNotFound(false);
            writeClientCache("experience:profile", next);
          } else if (!localData) {
            setProfileNotFound(true);
          }
        } else if (res.status === 404) {
          if (!localData) {
            setProfileNotFound(true);
          }
        } else {
          const errJson = await res.json().catch(() => ({}));
          const msg =
            errJson.message ||
            `Failed to load profile from database (${res.status} ${res.statusText}).`;
          if (!localData) {
            setLoadError(msg);
          }
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        if (!localData) {
          const isAbort = err instanceof Error && err.name === "AbortError";
          setLoadError(
            isAbort
              ? "Request timed out while loading your profile from the database. Please check your API connection and retry."
              : err instanceof Error
                ? err.message
                : "Unable to load your profile from the database.",
          );
        }
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          setIsLoadingProfile(false);
        }
      }
    }

    void loadInitialProfileData();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [initialData, reloadTrigger]);

  const handleConfirm = async (
    profile: CareerProfileData,
    fullData: ExtractedCareerData,
  ) => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    const fullProfileToSave = {
      ...profile,
      workExperience: fullData?.workExperience || [],
      education: fullData?.education || [],
      projects: fullData?.projects || [],
      suggestedPaths: fullData?.suggestedPaths || undefined,
      userPrompt: fullData?.summary || profile.summary || undefined,
    };

    // Save profile to sessionStorage so dashboard and exploration pick it up immediately
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(
          "csa_career_profile",
          JSON.stringify(fullProfileToSave),
        );
        saveExtractedDataToStorage(fullData);
      } catch {
        // Ignore fallback
      }
    }

    try {
      await saveProfileFn(fullProfileToSave, true);
      writeClientCache("experience:profile", fullData);
      invalidateClientCache("dashboard");
      invalidateClientCache("explore:paths");
      invalidateClientCache("track:");
      setSaveSuccess(true);
      setTimeout(() => {
        router?.push("/");
      }, 900);
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Failed to save your career profile to the database. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const closeReuploadDialog = () => {
    setIsReuploadDialogOpen(false);
    setSelectedFile(null);
    setProcessedData(null);
    setRoadmapAction(null);
    setReuploadError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = "";
    setSelectedFile(null);
    setProcessedData(null);
    setRoadmapAction(null);

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setReuploadError("Please upload a valid PDF or DOCX resume document.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setReuploadError("File size exceeds 10MB limit. Please upload a smaller file.");
      return;
    }

    setReuploadError(null);
    setSelectedFile(file);
    setIsProcessingResume(true);

    try {
      const uploadRes = await uploadFn(file);
      const processRes = await processFn(uploadRes.resumeId);
      if (!processRes.structuredData) {
        throw new Error("No career details were extracted. Try another PDF or DOCX resume.");
      }
      setProcessedData(processRes.structuredData);
    } catch (error) {
      setReuploadError(
        error instanceof Error ? error.message : "Unable to process your resume. Please try again.",
      );
    } finally {
      setIsProcessingResume(false);
    }
  };

  const handleConfirmReupload = async () => {
    if (!processedData || !roadmapAction || isSaving) return;

    setIsSaving(true);
    setReuploadError(null);

    const profile: CareerProfileData = {
      name: processedData.name || "Candidate",
      currentRole: processedData.currentRole || "Software Engineer",
      yearsOfExperience: String(processedData.yearsOfExperience ?? 3),
      skills: processedData.skills,
      summary: processedData.summary ?? "",
      workExperience: processedData.workExperience,
      education: processedData.education,
      projects: processedData.projects,
      suggestedPaths: processedData.suggestedPaths ?? [],
    };

    try {
      const saved = await saveProfileFn({ ...profile, roadmapAction }, true);
      const updatedData = { ...processedData, targetRole: saved.targetRole };
      refreshSavedResumeProfile(
        { ...profile, targetRole: saved.targetRole ?? undefined },
        roadmapAction,
      );
      saveExtractedDataToStorage(updatedData);
      setExtractedData(updatedData);
      writeClientCache("experience:profile", updatedData);
      setReuploadCount((prev) => prev + 1);
      setReuploadBannerMessage(
        roadmapAction === "keep"
          ? "Profile updated. Your roadmaps and progress were kept."
          : "Profile updated. Your roadmaps and progress were cleared.",
      );
      closeReuploadDialog();
    } catch (error) {
      setReuploadError(
        error instanceof Error ? error.message : "Unable to save your profile. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <InternalPageLayout
      badge="PROFILE"
      title="Profile & Experience Calibration"
      current="experience"
      maxWidth="100%"
      contentStyle={{
        padding: "16px clamp(12px, 2.5vw, 20px) 48px clamp(12px, 2.5vw, 20px)",
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* Re-upload Success Notification */}
      {reuploadBannerMessage && (
        <div className="flex items-center justify-between gap-3 p-3 sm:p-4 rounded-xl mb-4 bg-emerald-500/10 border border-emerald-500/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <StatusDot variant="success" label="Recreated" />
            <span
              style={{ fontSize: "0.84rem", color: "#86EFAC", fontWeight: 500 }}
            >
              {reuploadBannerMessage}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReuploadBannerMessage(null)}
            className="text-emerald-400 p-1 shrink-0 cursor-pointer bg-transparent border-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Profile Saved Success Alert Banner */}
      {saveSuccess && (
        <Card
          variant="green"
          elevation="none"
          style={{
            border:
              "1px solid var(--color-border-green, rgba(16, 185, 129, 0.3))",
            background:
              "linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(6, 182, 212, 0.04) 100%)",
          }}
        >
          <VStack gap={3} padding={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <HStack gap={3} align="center">
                <StatusDot variant="success" label="Profile Calibrated" />
                <VStack gap={1}>
                  <Heading
                    level={4}
                    weight="medium"
                    style={{ color: "var(--color-text-green)" }}
                  >
                    Career profile and experience saved successfully!
                  </Heading>
                  <Text
                    type="supporting"
                    style={{ color: "var(--color-text-green)" }}
                  >
                    Your calibrated competencies and work history are updated
                    across your flight deck.
                  </Text>
                </VStack>
              </HStack>

              <Button
                label="Return to Dashboard →"
                variant="primary"
                size="sm"
                onClick={() => router?.push("/")}
              />
            </HStack>
          </VStack>
        </Card>
      )}

      {/* Editable Experience & Profile Review Component */}
      {isLoadingProfile ? (
        <ReviewPageSkeleton hideTopHeader />
      ) : loadError && !extractedData ? (
        <Card
          variant="default"
          elevation="low"
          style={{
            background: "rgba(21, 22, 33, 0.95)",
            border: "1.5px solid rgba(239, 68, 68, 0.45)",
            padding: "36px 32px",
            textAlign: "center",
            borderRadius: 16,
          }}
        >
          <VStack gap={4} align="center">
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: "50%",
                background: "rgba(239, 68, 68, 0.15)",
                border: "1px solid rgba(239, 68, 68, 0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#F87171",
              }}
            >
              <AlertTriangle size={26} />
            </div>
            <VStack gap={2} align="center">
              <Heading level={2} weight="semibold" style={{ color: "#ffffff" }}>
                Unable to Load Profile Data
              </Heading>
              <Text
                type="supporting"
                color="secondary"
                style={{ maxWidth: 540, lineHeight: 1.6, color: "#FCA5A5" }}
              >
                {loadError}
              </Text>
            </VStack>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setIsLoadingProfile(true);
                setReloadTrigger((prev) => prev + 1);
              }}
              style={{
                background:
                  "linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)",
                color: "#ffffff",
                border: "none",
                borderRadius: 9999,
                padding: "10px 26px",
                fontSize: "0.88rem",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Retry Synchronization
            </button>
          </VStack>
        </Card>
      ) : profileNotFound || !extractedData ? (
        <Card
          variant="default"
          elevation="low"
          style={{
            background: "var(--color-carbon-surface, #151621)",
            border: "1px solid var(--color-gunmetal, #1f2433)",
            padding: "48px 32px",
            textAlign: "center",
            borderRadius: 16,
          }}
        >
          <VStack gap={4} align="center">
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "rgba(91, 99, 211, 0.12)",
                border: "1px solid rgba(152, 164, 247, 0.3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--color-periwinkle-glow, #98a4f7)",
              }}
            >
              <Compass size={28} />
            </div>
            <VStack gap={2} align="center">
              <Heading level={2} weight="semibold" style={{ color: "#ffffff" }}>
                No Career Profile Found Yet
              </Heading>
              <Text
                type="supporting"
                color="secondary"
                style={{ maxWidth: 520, lineHeight: 1.6 }}
              >
                Upload your resume or complete onboarding to populate your
                experience, verified skills, and transition baseline.
              </Text>
            </VStack>
            <Link href="/onboarding" style={{ textDecoration: "none" }}>
              <button
                type="button"
                style={{
                  background:
                    "linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 9999,
                  padding: "10px 26px",
                  fontSize: "0.88rem",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Start Onboarding →
              </button>
            </Link>
          </VStack>
        </Card>
      ) : (
        <ExtractedDataReviewStep
          key={reuploadCount}
          initialData={extractedData}
          onConfirm={handleConfirm}
          onBack={() => router?.push("/")}
          onReuploadResume={() => setIsReuploadDialogOpen(true)}
          isSaving={isSaving}
          saveError={saveError}
          onClearError={() => setSaveError(null)}
          hideBottomBar={true}
          hideTopHeader={true}
        />
      )}

      {/* Re-upload Resume Dialog Modal */}
      {isReuploadDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reupload-dialog-title"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            boxSizing: "border-box",
          }}
          onClick={(e) => {
            if (
              e.target === e.currentTarget &&
              !isProcessingResume &&
              !isSaving
            ) {
              closeReuploadDialog();
            }
          }}
        >
          <div
            style={{
              background: "#151621",
              border: "1px solid var(--color-gunmetal, #1f2433)",
              borderRadius: 16,
              maxWidth: 540,
              width: "100%",
              maxHeight: "calc(100dvh - 32px)",
              overflowY: "auto",
              padding: "clamp(16px, 4vw, 24px)",
              boxShadow:
                "0 25px 50px -12px rgba(0, 0, 0, 0.9), 0 1px 1px 0 rgba(255, 255, 255, 0.05) inset",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: "rgba(91, 99, 211, 0.15)",
                    border: "1px solid rgba(152, 164, 247, 0.3)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--color-periwinkle-glow, #98a4f7)",
                  }}
                >
                  <FileUp size={16} />
                </div>
                <h3
                  id="reupload-dialog-title"
                  style={{
                    fontSize: "1.15rem",
                    fontWeight: 600,
                    color: "#ffffff",
                    margin: 0,
                    letterSpacing: "-0.01em",
                  }}
                >
                  Re-upload Resume
                </h3>
              </div>

              <button
                type="button"
                onClick={closeReuploadDialog}
                disabled={isProcessingResume || isSaving}
                aria-label="Close dialog"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--color-muted-steel, #646e87)",
                  cursor: "pointer",
                  padding: 4,
                  borderRadius: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                className="hover:text-white hover:bg-white/[0.05]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Warning Message Notice */}
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 8,
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.25)",
                color: "#fca5a5",
                fontSize: "0.82rem",
                lineHeight: 1.5,
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <AlertCircle
                size={18}
                style={{ color: "#ef4444", flexShrink: 0, marginTop: 2 }}
              />
              <div>
                Saving replaces your profile details with information from this
                resume. You can keep or clear your current roadmaps and progress.
              </div>
            </div>

            {/* Free Tier AI Extraction Quota Status */}
            {quotaStatus && quotaStatus.resumeExtractionsLimit !== null && (
              <div
                role="status"
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  background:
                    quotaStatus.resumeExtractionsRemaining === 0
                      ? "rgba(245, 158, 11, 0.12)"
                      : "rgba(91, 99, 211, 0.1)",
                  border:
                    quotaStatus.resumeExtractionsRemaining === 0
                      ? "1px solid rgba(245, 158, 11, 0.35)"
                      : "1px solid rgba(152, 164, 247, 0.25)",
                  color:
                    quotaStatus.resumeExtractionsRemaining === 0
                      ? "#fde68a"
                      : "#c9d3ee",
                  fontSize: "0.78rem",
                  lineHeight: 1.45,
                }}
              >
                {quotaStatus.resumeExtractionsRemaining === 0 ? (
                  <span>
                    Free Plan limit reached ({quotaStatus.resumeExtractionsUsed}
                    /{quotaStatus.resumeExtractionsLimit} AI resume extractions
                    used). Manual editing on this page remains unlimited.
                  </span>
                ) : (
                  <span>
                    Free Plan:{" "}
                    <strong style={{ color: "#ffffff" }}>
                      {quotaStatus.resumeExtractionsRemaining}
                    </strong>{" "}
                    of {quotaStatus.resumeExtractionsLimit} AI resume
                    extractions remaining. Manual profile edits are unlimited.
                  </span>
                )}
              </div>
            )}

            {/* Error Banner if any */}
            {reuploadError && (
              <div
                role="alert"
                style={{
                  padding: "8px 12px",
                  borderRadius: 6,
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  color: "#f87171",
                  fontSize: "0.8rem",
                }}
              >
                {reuploadError}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              data-testid="reupload-file-input"
              aria-label="Upload new resume file"
              disabled={isProcessingResume || isSaving || quotaStatus?.resumeExtractionsRemaining === 0}
              accept=".pdf,.docx"
              onChange={handleFileChange}
              hidden
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessingResume || isSaving || quotaStatus?.resumeExtractionsRemaining === 0}
              className="flex w-full flex-col items-center gap-2.5 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-6 text-center hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: "rgba(91, 99, 211, 0.1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--color-periwinkle-glow, #98a4f7)",
                }}
              >
                <UploadCloud size={22} />
              </span>

              <span>
                <span
                  style={{
                    display: "block",
                    fontSize: "0.88rem",
                    fontWeight: 500,
                    color: "#ffffff",
                  }}
                >
                  {selectedFile
                    ? selectedFile.name
                    : "Choose a resume file"}
                </span>
                <span
                  style={{
                    display: "block",
                    fontSize: "0.74rem",
                    color: "var(--color-muted-steel, #646e87)",
                    marginTop: 2,
                  }}
                >
                  Supports PDF or DOCX up to 10MB
                </span>
              </span>
            </button>

            {/* Extraction Telemetry Status & Skeleton Loading */}
            {isProcessingResume && (
              <div className="flex flex-col gap-3">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 14px",
                    borderRadius: 8,
                    background: "rgba(91, 99, 211, 0.1)",
                    border: "1px solid rgba(152, 164, 247, 0.25)",
                    fontSize: "0.82rem",
                    color: "var(--color-periwinkle-glow, #98a4f7)",
                  }}
                >
                  <Loader2 size={16} className="animate-spin" />
                  <span>
                    Extracting work history, competencies, and role data...
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-[#0f101a] border border-[#1f2433] flex flex-col gap-2.5 animate-pulse">
                  <div className="h-4 w-48 rounded bg-[#1f2433]" />
                  <div className="flex gap-2">
                    <div className="h-5 w-16 rounded-full bg-[#1f2433]" />
                    <div className="h-5 w-20 rounded-full bg-[#1f2433]" />
                    <div className="h-5 w-14 rounded-full bg-[#1f2433]" />
                  </div>
                  <div className="h-3 w-3/4 rounded bg-[#1f2433]" />
                </div>
              </div>
            )}

            {/* Extracted Preview */}
            {processedData && !isProcessingResume && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  padding: "12px 14px",
                  borderRadius: 8,
                  background: "rgba(16, 185, 129, 0.08)",
                  border: "1px solid rgba(16, 185, 129, 0.25)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "#86EFAC",
                    fontSize: "0.84rem",
                    fontWeight: 500,
                  }}
                >
                  <CheckCircle2 size={16} />
                  <span>Resume parsed successfully</span>
                </div>
                <div
                  style={{
                    fontSize: "0.76rem",
                    color: "#94a3b8",
                    lineHeight: 1.4,
                  }}
                >
                  Current role:{" "}
                  <strong style={{ color: "#ffffff" }}>
                    {processedData.currentRole}
                  </strong>{" "}
                  ({processedData.yearsOfExperience} yrs) ·{" "}
                  {processedData.skills.length} skills ·{" "}
                  {processedData.workExperience.length} work experience entries
                  found.
                </div>
              </div>
            )}

            {processedData && !isProcessingResume && (
              <RoadmapRecalibrationChoice
                value={roadmapAction}
                onChange={setRoadmapAction}
                disabled={isSaving}
              />
            )}

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Button
                label="Cancel"
                variant="secondary"
                size="sm"
                onClick={closeReuploadDialog}
                isDisabled={isProcessingResume || isSaving}
              />
              <Button
                label={isSaving ? "Saving..." : "Save recalibrated profile"}
                variant="primary"
                size="sm"
                onClick={handleConfirmReupload}
                isDisabled={!processedData || !roadmapAction || isProcessingResume || isSaving}
              />
            </div>
          </div>
        </div>
      )}
    </InternalPageLayout>
  );
}

export default EditExperiencePage;
