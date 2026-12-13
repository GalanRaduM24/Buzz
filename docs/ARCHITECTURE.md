# Architecture

The root Vite application is authoritative: `src/entry.ts` loads the React/TypeScript workspace (or the existing `/pitch` presentation). The root Node ESM API is `server/index.mjs` → `server/http.mjs`. `buzz/` and `marketing-video/` are separate marketing work, not additional application backends. Vendored `.agents/skills/apple-design/` is development guidance; its nested workflow is not application CI. Legacy research/pilot functionality remains because authenticated APIs and tests still use it.

## Frontend boundary

`src/live/mode.ts`, `src/creator/adapters.ts` and `src/live/http.ts` separate DEMO from LIVE. The HTTP helper blocks paid routes in DEMO before transport. `src/creator/store.ts` clears state when mode, session or talent changes and drops stale asynchronous results through request versions. Authentication changes invalidate browser request deduplication and Pulse/Studio signal reuse through an account epoch.

DEMO reads `data/global-records-artists.json`, prewritten briefs and the saved Antonia outputs via `src/creator/globalRecords.ts`. Its stable artist IDs (`antonia`, `zodier`, etc.) map to `gr:` identities. Selly remains a separate illustrative fixture. LIVE manual talent identifiers derive from owner and channel signature; imported shared public roster talents use stable hashes. These ID spaces are intentionally distinct.

## Public data and persistence

`server/data/youtube.mjs` resolves official channels, pages uploads, batches videos and normalizes missing counts to null. `server/data/index.mjs` imports historical roster records idempotently; official API retrieval supersedes historical values. SQLite stores talents, accounts, public content, sync status and dated snapshots. `src/creator/publicData.ts`, `performanceMetrics.ts` and `contentMetrics.ts` distinguish lifetime channel views, observed snapshot deltas and post-level metrics. Comparisons use matching platform/format and available prior posts; exposure ages can still differ.

Imported public data can be shared across managers. **Private Overview insights use `account_insights(owner_id,talent_id)`**; the old `public_insights` table remains for schema compatibility but is no longer read by the application. Existing ambiguous shared insights are deliberately not migrated into an account. New outputs regenerate on explicit request. Saved Studio jobs filter both owner and talent. Private connected talents filter owner in `PublicData.talent()`.

SQLite fits the hackathon's single-process deployment and transactional workflow. It avoids an external database requirement. It requires persistent local storage, backups and a future operational plan for multiple instances.

## Studio sequence

```mermaid
sequenceDiagram
    actor Manager
    participant UI as React LIVE adapter
    participant API as Authenticated Node API
    participant DB as SQLite / private media
    participant G as Gemini
    participant S as Studio strategy provider
    Manager->>UI: Authorize upload, select talent, request analysis
    UI->>API: POST /assets (bearer, authorization header, bytes)
    API->>DB: Validate size/type with ffprobe, store owned asset
    UI->>API: POST /hitlab/analyze (asset or YouTube URL, talent channels)
    API->>API: Authenticate, rate limit, validate, assemble talent context
    API->>DB: Reuse owner-scoped in-flight/cache result or enqueue job
    API->>G: Actual video/audio input, structured observation schema
    G-->>API: Validated observations or explicit failure
    opt Strategy requested
      API->>S: Observations + compact talent context (Claude preferred)
      S-->>API: Validated strategic interpretation or explicit failure
    end
    API->>DB: Save result and provider metadata
    UI->>API: Poll owned job
    API-->>UI: Observations, strategy, limitations, provenance
    Manager->>UI: Reopen saved analysis / compare two variants
    UI->>API: POST /studio/analyses (talent channels)
    API-->>UI: Owner + talent scoped saved outputs; no inference
```

`server/media.mjs` accepts bounded MP4/WebM uploads (250 MiB), probes media and issues short-lived HMAC-signed URLs after workflow authorization. Signed links are bearer capabilities and must not enter public logs. DEMO clips are optional local composites with a missing-media explanation; their original bytes must match the saved analyses.

`server/jobs.mjs` persists jobs, deduplicates in-flight work, caches successful LIVE results for six hours and bounds active jobs to two. It uses SQLite leases and an in-process timer, not a separate queue service. `server/studio/index.mjs` caches direct reasoning results for 30 minutes and tracks provider cooldowns. Creator context includes account identity so shared public talents cannot share private reasoning caches.

## Internet Pulse sequence

```mermaid
sequenceDiagram
    participant UI as LIVE Pulse UI
    participant API as Auth + rate limit
    participant P as PulseService
    participant Sources as News RSS / Wikipedia / GDELT
    participant AI as Configured reasoning provider
    UI->>API: POST /pulse/scan (talent, market)
    API->>P: Account-scoped request
    P->>P: Reuse matching 20-minute cache / in-flight operation
    P->>Sources: Bounded public collection
    Sources-->>P: Evidence and independent unavailable states
    P->>AI: Untrusted evidence + talent context, structured synthesis
    AI-->>P: Interpretation referencing evidence IDs
    P->>P: Discard unsupported references
    P-->>UI: Observations, source links, interpretation and limitations
```

The DEMO saved scan bypasses this network workflow entirely. LIVE Pulse caching includes account, full talent context and locale.

## Engineering trade-offs

- Local DEMO snapshots make inspection reproducible without keys, quotas or mutable public sources. They are dated evidence, not a simulated current feed.
- Deterministic growth logic uses available subscribers, format baselines and engagement. Unknowns stay unavailable rather than becoming strategic certainty.
- AI output contracts use Zod; the provider runtime validates, bounds corrections/retries and records who produced each result. Modality-aware routing avoids pretending a text provider saw media.
- Readiness scores and comparisons are AI judgments. No measured audience outcome is created by comparing two saved scores.
- Deduplication, TTL caches and saved results reduce inference costs and make reopening work reproducible. In-process caches and rate limits reset on restart and do not coordinate across hosts.

See [AI details](AI_SYSTEM.md), [provenance](DATA_PROVENANCE.md), [implementation map](IMPLEMENTATION_EVIDENCE.md) and [validation](RELEASE_VALIDATION.md).
