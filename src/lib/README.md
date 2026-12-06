# Application logic

Keep domain logic out of React components. As implementation advances, use these boundaries:

- `email-parser/` for safe extraction from pasted messages and EML files.
- `feature-extraction/` for deterministic content and sender indicators.
- `authentication-analysis/` for SPF, DKIM, and DMARC evidence parsed from headers.
- `url-analysis/` for URL parsing and non-fetching heuristic checks.
- `threat-intelligence/` for provider adapters, timeouts, attribution, and consent-aware lookups.
- `phishing-detection/` for independent detection modules and their findings.
- `risk-engine/` for configurable scoring, missing-evidence handling, and verdict thresholds.

Treat email text and links as untrusted input. Do not execute message content, fetch arbitrary user-supplied URLs from the server, or send complete message bodies to external providers.
