# Night Studio A.2 frontend review

Implemented on `feature/night-studio-frontend`, starting at `2edb928`. Initial tracked files were clean. Existing untracked design exports, reference bundle, research and marketing artifacts were preserved. No backend services, contracts, migrations or production deployment were changed.

## Preview and review paths

Frontend: http://localhost:5173 (Vite hot reload). Existing backend: http://127.0.0.1:8000/api/live.

Use **Explore Artist demo → Use demo channels → Analyse my channels**. Synthetic development login also remains `demo@hitlab.local` / `hitlab-demo123`. If the configured provider refuses a research request, the error remains visible. In the Selly DEMO only, **Load labelled sample preview** explicitly selects existing fixtures for frontend review. LIVE never falls back to fixtures.

Overview uses `#artist/overview/{section}`. Sections are `summary`, `performance`, `audience`, `content-series`, `internet-pulse`, `benchmarking`, `growth-strategy`. Desktop uses the sidebar; mobile uses the labelled section selector. Content: `#artist/content`, detail: `#artist/content/{postId}`. Studio: `#artist/studio`. Existing `artist/posts`, `artist/posts/{postId}` and `artist/buzz` URLs remain supported.

Platform and range are URL parameters preserved across workspace links and browser history. The range uses available monthly history; post windows are relative to the latest monitored post, as the UI states. Follower totals remain a current public snapshot. The talent switcher stores connected channel sets in the browser session, restores each talent's filters and clears data before switching. Sidebar collapse preference uses localStorage. Objectives are explicitly local planning notes, without automatic progress claims.

## Implementation and Figma mapping

| Approved reference | Implementation |
| --- | --- |
| Desktop 32:2, tablet 33:743, mobile 34:448 | `App`, `NightShell`, `OverviewBody`, `night-studio.css`; Overview information architecture follows the approved seven-section sidebar amendment |
| Talent switcher 46:754, mobile 34:724 | `TalentBar`; connected session talents, add-talent channel flow, mobile sheet, Radix focus trap and dismissal |
| Components 27:6, chart 31:313 | Existing Button, Select, Modal, Disclosure and ProvenanceTag; new PanelHeader, KPI strip, PerformanceChart, AudienceList, PlatformBreakdown |
| Content 36:5; mobile 40:450 / 40:534 | Searchable/filterable/sortable monitoring rows, flagged view, URL detail panel; existing PostDetail, source evidence, comment themes, draft replies and media seeking reused |
| Studio input 38:218, running 38:371, verdict 39:366; mobile 40:629 | Existing upload, link, thumbnail/concept analysis; text idea input; job activity/cancel; verdict-first stage; session history and descriptive comparisons |
| Motion 42:2, prototype 27:7 | Motion workspace/nav indicators, metric and filter transitions, chart crossfades, expandable evidence, spring sidebar and talent sheet; GSAP Studio entrance |
| Coverage 45:2, handoff 46:2 | Data source labels and explicit unavailable/planned states; existing stores, adapters and API seams retained |

Figma MCP design context was read for Overview, Content, Studio input/verdict, motion, talent switcher and handoff. The 16 local approved exports were available. All primary screens and seven analytical sections were rendered and visually inspected. This is an implementation for review, not a claim of pixel-identical reproduction after the sidebar amendment.

The sidebar boundary uses a spring-morphed SVG path, magnetic pointer movement, local light bloom and an animated chevron. It reclaims workspace width without remounting charts. Recharts path animation is disabled during resizing to avoid disappearing paths; Motion crossfades chart changes. No WebGL was added to the application. The existing separate pitch presentation is unchanged.

## Reuse and integration

Reused Zustand creator/research/mode stores, creatorAdapter selection, studioAdapter, live upload and job polling, source types, error handling, media player, PostThumb, monitor classification, platform/sentiment components, Radix Modal, Disclosure and toast infrastructure. Existing authentication, onboarding, profile, draft response, fan feedback and pitch journeys remain reachable.

New presentation modules: `NightShell.tsx`, `workspace.ts`, `Analytics.tsx`, `OverviewBody.tsx`, `Pulse.tsx`, `AudienceTests.tsx`, and `night-studio.css`. Talent changes abort Overview/Posts requests and reject stale responses. Studio/Pulse requests abort on unmount and guard against changed channel context.

Existing API paths used: `/api/live/health`, `/studio/creator`, `/studio/hitlab`, `/studio/pulse`, `/creator/analyze`, `/content/analyze`, `/hitlab/analyze`, `/assets`, `/jobs/{id}`. Authenticated LIVE Studio also reads `/experiments`, `/experiments/{id}/results` and `/wallet` for campaign status, questionnaire feedback, consented playback and points. No campaign is automatically created, published or rewarded.

## Verification

