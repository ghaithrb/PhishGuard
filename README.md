# PhishGuard

**Intelligent Email Threat Detection** — a security workspace for inspecting suspicious messages, reviewing URLs, and understanding the evidence behind a risk assessment.

This repository is being built in milestones. The current Phase 1 foundation includes the public landing page, the responsive workspace shell, and an honest dashboard preview. Authentication, persistence, analysis, and threat-provider integrations are not connected yet. Dashboard values are intentionally empty until they come from real data.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The public landing page is at `/`; the Phase 1 workspace preview is at `/dashboard`.

## Available commands

```bash
npm run dev        # Start the local development server
npm run lint       # Run ESLint
npm run typecheck  # Run the TypeScript checker
npm run build      # Create a production build with Webpack
npm run start      # Serve the production build
```

## Technology

- Next.js App Router, React, and TypeScript
- Tailwind CSS v4, shadcn/ui configuration, and a reusable PhishGuard design system
- Lucide React icons
- Supabase, Zod, React Hook Form, and Recharts dependencies for upcoming application phases
- A restrictive baseline Content Security Policy and common browser security headers in `next.config.ts`

## Environment variables

Copy `.env.example` to `.env.local`. Supabase and threat-intelligence credentials are not needed for the Phase 1 preview. Add provider secrets only to the server environment; never expose secret keys through `NEXT_PUBLIC_*` variables. No secrets are included in this repository.

## Planned milestones

1. **Foundation and interface:** landing page, design system, responsive dashboard shell. *(Current milestone.)*
2. **Identity and storage:** Supabase Auth, PostgreSQL migrations, ownership policies, and protected routes.
3. **Scanning workflow:** text and EML input, safe parsing, upload validation, and API validation.
4. **Explainable analysis:** independent detection signals, URL extraction, findings, and configurable risk scoring.
5. **Machine learning:** documented dataset workflow, training and evaluation, and a separately hosted prediction interface. No trained model or metrics are claimed yet.
6. **Threat intelligence and history:** provider adapters with privacy controls, URL scanning, and user-owned analysis history.
7. **Reports and hardening:** exports, settings, security review, and feature tests.
8. **Release preparation:** deployment configuration, production checks, and GitHub/Vercel setup.

## Deployment status

The project is structured for a Next.js deployment, but it has not been pushed to GitHub or deployed to Vercel. Those steps require the target accounts and environment configuration. See `.env.example` for the planned configuration surface.
