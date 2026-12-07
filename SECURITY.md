# Security notes

## Data handling

Raw email bodies are held in memory for the duration of a request and are not written to the database or application logs. Saved records contain sender/subject metadata, verdict and score, evidence findings, URLs, and provider results. Users can configure analysis retention; a daily Vercel Cron task removes expired analyses and cache entries. Retention cleanup requires `CRON_SECRET`, a deployed production cron, and a working server-only Supabase service role key.

Threat intelligence requests are off unless a user opts in on the current scan. Only up to three extracted public HTTP(S) URL indicators are sent for email scans. The URL scanner sends the one submitted URL. The server never requests the URL's destination. A separate opt-in sends message text to the administrator-configured ML endpoint.

## Database authorization

Authenticated reads and deletes are scoped by RLS to `auth.uid()`. Browser clients cannot insert analyses, findings, URL records, threat cache entries, ML predictions, or audit records. Server writes happen only after Supabase Auth verifies the user. The service role key bypasses RLS and must only be used in trusted server modules.

## Authentication evidence

Headers pasted by a user or included in an uploaded EML file are untrusted and can be forged. PhishGuard displays `Authentication-Results` as context but never uses message-supplied values in its risk score. A trusted gateway integration would need to provide server-authenticated evidence before those results can be scored.

## Rate limits

Supabase's atomic RPC stores shared production limits. Development fallback limits are process-local and provide no cross-instance guarantee. Production analysis and authenticated API requests fail closed when the service role key or limiter RPC is unavailable; configure the service role key and apply the migration before deployment.

## Reporting issues

Do not include real email contents, credentials, private URLs, or user data in public reports.
