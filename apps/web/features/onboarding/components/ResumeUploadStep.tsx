"use client";

import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { FileText, Sparkles } from "lucide-react";
import type { UserQuotaStatus } from "@/lib/ai-quota";
import { useResumeUpload } from "../hooks/useResumeUpload";
import { saveExtractedDataToStorage } from "../services/onboarding-storage";
import type {
  ExtractedCareerData,
  ProcessedResumeResult,
  UploadedResumeInfo,
} from "../types";
import {
  analyzePromptDirectly,
  processResume,
  uploadResumeDirectly,
  type UploadResumeResult,
} from "../services/resume-storage.service";

const TELEMETRY_STAGES = [
  "Scanning document structure & career timeline",
  "Extracting core role & competencies",
  "Decoding technical skills & proficiency signals",
  "Calibrating baseline telemetry",
];

interface ResumeUploadStepProps {
  onSuccess?: (file: File, resumeInfo: UploadedResumeInfo) => void;
  onContinueToReview?: (extractedData: ExtractedCareerData) => void;
  onSwitchToManual?: () => void;
  uploadFn?: (file: File) => Promise<UploadResumeResult>;
  processFn?: (resumeId: string) => Promise<ProcessedResumeResult>;
  autoProcess?: boolean;
  quotaStatus?: UserQuotaStatus | null;
}

