"use client";

import React from "react";
import { Lock, ShieldAlert, User } from "lucide-react";
import type { UserTier } from "@/lib/admin";

interface AdminAccessGateProps {
  currentEmail: string;
  adminEmail?: string | null;
  userTier: UserTier;
}

export function AdminAccessGate({
  currentEmail,
  adminEmail,
  userTier,
}: AdminAccessGateProps) {
  const tierLabel = userTier === "premium" ? "Premium Plan" : "Free Plan";

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Current User Account & Plan Card */}
      <section
        aria-labelledby="account-summary-heading"
        style={{
          background: "var(--color-carbon-surface, #151621)",
          border: "1px solid var(--color-gunmetal, #1f2433)",
          boxShadow:
            "var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)",
          borderRadius: 14,
          padding: "clamp(14px, 2.5vw, 20px)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <User
              size={16}
              aria-hidden="true"
              style={{ color: "var(--color-periwinkle-glow, #98a4f7)" }}
            />
            <div>
              <h2
                id="account-summary-heading"
                style={{
                  fontSize: "1rem",
                  fontWeight: 500,
                  color: "var(--color-pure-white, #ffffff)",
                  margin: 0,
                  letterSpacing: "-0.01em",
                }}
              >
                Account &amp; Plan Overview
              </h2>
              <p
                style={{
                  fontSize: "0.76rem",
                  color: "var(--color-muted-steel, #646e87)",
                  margin: "2px 0 0 0",
                }}
              >
                {currentEmail}
              </p>
            </div>
          </div>

          <span
            style={{
              borderRadius: 9999,
              border: "1px solid var(--color-gunmetal, #1f2433)",
              background: "var(--color-void-black, #0f101a)",
              padding: "4px 12px",
              fontSize: "0.74rem",
              fontWeight: 500,
              color: "var(--color-frost, #c9d3ee)",
            }}
          >
            {tierLabel}
          </span>
        </div>
      </section>

      {/* Admin Access Restriction Card */}
      <section
        role="status"
        aria-labelledby="admin-restricted-heading"
        style={{
          background: "var(--color-carbon-surface, #151621)",
          border: "1px solid var(--color-gunmetal, #1f2433)",
          boxShadow:
            "var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)",
          borderRadius: 14,
          padding: "clamp(14px, 2.5vw, 20px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <ShieldAlert
            size={16}
            aria-hidden="true"
            style={{ color: "#FBBF24", marginTop: 2, flexShrink: 0 }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <h2
                id="admin-restricted-heading"
                style={{
                  fontSize: "1rem",
                  fontWeight: 500,
                  color: "var(--color-pure-white, #ffffff)",
                  margin: 0,
                  letterSpacing: "-0.01em",
                }}
              >
                Administrator Access Required
              </h2>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  borderRadius: 9999,
                  border: "1px solid var(--color-gunmetal, #1f2433)",
                  background: "var(--color-void-black, #0f101a)",
                  padding: "2px 8px",
                  fontSize: "0.68rem",
                  fontWeight: 500,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "var(--color-muted-steel, #646e87)",
                }}
              >
                <Lock size={10} aria-hidden="true" />
                <span>Restricted</span>
              </span>
            </div>
            <p
              style={{
                fontSize: "0.8rem",
                color: "var(--color-frost, #c9d3ee)",
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              AI model selection, Gemini API key integration, and Free / Premium
              tier routing are restricted to the workspace administrator
              {adminEmail ? (
                <>
                  {" "}
                  (
                  <span
                    style={{ color: "var(--color-periwinkle-glow, #98a4f7)" }}
                  >
                    {adminEmail}
                  </span>
                  )
                </>
              ) : null}
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
