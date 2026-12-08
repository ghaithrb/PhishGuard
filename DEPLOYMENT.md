# Deployment guide

## GitHub

The GitHub repository is [`ghaithrb/PhishGuard-Intelligent-Phishing-Detection`](https://github.com/ghaithrb/PhishGuard-Intelligent-Phishing-Detection). Import this repository into Vercel and deploy the reviewed `main` branch. Review `git status` and confirm `.env.local`, provider keys, Python datasets, and generated model artifacts are ignored before pushing changes.

GitHub Actions in `.github/workflows/ci.yml` run lint, type checking, application tests, Python unit tests, and the production build on pushes and pull requests. CI does not need production credentials; do not add secrets to the workflow for these checks.

## Supabase

1. Create a project and save the project URL, public anon key, and service role key into the matching deployment settings.
2. Apply `supabase/migrations/0001_initial_schema.sql` once. The migration enables RLS on user-owned tables and restricts record creation to server-side service-role writes. A service-role key is never used in browser code.
3. Configure Supabase Auth email/password providers, your site URL, and the callback `/auth/callback`.
4. Set `NEXT_PUBLIC_SITE_URL` to your production app URL and add `https://<your-domain>/auth/callback` to Supabase Auth redirect URLs. The live demo currently uses `https://phishguard-two-phi.vercel.app`.
5. Message-supplied `Authentication-Results` headers are always excluded from scoring. Do not configure a trusted authserv-id for user-provided mail; a future gateway integration must verify those results outside the message.
6. Run `supabase/tests/rls.sql` against a disposable local Supabase database to check user isolation and server-only writes.

## Vercel

1. Import the GitHub repository into Vercel and select the Next.js framework preset. The production command is `npm run build`; route handlers use the Node.js runtime.
2. Configure the environment variables in `.env.example` for Preview and Production as appropriate. Never add service role, provider, cron, or ML keys under a `NEXT_PUBLIC_` name.
3. Ensure the project uses Node.js 22 or newer.
4. The current live demo URL is `https://phishguard-two-phi.vercel.app`. Set `NEXT_PUBLIC_SITE_URL` and the Supabase Auth callback allow-list to the URL assigned to your own deployment.
5. The included `vercel.json` registers daily retention cleanup. Vercel Cron invokes the configured API route on production deployments with an `Authorization: Bearer $CRON_SECRET` header. Set a high-entropy `CRON_SECRET` and the server-only Supabase service role key. Retention cleanup deletes expired analyses, expired reputation cache entries, and expired rate-limit buckets.
6. Set provider API keys only for the providers approved for your deployment. Keep provider sharing disabled by default in user flows.
7. Review Vercel function logs and provider quotas after launch. Analysis calls are bounded by input size, provider timeouts, and route duration settings.

## Local production check

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run test:ml
npm run build
```

The application build can be verified without credentials. Auth, persistence, distributed rate limiting, provider lookup, and scheduled retention require the corresponding Supabase/Vercel environment configuration and are not confirmed by a local build alone.
