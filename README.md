# PhishGuard

**Intelligent Email Threat Detection** — a security workspace for inspecting suspicious messages, reviewing URLs, and understanding the evidence behind a risk assessment.

PhishGuard combines local heuristics, optional consent-based reputation checks, and an optional separately hosted ML classifier. It does not open submitted links, execute email HTML or attachments, store raw email bodies, or present a risk score as a calibrated probability. No trained model, dataset, or evaluation metric is bundled.

## Requirements

- Node.js 22.6 or newer and npm
- Python 3.11 or newer only for the optional ML pipeline
- A Supabase project for sign-in, saved history, reports, retention, and distributed rate limiting

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without Supabase credentials, email and URL scans still work in local mode, but sign-in, history, and persistence are unavailable. With Supabase configured, authenticated users can save and review their own results.

## Commands

```bash
npm run dev         # Start the development server
npm run lint        # Run ESLint
npm run typecheck   # Run TypeScript strict checks
npm test            # Run parser, scoring, URL, upload, and redirect tests
npm run test:ml     # Run Python ML data/evaluation unit tests
npm run build       # Create a production build with Webpack
npm run start       # Serve the production build
```

The SQL RLS smoke test is in `supabase/tests/rls.sql`; run it against a disposable Supabase local database after applying migrations.

## Implemented capabilities

- Public marketing page and responsive, accessible workspace navigation.
- Supabase Auth registration, sign-in, callback, sign-out, password update, profile settings, and account deletion.
- PostgreSQL migrations for profiles/roles, analysis metadata, findings, URL indicators/results, ML predictions, threat cache, audit logs, and shared rate limiting.
- Owner-scoped RLS. Authenticated clients can read and remove their own records; analysis writes use the server-only service role after server-side Auth verification.
- Email text analysis and bounded EML upload with MIME/header parsing, safe HTML-to-text extraction, URL and attachment metadata, and a 2 MB upload limit.
- Explainable sender, content, URL, and trusted-gateway authentication signals; missing checks are shown separately from failed checks.
- URL inspection without fetching the target, with private/local destination detection and optional Google Safe Browsing, URLhaus, and VirusTotal lookups.
- User-owned analysis history with search, verdict/date filters, risk sorting, pagination, and deletion.
- Real dashboard counts and daily activity, threat indicator history, report pages, JSON downloads, and PDF exports.
- Optional opt-in ML inference and a separate Python TF-IDF training/evaluation service. If no model is configured, the ML signal remains unavailable.
- Server-side rate limiting, privacy-conscious retention settings and cleanup, audit records, security headers, and Vercel Cron configuration. Production API requests fail closed until the shared Supabase rate limiter is configured.

## Supabase setup

1. Create a Supabase project and configure email/password Auth and the allowed callback URL `/auth/callback`.
2. Apply `supabase/migrations/0001_initial_schema.sql` using the Supabase SQL Editor or Supabase CLI migrations.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the web application.
4. Set `SUPABASE_SERVICE_ROLE_KEY` only in server environments. It is required for safe server-side persistence, threat cache writes, audit writes, account deletion, and the shared rate limiter. Never use it in browser code or expose it with a `NEXT_PUBLIC_` prefix.
5. Add the public app URL to `NEXT_PUBLIC_SITE_URL` and Supabase Auth redirect allow-list for registration confirmation.

The migration creates a `profiles` row and the basic `user` role when Supabase Auth creates an account. It does not make a second password table. Admin assignment is a database-operator task; clients cannot grant themselves roles.

## Environment variables

Copy `.env.example` and configure only the services you use. Provider keys and service credentials must remain server-only.

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase browser-safe project configuration.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only trusted writes, cache, audit, cleanup, account deletion, and distributed rate limiting.
- `TRUSTED_AUTH_SERVERS`: comma-separated exact `authserv-id` values from the receiving mail gateway. User-provided authentication headers are ignored for scoring unless the gateway is explicitly trusted.
- `GOOGLE_SAFE_BROWSING_API_KEY`, `VIRUSTOTAL_API_KEY`, `URLHAUS_AUTH_KEY`: optional reputation provider credentials. URLhaus can return results without an auth key, subject to current provider policy.
- `ML_SERVICE_URL`, `ML_SERVICE_API_KEY`: optional separately hosted ML inference endpoint. Message subject/body is sent only after an explicit per-scan opt-in.
- `CRON_SECRET`: strong random bearer secret for scheduled data-retention cleanup.
- `NEXT_PUBLIC_SITE_URL`: canonical app URL used in Auth confirmation links.

## ML pipeline

See [`ml-engine/README.md`](ml-engine/README.md). Training requires a legitimately obtained, documented, labeled dataset. The repository contains no sample dataset, trained artifact, or fabricated metrics. Training writes the actual split metrics and model artifact locally; artifacts and raw datasets are git-ignored.

## Security and privacy

- Email HTML is parsed as untrusted text; scripts and attachments are never executed or rendered.
- Full email bodies are processed in memory and not persisted by default.
- Reputation providers receive only selected public URL indicators, never the entire message. The user must opt in for each scan.
- ML inference receives message text only after a separate explicit opt-in for that scan.
- A URL's destination is never fetched by the server; provider lookups submit the URL string to configured providers after consent.
- Local scan mode rate limiting uses per-process memory and is not distributed. Production requires the service role key and database migration for its shared limiter; analysis APIs fail closed when those are unavailable.
- Risk scores are engineering scores, not calibrated probabilities. A SAFE result cannot guarantee safety.

Report security issues privately to the repository maintainer. Do not include real phishing messages, credentials, or personal data in public bug reports.

## Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for GitHub, Supabase, and Vercel setup. The repository is prepared for the requested `ghaithrb/PhishGuard` repository and `phishguard.vercel.app` hostname, but this workspace has not been published or deployed. Confirm the GitHub remote, account access, Supabase project, and Vercel domain before claiming those steps are complete.