- Baseline: browser suite **17 passed**. Backend suite **7 passed, 1 failed, 1 skipped**; the actual external video analysis check failed before frontend edits.
- Single post-implementation full run: **16 functional browser tests passed**; two accessibility checks initially found a definition-list issue and dark-theme contrast regressions.
- After fixes, the **two accessibility tests passed** with zero automated WCAG AA violations. Only those failing tests were repeated; the entire suite was not rerun.
- Extended existing Studio HTTP-boundary test for text-only ideas: **1 passed**. Existing creator research, unavailable-provider/no-sample-fallback and Studio payload tests passed in the full run.
- Final backend run: **7 passed, 1 failed, 1 skipped**. The remaining failure was external Gemini inference returning `GEMINI_RATE_LIMITED`. No backend test was removed or weakened.
- Focused browser smoke: navigation across seven Overview sections, Content/details and Studio input/running/verdict, expanded/collapsed sidebar, keyboard activation, remembered preference, URL filters/history, mobile selector and reduced motion. No page errors or horizontal overflow in the tested primary workspaces at **320, 390, 768, 1024, 1440, 1920 px**.
- Production build and TypeScript lint pass. Existing Vite warning remains for the separate pitch WebGL bundle over 500 kB. No performance trace or production load audit was undertaken.
- Theme contrast spot checks: tertiary on canvas **7.57:1**, secondary on surface **9.30:1**, dark text on lime **16.37:1**. Keyboard focus, native filter selects and Radix modal focus management retained. Reduced motion disables magnetic movement and cinematic entrance; MotionConfig handles component transitions.

The screenshots folder contains desktop and mobile captures, every analytical section, expanded/collapsed sidebar, Content detail, Studio input/running/verdict and the mobile talent sheet. `recordings/night-studio-review.webm` records the review flow including sidebar hover/collapse/expand.

## Functional backlog and exact dependencies

These are Phase 2 recommendations; none of the services below were implemented in this frontend phase. Contracts for history, series, benchmarks and objectives are declared in `src/creator/workspace.ts`.

| Area | Available now | Next dependency / acceptance requirement |
| --- | --- | --- |
| Summary | Supplied follower/view KPIs, monitored-post signals, concise briefing, priority links | Persist talent records and per-block source/freshness metadata. Supply daily follower snapshots before showing growth. No numeric metric without provenance. |
| Performance | Available monthly platform series, tone chart, tooltips, data table, platform snapshot | `followerHistory[]` with talentId/date/platform/followers/source; matched preceding periods and platform-specific reaction series. Compare only aligned periods. |
| Audience | Source-provided core/emerging segments, platform filtering, tone estimates | Authorized platform demographics, sample size/methodology, geography and overlap; repeated segment snapshots. Keep model estimates distinct from measured populations. |
| Content & Series | Ranked monitored posts and drill-down | `series[]` with stable id/title/postIds/source. Ingest episode membership and publication timestamps before aggregating series metrics. |
| Internet Pulse | Existing on-demand research adapter, narratives, evidence, opportunities/risks, cancel/errors | Provider quota/configuration, stable evidence IDs, source timestamps, deduplication and a persisted scan history. No invented mention totals or momentum. |
| Benchmarking | Public platform context; qualitative Studio comparable work where supplied | `benchmarks[]` with peerId/metric/value/period/sampleSize/source; cohort selection, format/audience normalization and matched collection windows. No numeric rank until supported. |
| Growth & Strategy | Source-backed priorities, evidence expansion, Studio handoff, local planning note | Persist `objectives[]` with id/talentId/metric/baseline/target/dueAt/current. Add action completion/history and measured outcome attribution. |
| Content | Search, sorting, platform/range/status filters, flagged posts, detail, comments, source evidence, same-platform context | Verified series catalogue; platform ingestion/sync timestamps and pagination. Feed consented retention from `/experiments/{id}/results`, including sampleSize and methodology, into post detail when linked. |
| Studio | Upload/link/thumbnail/text ideas, existing analysis adapters and real live job states, cancel/retry, verdict, session history, source context, descriptive score comparisons | Persist assets and analysis history; associate variants with one controlled experiment; forward visual inputs only to providers that support them and report what was actually evaluated. |
| Audience campaigns & rewards | Authenticated read-only experiment/bounty status, results, consented coverage and creator budget | Connect campaign draft/publish to existing POST `/experiments` and `/experiments/{id}/publish`; add questionnaire/bounty configuration, invitations, review decisions and wallet refresh. Creation/review/payout UI remains planned. |
| Talent management | Connected channel sets and filters in session, add/switch, abort/stale guards | Server-owned talent IDs, membership/authorization, persisted filters and request cancellation through all provider implementations. Cross-browser talent links require that service. |

Recommended order: (1) stable talent/source/history ingestion; (2) Content and verified series; (3) measured audience/retention through existing experiments; (4) persisted Studio experiments and campaign management; (5) Pulse history, peer benchmarks and tracked strategy objectives. Provider quotas must be available to verify live AI outcomes.

Minor deferred items: no synchronized cross-browser planning state; campaigns are read-only; series catalogue and numeric peer analytics are unavailable; research tone is aggregate when no platform series is supplied; session analysis comparisons are descriptive rather than controlled A/B results. Full screen reader/manual assistive technology and performance tracing remain outside this focused frontend verification.

Stop here at the frontend review gate. Do not merge, deploy or start Phase 2.