export function ResumeUploadStep({
  onSuccess,
  onContinueToReview,
  onSwitchToManual,
  uploadFn = uploadResumeDirectly,
  processFn = processResume,
  autoProcess = false,
  quotaStatus = null,
}: ResumeUploadStepProps) {
  const [telemetryStepIndex, setTelemetryStepIndex] = useState(0);
  const [promptText, setPromptText] = useState("");
  const [isPromptGenerating, setIsPromptGenerating] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);

  const {
    selectedFile,
    validationError,
    uploadState,
    processedResult,
    failureType,
    handleFileChange,
    startProcessing,
    retryProcessing,
    clearError,
  } = useResumeUpload(
    onSuccess,
    uploadFn,
    processFn,
    undefined,
    autoProcess,
  );

  useEffect(() => {
    if (uploadState !== "processing") {
      return;
    }
    const interval = setInterval(() => {
      setTelemetryStepIndex((prev) => Math.min(prev + 1, TELEMETRY_STAGES.length - 1));
    }, 700);
    return () => {
      clearInterval(interval);
      setTelemetryStepIndex(0);
    };
  }, [uploadState]);

  const structured = processedResult?.structuredData;

  const handleGenerateClick = async () => {
    // 1. If file is already processed
    if (uploadState === "processed" && structured) {
      if (onContinueToReview) {
        onContinueToReview(structured);
      }
      return;
    }

    // 2. If file is uploaded but not processed yet
    if (uploadState === "uploaded" && selectedFile) {
      await startProcessing(undefined, promptText.trim() || undefined);
      return;
    }

    // 3. If user typed in the prompt box (or wants to generate baseline from prompt)
    if (!selectedFile && !promptText.trim()) {
      setPromptError("Please attach a resume file (PDF or DOCX) or write about your career in the prompt box.");
      return;
    }

    setPromptError(null);
    setIsPromptGenerating(true);
    try {
      const extracted = await analyzePromptDirectly(promptText.trim());
      saveExtractedDataToStorage(extracted);
      if (onContinueToReview) {
        onContinueToReview(extracted);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to analyze career prompt with AI. Please check your connection and retry.";
      setPromptError(message);
    } finally {
      setIsPromptGenerating(false);
    }
  };

  return (
    <VStack gap={6} width="100%">
      {/* Wireframe Header */}
      <VStack gap={2}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={20} style={{ color: "var(--color-periwinkle-glow, #98a4f7)" }} />
          <Heading level={2} weight="semibold" style={{ fontSize: "1.25rem", margin: 0 }}>
            Write about your career
          </Heading>
        </div>
        <Heading level={1} weight="medium" style={{ color: "var(--color-pure-white, #ffffff)", fontSize: "clamp(1.2rem, 3.5vw, 1.45rem)", margin: 0 }}>
          Build your career baseline
        </Heading>
        <Text type="supporting" color="secondary">
          Upload your resume to automatically extract your skills, experience, and current role.
        </Text>
      </VStack>

      {/* Inline Validation / Failure Error Alert */}
      {(validationError || promptError) && (
        <Card variant="red" elevation="none">
          <VStack gap={3} padding={3}>
            <HStack gap={2} align="center">
              <StatusDot variant="error" label="Error" />
              <Heading
                level={3}
                weight="semibold"
                style={{ color: "var(--color-text-red)" }}
              >
                {promptError
                  ? "Career analysis error"
                  : failureType === "processing_failed"
                    ? "Resume processing failed"
                    : "Resume couldn't be uploaded"}
              </Heading>
            </HStack>
            <Text type="body" style={{ color: "var(--color-text-red)" }}>
              {promptError || validationError?.message}
            </Text>
            <HStack gap={3} justify="end">
              {!promptError && failureType === "processing_failed" && (
                <Button
                  label="Retry processing"
                  variant="primary"
                  onClick={retryProcessing}
                />
              )}
              <Button
                label={promptError ? "Dismiss" : "Choose another file"}
                variant="secondary"
                onClick={() => {
                  setPromptError(null);
                  clearError();
                }}
              />
            </HStack>
          </VStack>
        </Card>
      )}

      {/* Main Elegant Prompt Box with Integrated Resume Upload Zone */}
      <div
        style={{
          background: "var(--color-carbon-surface, #151621)",
          border: "1px solid var(--color-gunmetal, #1f2433)",
          boxShadow: "var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)",
          borderRadius: 16,
          padding: "clamp(14px, 3.5vw, 24px)",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          width: "100%",
          boxSizing: "border-box",
        }}
      >
        {/* Prompt Input Box */}
        {quotaStatus && quotaStatus.resumeExtractionsLimit !== null && (
          <div
            role="status"
            style={{
              padding: "8px 12px",
              borderRadius: 10,
              background: "rgba(91, 99, 211, 0.08)",
              border: "1px solid rgba(152, 164, 247, 0.22)",
              fontSize: "0.76rem",
              color: "#c9d3ee",
            }}
          >
            Free Plan: {quotaStatus.resumeExtractionsRemaining} of{" "}
            {quotaStatus.resumeExtractionsLimit} AI resume extractions remaining.
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label
            htmlFor="career-prompt-input"
            style={{
              fontSize: "0.85rem",
              fontWeight: 500,
              color: "var(--color-frost, #c9d3ee)",
              letterSpacing: "-0.01em",
            }}
          >
            Prompt: Tell us about your technical background or target transition
          </label>
          <textarea
            id="career-prompt-input"
            rows={4}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="e.g. Senior Frontend Engineer with 5 years in React, TypeScript, and system design. Looking to transition into Cloud Solutions Architecture and Distributed Systems..."
            style={{
              width: "100%",
              background: "var(--color-void-black, #0f101a)",
              border: "1px solid var(--color-gunmetal, #1f2433)",
              borderRadius: 10,
              padding: "12px 16px",
              color: "var(--color-pure-white, #ffffff)",
              fontSize: "0.95rem",
              fontFamily: "var(--font-helvetica-now-text, inherit)",
              lineHeight: 1.55,
              resize: "vertical",
              outline: "none",
              boxSizing: "border-box",
              transition: "border-color 0.2s ease",
            }}
            onFocus={(e) => (e.target.style.borderColor = "var(--color-periwinkle-glow, #98a4f7)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--color-gunmetal, #1f2433)")}
          />
        </div>

        {/* Upload Attachment States inside Prompt Box */}
        {uploadState === "processed" && selectedFile ? (
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <StatusDot variant="success" label="Analysis Complete" />
              <div className="min-w-0 flex-1">
                <Text type="body" weight="medium" style={{ color: "var(--color-pure-white, #ffffff)" }}>
                  Resume analysis complete ({selectedFile.name})
                </Text>
                <Text
                  type="supporting"
                  color="secondary"
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  Detected Role: {structured?.currentRole || "Role"} • Experience: {structured?.yearsOfExperience || 0} years • Skills identified: {structured?.skills?.length || 0}
                </Text>
              </div>
            </div>
            <div className="shrink-0 self-start sm:self-auto">
              <Button label="Change file" variant="ghost" size="sm" onClick={clearError} />
            </div>
          </div>
        ) : uploadState === "processing" && selectedFile ? (
          <div
            style={{
              background: "rgba(6, 182, 212, 0.08)",
              border: "1px solid rgba(6, 182, 212, 0.3)",
              borderRadius: 10,
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <StatusDot variant="accent" label="Processing" isPulsing />
              <Heading level={4} weight="medium" style={{ color: "var(--color-text-cyan, #06b6d4)" }}>
                Analyzing your resume with AI...
              </Heading>
            </div>
            <Text type="supporting" style={{ color: "var(--color-text-cyan, #06b6d4)" }}>
              Extracting your skills, experience, and current role to prepare your career profile.
            </Text>
            <VStack gap={1} width="100%">
              {TELEMETRY_STAGES.map((stage, idx) => {
                const isDone = idx < telemetryStepIndex;
                const isCurrent = idx === telemetryStepIndex;
                return (
                  <HStack
                    key={stage}
                    gap={2}
                    align="center"
                    style={{
                      padding: "4px 8px",
                      borderRadius: 6,
                      background: isCurrent ? "rgba(6, 182, 212, 0.12)" : "transparent",
                      opacity: isDone ? 0.75 : isCurrent ? 1 : 0.4,
                    }}
                  >
                    <span style={{ fontSize: "0.8rem", color: isCurrent ? "#06b6d4" : "#94a3b8" }}>
                      {isDone ? "✓" : isCurrent ? "●" : "○"}
                    </span>
                    <Text
                      type="supporting"
                      style={{ color: isCurrent ? "#06b6d4" : "#94a3b8", fontSize: "0.8rem" }}
                    >
                      {stage}
                    </Text>
                  </HStack>
                );
              })}
            </VStack>
          </div>
        ) : uploadState === "uploaded" && selectedFile ? (
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-[#0f101a] border border-[#1f2433]"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <FileText size={20} className="shrink-0 mt-0.5 sm:mt-0 text-[#98a4f7]" />
              <div className="min-w-0 flex-1">
                <Heading level={3} weight="medium" style={{ fontSize: "0.95rem", margin: 0, color: "var(--color-pure-white, #ffffff)" }}>
                  Resume uploaded
                </Heading>
                <Text type="supporting" color="secondary">
                  Your resume has been securely uploaded and is ready for analysis.
                </Text>
                <Text type="supporting" color="secondary" style={{ fontSize: "0.78rem" }}>
                  File: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </Text>
              </div>
            </div>
            <div className="shrink-0 self-start sm:self-auto">
              <Button label="Choose another file" variant="ghost" size="sm" onClick={clearError} />
            </div>
          </div>
        ) : (uploadState === "validating" || uploadState === "uploading") && selectedFile ? (
          <div
            style={{
              background: "var(--color-void-black, #0f101a)",
              border: "1px solid var(--color-gunmetal, #1f2433)",
              borderRadius: 10,
              padding: "14px",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <StatusDot variant="accent" label="Uploading" isPulsing />
            <div>
              <Heading level={3} weight="medium" style={{ fontSize: "0.95rem", margin: 0, color: "var(--color-frost, #c9d3ee)" }}>
                {uploadState === "validating" ? "Validating your resume..." : "Uploading your resume..."}
              </Heading>
              <Text type="supporting" color="secondary">
                {uploadState === "validating" ? "Checking file format and size..." : "Uploading your resume to secure storage..."}
              </Text>
              {selectedFile && (
                <Text type="supporting" color="secondary" style={{ fontSize: "0.78rem" }}>
                  File: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </Text>
              )}
            </div>
          </div>
        ) : (
          /* Dropzone Integrated in Prompt Card */
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <FileInput
              label="Upload resume (PDF or DOCX)"
              mode="dropzone"
              value={selectedFile}
              onChange={handleFileChange}
              description="Supports PDF or DOCX (Max 5 MB)"
              placeholder="Drop your resume here, or browse files"
            />
          </div>
        )}

        {/* Action Button Controls (Generate / Submit & Manual Entry) */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-[#1f2433] w-full"
        >
          {uploadState === "processed" ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                id="generate-details-button"
                onClick={() => {
                  if (onContinueToReview && structured) {
                    onContinueToReview(structured);
                  }
                }}
                aria-label="Continue to review extracted data →"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-6 text-sm font-medium text-white transition-opacity cursor-pointer"
                style={{
                  background: "linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)",
                  border: "none",
                  boxShadow: "var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)",
                }}
              >
                <span className="whitespace-normal sm:whitespace-nowrap">Continue to review extracted data →</span>
              </button>
              <span className="text-xs sm:text-sm text-emerald-400">
                Resume analysis complete
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                id="generate-details-button"
                onClick={() => void handleGenerateClick()}
                disabled={isPromptGenerating || uploadState === "processing"}
                aria-label={selectedFile ? "Analyze resume with AI →" : "Generate Analysis Details →"}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-6 text-sm font-medium text-white transition-opacity cursor-pointer"
                style={{
                  background: "linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)",
                  border: "none",
                  cursor: isPromptGenerating || uploadState === "processing" ? "not-allowed" : "pointer",
                  boxShadow: "var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)",
                }}
              >
                <Sparkles size={16} className="shrink-0" />
                <span className="whitespace-normal sm:whitespace-nowrap">
                  {uploadState === "processing" || isPromptGenerating
                    ? "Analyzing..."
                    : selectedFile
                    ? "Analyze resume with AI →"
                    : "Generate Analysis Details →"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      <Text type="supporting" color="secondary" style={{ textAlign: "center" }}>
        Your resume is used to build your career profile. If AI processing is enabled, resume text and goals may be sent to Google Gemini.
      </Text>
    </VStack>
  );
}
