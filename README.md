# Career Switch Assistant

Career Switch Assistant is a guided career-readiness platform for software professionals with 1–5 years of experience who want to move into a specific technical role or prepare for their next opportunity.

It turns an often confusing career transition into a focused, practical plan: identify the gap between a person's current experience and their target role, prioritize the skills that matter most, and help them follow a structured path toward becoming job-ready for their target role.

## The problem

Early-career and mid-junior software professionals frequently know they want to grow, but not what to do next. They may be aiming for a new specialization—such as frontend, backend, full-stack, cloud, data, DevOps, QA automation, or cybersecurity—or simply a stronger role at another company.

Generic roadmaps and scattered online courses rarely answer the questions that matter for an individual transition:

- Which skills are missing for my target role?
- What should I learn first, and what can I safely defer?
- Which projects best demonstrate that I can do the job?
- How do I turn my current experience into a credible resume, portfolio, and interview story?
- How can I measure whether I am actually job-ready?
- How to keep consistency by dividing large goals into trackable tasks? 

Without a structured answer, people spend time on low-impact learning, lose momentum, and may apply before they can confidently demonstrate the capabilities employers expect.

## Our product

Career Switch Assistant provides a personalized path from current role to target role. Users provide their resume in pdf format and describe their experience, skills, goals, and time availability; the product then helps them create and follow a role-specific transition plan.

The platform is designed to support the complete journey:

- **Role targeting:** clarify the destination role and the expectations associated with it.
- **Skill-gap analysis:** compare existing strengths with the practical technical, tooling, and communication skills needed next.
- **Personalized roadmap:** organize high-value learning into achievable milestones based on the user's current profile, target role, and available time.
- **Daily task notifier:** roadmap will be divided into daily tasks user can connect discord account to receive and update daily task 
- **Daily task tracker:** dedicated dashboard to track the progress of task 

Rather than treating a career change as a collection of courses, Career Switch Assistant treats it as an outcome-driven plan: become demonstrably ready for a particular technical role.

## Who it is for

The product is built for software professionals with roughly 1–5 years of experience who:

- want to specialize or switch technical tracks;
- are preparing for a more demanding engineering role;
- have learned independently but need structure and prioritization; or
- want clear career-readiness indicators.
- want to get personalised reminder on tasks and track the daily progress

## Product vision

Our goal is to make technical career advancement more deliberate and accessible. Every user should be able to see where they are today, understand what their chosen role requires, and follow a practical route to becoming a competitive candidate.

## Product block diagram

This simple diagram shows the initial product flow.

```mermaid
flowchart LR
    A[Software professional] --> B[Share resume, experience and target role]
    B --> C[Identify skill gaps]
    C --> D[Create personalized learning plan]
    D --> E[Track and update progress]
    E --> F[Job-ready candidate]
```

## Technology stack

### Confirmed

- **Monorepo:** npm workspaces
- **Web application:** Next.js, React, TypeScript
- **API:** NestJS, Node.js, TypeScript
- **Database:** PostgreSQL

### Proposed

- **Redis:** caching and background-job coordination
- **S3-compatible object storage:** private resume uploads
- **Authentication provider:** identity and session management
- **Background worker:** asynchronous resume, AI, and notification processing

Other technology choices will be documented as they are confirmed. See [ADR 001](docs/adr/001-technology-stack.md) for the decision status and outstanding questions.

## Local setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment files:**

   - Copy [apps/api/.env.example](apps/api/.env.example) to `apps/api/.env` and configure `DATABASE_URL`, `AUTH_SECRET`, and `SETTINGS_ENCRYPTION_KEY`.
   - Copy [apps/web/.env.example](apps/web/.env.example) to `apps/web/.env.local` and ensure `AUTH_SECRET` matches the API `AUTH_SECRET`.
   - Copy [.env.local.example](.env.local.example) to `.env.local` at the repository root (or edit `apps/api/.env.local`) for local overrides such as admin credentials.

3. **Run PostgreSQL migrations:**

   ```bash
   npm run prisma:migrate --workspace=@career-switch-assistant/api
   ```

4. **Start the web and API apps:**

   ```bash
   npm run dev
   ```

## Creating an admin user (local / self-hosted)

Administrator access controls `/settings` (per-tier Google Gemini model selection, encrypted API key storage, and Free vs. Premium quota exemptions). Because this project is open-source, no admin account is hardcoded — you designate administrators with environment variables in your gitignored `.env.local` file.

### Supported environment variables

| Variable | Where to set | Purpose |
| --- | --- | --- |
| `ADMIN_EMAIL` | `.env.local` or `apps/api/.env.local` | Primary admin email address. |
| `ADMIN_EMAILS` | `.env.local` or `apps/api/.env.local` | Optional comma-separated list of multiple admin emails. |
| `ADMIN_NAME` | `.env.local` or `apps/api/.env.local` | Optional display name when seeding (defaults to `Workspace Admin`). |
| `ADMIN_PASSWORD` | `.env.local` or `apps/api/.env.local` | Optional password hashed with bcrypt during `prisma:seed` for immediate `/login` access. |
| `ADMIN_EMAIL` / `ADMIN_EMAILS` | `apps/web/.env.local` | Optional server-side settings for Auth.js. Match the API allowlist if configured. |

### Option A: Seed the admin user directly (`prisma:seed`)

Add your admin details to `.env.local` at the repository root (or `apps/api/.env.local`):

```env
ADMIN_EMAIL=admin@example.com
ADMIN_NAME=Workspace Admin
ADMIN_PASSWORD=ChangeMeStrongPassword123!
```

Then run the Prisma seed command:

```bash
npm run prisma:seed --workspace=@career-switch-assistant/api
```

This creates the user with `role = ADMIN` (or promotes an existing user with that email) and stores the bcrypt-hashed password if `ADMIN_PASSWORD` is set. You can sign in immediately at `http://localhost:3000/login`.

### Option B: Auto-promote via `/signup`

If you prefer creating your account through the UI:

1. Set `ADMIN_EMAIL=you@example.com` (or `ADMIN_EMAILS=...`) in `.env.local` before starting the API server.
2. Open `http://localhost:3000/signup` and register with `you@example.com`.
3. New accounts whose email matches `ADMIN_EMAIL` or `ADMIN_EMAILS` are automatically persisted with `role = ADMIN` in PostgreSQL.

Once logged in as an admin, the **Administration → Settings** section appears in the sidebar (`http://localhost:3000/settings`). Other visitors see the standard not-found page if they open the URL directly.
