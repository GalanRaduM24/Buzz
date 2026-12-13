# Phase 1.1 — Live stabilization

Night Studio, its sidebar and animations are unchanged. Fixes are on `feature/night-studio-frontend`; main is not merged or deployed.

## Provider connectivity and routing

Both local credentials authenticated using metadata-only model lookups. Available models: `claude-sonnet-5-5`, `gemini-3.6-flash`, `gemini-3.1-flash-lite`.

Local routing is explicit:

- `AI_PROVIDER=claude`: talent/Overview, briefing, audience intelligence, recommendations, Internet Pulse, supplied-comment reasoning and text concepts.
- `GEMINI_MODEL=gemini-3.6-flash`: actual thumbnail/image input.
- `GEMINI_VIDEO_MODEL=gemini-3.1-flash-lite`: actual uploaded video and supported YouTube references. The primary model rate-limited the initial video check; the explicit video model passed both direct inference and the full upload/job API path. There is no silent model or demo substitution.

## Verified results

Real provider workflows completed: creator research (10 source references, 8 posts, 3 main audience segments returned), image analysis, Internet Pulse, supplied-comment analysis, text concept verdict and video analysis. Final video API job succeeded in 9 seconds. Provider claims remain estimates or source-attributed research; this does not establish access to private platform analytics.

Validation used **8 real workflow executions**: six initial workflow requests (one video request rate-limited), one alternate-model video check, and one final configured video API check. Three additional model metadata lookups were read-only. Gemini file upload/status/delete operations and local job polling also occurred. Exact token charges and provider-internal search turns were not measured. No paid full test suite was run.

Offline verification: 6 focused provider tests; existing backend regressions passed (6), with 3 external paid tests skipped. Four browser integration tests passed; the Live sign-in/context check was repeated once after removing synthetic follower counts. Build and TypeScript lint pass. The existing separate pitch bundle-size warning remains.

## Repaired errors

- Claude receives explicit server-side credentials, bounded search/fetch and continuation budgets, a total request deadline, schema validation and sanitized errors. Removed implicit provider fallback and broad retries.
- Gemini receives actual thumbnail bytes; image bodies up to the existing 10 MiB UI limit are accepted. Previously thumbnails never reached the provider.
- Video links/uploads use Gemini video jobs rather than Claude page research. UI and backend now agree on the 250 MiB video limit.
- Quota errors are not automatically replayed. Provider cooldowns and Retry-After metadata prevent repeated requests; explicit overload retries are capped at one.
- Overview and Content share one in-flight research request, including refresh. Cancelling one consumer no longer cancels the other. Client/server caches expire; provider health refreshes.
- Live research uses the configured reasoning adapter for both providers; Content no longer becomes an empty feed merely because Live is selected.
- DEMO → LIVE requires a real Live session and retains connected channels after sign-in. Live strips synthetic follower counts. Unknown publication dates and unsupported post metrics remain unavailable.
- Content comment analysis uses the reasoning provider through the existing job infrastructure. Source origins distinguish web research from Google grounding and supplied comments.
- Vite now loads the backend proxy target from `.env`. Backend hot reload uses `npm run live` with Node watch mode. Secrets are neither browser variables nor tracked files.

## Preview and access

Frontend: http://localhost:5173. Backend: http://127.0.0.1:8000/api/live. Both remain running with hot reload.

A local creator account was issued using the existing admin command. Its private access-token file is under `var/live/access/a2955093-a031-488e-804a-3542ce3f87c3-1797124766030.json` (ignored, owner-only permissions). Choose LIVE and paste that account's token into the existing sign-in form. This is a local application token, not either provider API key.

## Remaining data dependencies

Public research is not continuous ingestion or an authorized platform analytics connection. First-party age/geography, complete post inventories, historical follower snapshots, numeric peer benchmarks and verified series membership need additional platform/API data. Measured retention requires consented audience playback. Third-party pages and restricted/unlisted links may be inaccessible; use an authorized video upload when Gemini cannot fetch a link. Predictions, demo figures and missing metrics are not reported as observed performance.

No keys, credential files, media validation uploads or raw account/provider responses are committed. The private validation results remain under ignored `var/live/` for local inspection.
