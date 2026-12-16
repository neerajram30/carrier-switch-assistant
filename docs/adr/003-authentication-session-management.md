# ADR 003: User Session Management with NextAuth & JWT

## Status

Confirmed

## Context

Career Switch Assistant requires secure, standards-compliant session management across its Next.js frontend web application and NestJS backend API. Users authenticate via email/password credentials or OAuth providers (Google, GitHub). Protected routes must reject unauthenticated requests and maintain session state across client navigations.

## Decision

Adopt NextAuth (Auth.js v5) with a JWT session strategy for the web client, backed by signed JWT tokens and secure HTTP cookies:

1. **Session Strategy:**
   - Use `strategy: 'jwt'` with an explicit 30-day session maximum age (`maxAge: 30 * 24 * 60 * 60`).
   - Store session tokens in encrypted, signed cookies with `httpOnly: true`, `sameSite: 'lax'`, and `secure: process.env.NODE_ENV === 'production'`.

2. **Decoupled Architecture (`auth.config.ts` & `auth.ts`):**
   - Place pure authentication configuration, provider definitions, and callbacks in [auth.config.ts](file:///c:/Users/asus/OneDrive/Desktop/Projects/carrier-switch-assistant/apps/web/auth.config.ts) for compatibility with Edge middleware, unit test environments, and client imports.
   - Initialize the NextAuth handlers in [auth.ts](file:///c:/Users/asus/OneDrive/Desktop/Projects/carrier-switch-assistant/apps/web/auth.ts).

3. **Backend API Token Synchronization:**
   - On valid credential submission, NextAuth's `authorize` handler verifies credentials against the NestJS API (`/api/v1/auth/login`).
   - The returned `accessToken` is embedded into the NextAuth JWT token and session user object (`session.user.apiToken`), enabling authorized API communication via `Authorization: Bearer <token>`.
   - The API has no OAuth account-sync endpoint. Any future OAuth integration that issues API tokens must verify provider identity before account linking or token issuance.
   - Administrative access and quota exemptions use the persisted user role. The operator seed creates new administrators or resets existing administrator passwords. Public signup creates regular users.

4. **Route Protection & Security Enforcement:**
   - Next.js middleware guards protected routes (`/dashboard`, `/onboarding`, `/explore`, `/track`, `/experience`, `/edit-experience`), redirecting unauthenticated users to `/` with the original `callbackUrl`.
   - Credentials input validation checks email format and sanitizes parameters before any API communication.
   - Session termination (`signOut`) cleanly clears client storage and invalidates the session cookie.

## Consequences

- Secure, cross-site scripting (XSS)-resilient cookie management with `httpOnly` flags.
- Consistent user session across page reloads and client-side transitions via `<SessionProvider>`.
- Full compatibility with existing NestJS `AuthGuard` and `HybridAuthUserProvider`.

## Upgrading an existing installation

Before reopening public access, rotate `AUTH_SECRET` on both the API and web deployment to invalidate previously issued tokens and sessions. Review existing administrator accounts and OAuth account links against trusted records. Remove unauthorized roles and links, check activity since initial deployment, and rotate other credentials if review indicates exposure. Keep the API in production mode on every internet-facing deployment.
