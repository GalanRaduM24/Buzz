# Buzz

**The intelligence layer for modern talent management.**
*From talent to growth.*

[![CI](https://github.com/GalanRaduM24/Hackstage_hackathon/actions/workflows/ci.yml/badge.svg)](https://github.com/GalanRaduM24/Hackstage_hackathon/actions/workflows/ci.yml)

Talent managers make expensive creative and strategic decisions with fragmented information. Performance lives across platforms. Market attention shifts quickly. Collaboration opportunities hide inside the roster. Creative choices are often evaluated only after publication.

Buzz connects those decisions in one AI-powered workspace: understand a talent's performance, examine public signals, plan growth, explore roster opportunities, and assess creative work before publishing. **Analytics explains what happened. Buzz helps a manager decide what to try next.**

Music artists are our demonstration vertical. The management workflow can extend to influencers, digital creators, public personalities and other talent-driven businesses. The goal is to strengthen the manager's judgment.

## The intelligence loop

```mermaid
flowchart LR
    P[Performance<br/>Intelligence] --> I[Internet<br/>Pulse]
    I --> G[Growth & Roster<br/>Intelligence]
    G --> C[Content<br/>Intelligence]
    C --> S[Studio<br/>Intelligence]
    S --> M[Manager<br/>Decision]
    M -. requires subsequent observations .-> F[Future Performance<br/>Measurement]
    classDef evidence fill:#f0ede6,stroke:#8b7d61,color:#25231f
    classDef judgment fill:#e8eddf,stroke:#7a8a54,color:#25231f
    class P,I,C evidence
    class G,S,M judgment
```

This is a connected decision workflow. Future measurement requires actual subsequent observations; an automated learning feedback loop is not implemented.

## What makes Buzz different

| Product decision | Implemented evidence |
| --- | --- |
| **From analytics to decisions.** Talent context connects performance, engagement and practical creative experiments. | [Overview](src/creator/OverviewBody.tsx), [Content comparisons](src/creator/contentMetrics.ts), [Growth UI](src/creator/GrowthStrategy.tsx) |
| **Intelligence that understands scale.** Antonia and Zodier receive different strategic context, with Shorts and long-form baselines kept separate. Channel-size tiers are illustrative context, not definitive popularity rankings. | [Deterministic growth logic](src/creator/growthIntelligence.ts), [regressions](tests/intelligence.spec.ts) |
| **Portfolio-level intelligence.** Documented catalogue connections and proposed new partnerships stay within the demonstrated managed roster. No measured audience overlap or validated compatibility score is claimed. | [Roster evidence and suggestions](src/creator/growthIntelligence.ts), [canonical roster](data/global-records-artists.json) |
| **Internet Pulse.** Public news, Wikipedia attention and available GDELT tone keep source context. Antonia's DEMO scan is a genuine saved result; LIVE collects new sources on request. | [Source collection](server/pulse/sources.mjs), [grounded interpretation](server/pulse/index.mjs), [saved scan](data/demo-pulse-antonia.json) |
| **Creative intelligence before publication.** Gemini observes video/audio; a separate strategy stage, preferably Claude, interprets those observations with talent context. Saved variants can be compared without another model call. | [Multimodal processing](server/gemini.mjs), [strategy context](server/studio/strategy.mjs), [comparison](src/creator/StudioCompare.tsx) |
| **AI orchestration.** Structured outputs, schema validation, modality-aware fallback, bounded retries, caching, saved results, authentication and talent isolation support the workflow. Multiple models perform different tasks. | [Orchestrator](server/studio/index.mjs), [runtime](server/studio/runtime.mjs), [contracts](server/studio/schema.mjs), [jobs](server/jobs.mjs), [provider tests](server/studio/runtime.test.mjs), [security tests](tests/security.test.mjs) |
| **Evidence over invented certainty.** Observations, AI interpretation, hypotheses and unavailable information have distinct labels. Private demographics, retention, commercial results and audience overlap are not fabricated. | [Metric normalization](src/creator/publicData.ts), [provenance](docs/DATA_PROVENANCE.md), [AI boundaries](docs/AI_SYSTEM.md) |

## One manager. One roster. One connected workflow.

The Golden Demo follows **Antonia** from portfolio context to a publishing decision:

1. Review historical public performance: **900,000 subscribers**, a **517,000-view long-form median** (30 sampled posts) and a **20,000-view Shorts median** (48 sampled posts).
2. Examine available engagement and content characteristics, with unavailable private analytics left empty.
3. Open **Internet Pulse**: the saved Romanian-market scan includes linked news and Wikipedia attention. GDELT returned HTTP 429; its tone remains unavailable.
4. Open **Growth & Strategy**: Antonia is **Major** by the illustrative YouTube channel-size tiers.
5. Explore a **proposed** campaign around the documented **Dududum** catalogue connection with **florianrus**. It is not a scheduled partnership.
6. Open **Content** and select a historical post to review its evidence and comparable-format context.
7. Open **Studio**, reopen two previously generated creative assessments, select **Variant A** and **Variant B**, then **Compare A and B**.
8. Both corrected saved scores are **55/100**. The result is **Too close to call on AI assessment**. Recommendations inform a manager's next experiment; they do not measure audience behavior.

Then switch talent to **Zodier**: **8,080 subscribers**, **Emerging**, with a **138,000-view long-form median** and **968-view Shorts median**. Different scale, different baselines, different recommendations. **INNA** is Superstar; **Razi** is Unknown because a verified channel count is unavailable.

All figures above come from the [canonical historical snapshot](data/global-records-artists.json), built **December 13, 2026**. Subscriber counts and sample medians are rounded; differently aged uploads are not controlled experiments. The Studio clips are demonstration composites, **not footage of Antonia**. [Media availability and local setup](docs/DEMO_MEDIA.md).

## See Buzz in action

Authentic screenshots from the consolidated release; the saved-data and missing-media labels are part of the product.

![Antonia Summary](docs/screenshots/release/antonia-summary.webp)

| Growth & Strategy | Saved Internet Pulse |
| --- | --- |
| ![Antonia growth strategy](docs/screenshots/release/antonia-growth.webp) | ![Antonia saved Internet Pulse](docs/screenshots/release/antonia-pulse.webp) |

| Studio Intelligence | Creative comparison |
| --- | --- |
| ![Saved Studio assessment](docs/screenshots/release/antonia-studio.webp) | ![AI comparison of saved variants](docs/screenshots/release/antonia-comparison.webp) |

## Evaluate Buzz yourself

Use **Node.js 22.13+ within the Node 22 release line** (`nvm use` reads `.nvmrc`). From a clean checkout:

```sh
git clone https://github.com/GalanRaduM24/Hackstage_hackathon.git
cd Hackstage_hackathon
npm ci
npm run dev
```

Open the local URL printed by Vite (normally **http://localhost:5173**), click **Explore Artist demo**. **Antonia opens directly**; use **Switch talent** for the other 37 profiles.

**Core DEMO needs no backend, account, SQLite file, API keys or paid inference.** It contains 37 Global Records profiles plus the separate Selly sample persona, seven Overview sections, Content and Studio. Historical posts, prewritten ChatGPT briefings, one saved Antonia Pulse scan and two saved Studio analyses are included. New LIVE scans and analyses require configured providers and authenticated access.

Saved analyses remain fully readable without the optional local demonstration clips. Their redistribution rights have not been verified, so those clips are not in Git. [Exact media setup and checksums](docs/DEMO_MEDIA.md). Opening embedded YouTube posts, source links or some legacy Selly images contacts external hosts; Buzz is not an entirely offline media player.

For the frontend **and** local API together:

```sh
npm start
```

This starts Vite and the Node API; private SQLite state is created under ignored `var/`. No provider credentials are needed to start it or use DEMO. For LIVE, copy `.env.example` to `.env`, configure only the providers you need, install `ffprobe` for uploads and provision a creator token with `npm run live:admin -- user creator "Manager" 1000`. Select LIVE and use the token sign-in form. [LIVE setup](docs/LIVE_SETUP.md). Do not run provider probes during a no-cost evaluation.

The authoritative application is the **root** `package.json` → Vite → [src/entry.ts](src/entry.ts). `buzz/` is a separate marketing/reference site; `marketing-video/` is the independent video project.

## Built during Hackstage

Implemented: **38 DEMO profiles · seven Overview sections · dedicated Content and Studio workspaces · official YouTube public-data ingestion · Internet Pulse source collection · Gemini and Claude integrations · scale-aware strategies · engagement context · roster collaboration planning · saved creative assessments and comparison.**

DEMO's 37-artist public snapshot contains **199 historical post records**, public YouTube metrics for **36** profiles, Instagram handles for **36** and TikTok handles for **24**. Instagram/TikTok private metrics are not included. Saved outputs demonstrate the integrated flow; they do not establish current provider availability or commercial outcomes. Global Records and its artists are **not represented as customers or official partners**.

## Commercial opportunity

The proposed customers are talent management agencies, labels, creator management companies, influencer agencies and independent managers. Publishing decisions, campaign planning, talent development and portfolio management create recurring needs.

A potential business model is a recurring subscription per managed portfolio, tiered roster capacity, monthly AI analysis allowances, additional multimodal credits and higher-tier agency workflows. These are proposed commercial strategies; no paying customers, signed partnerships or revenue are claimed.

| Product category | Positioning |
| --- | --- |
| Social analytics tools | Understand historical performance |
| Influencer discovery tools | Find and evaluate creators |
| Generic AI assistants | Answer prompts |
| **Buzz** | Connect talent-specific performance, market signals, growth strategy, roster opportunities and pre-publication creative assessment |

This describes product positioning, not a claim that competitors cannot offer similar capabilities.

## Architecture

```mermaid
flowchart TD
    UI[React + TypeScript workspace] --> MODE{DEMO / LIVE adapters}
    MODE --> DEMO[Local historical snapshots<br/>prewritten briefings + saved results]
    MODE --> API[Node.js API · bearer authentication]
    API --> DB[(SQLite · account and talent scope)]
    API --> YT[YouTube Data API v3]
    API --> PULSE[News RSS · Wikipedia · GDELT]
    API --> JOB[Jobs · deduplication · saved results]
    JOB --> GEM[Gemini · video / audio / image observations]
    GEM --> STRAT[Claude-preferred strategic interpretation]
    API --> ORCH[Validated provider abstraction<br/>cache · bounded retries · text fallback]
    ORCH --> GEM
    ORCH --> STRAT
    JOB --> MEDIA[Authorized uploads · signed media access]
```

The implementation is a local Node service with SQLite, not a distributed processing platform. Text/reasoning failover is available when the alternate provider is configured; a text-only provider cannot substitute for unseen video or images. [Architecture and sequence diagrams](docs/ARCHITECTURE.md).

## Verify the engineering

```sh
npm run typecheck
npm run build
npm run lint
npm run test:ci
npx playwright install chromium
npm run test:smoke
npm run security:audit
# Install Gitleaks 8.30.1 on PATH first:
npm run security:secrets
```

[CI](.github/workflows/ci.yml) runs build/static checks, deterministic backend tests, focused Chromium/accessibility smoke tests, historical secret scanning and a high/critical dependency audit. Backend tests clear credentials and reject external fetches. Three credential-dependent real Gemini tests are explicitly **skipped**, not counted as passed. Provider behavior is covered through mocked transports; no new paid calls are part of release validation.

[Release validation](docs/RELEASE_VALIDATION.md) records actual commands, source identity, counts and limitations. The older `npm run test:e2e` suite includes legacy Selly journeys and is not the canonical release smoke suite.

## Security, provenance and limits

Paid AI routes require bearer authentication and role checks. Saved analyses and Overview insights are scoped by account and talent; uploaded media uses ownership checks and expiring signed access. API credentials stay server-side. The release adds a bounded in-process account AI rate limit alongside existing queue capacity, cooldowns and caches. [Security evidence](tests/security.test.mjs).

This is a hackathon application with real integrations, **not a production-hardened service**. Production needs managed identity/session lifecycle, HTTPS deployment controls, shared rate limiting for multiple instances, operational monitoring and further licensing review. AI can misread material; saved readiness scores are not validated performance predictions. Public data does not supply private demographics, retention, audience overlap or commercial attribution. Optional clip redistribution remains unresolved. Legacy stock assets need a complete rights review before commercial reuse.

| Read next | Purpose |
| --- | --- |
| [Implementation evidence](docs/IMPLEMENTATION_EVIDENCE.md) | Feature → source → behavior → test |
| [Architecture](docs/ARCHITECTURE.md) | Boundaries, persistence, workflows and trade-offs |
| [AI system](docs/AI_SYSTEM.md) | Models, inputs, validation, failover and limitations |
| [Data provenance](docs/DATA_PROVENANCE.md) | Observed, historical, prewritten, saved and unavailable data |
| [Asset attribution](docs/ASSET_ATTRIBUTION.md) | Fonts, media, rights and redistribution restrictions |
| [Release validation](docs/RELEASE_VALIDATION.md) | Reproducible checks and honest release status |

Future work: authorized platform analytics, longitudinal measurement, better collaboration evidence, agency permissions and workflow integrations. These are extensions, not implemented product claims.

No new source-code license is assigned by this release. Third-party assets retain their own terms.
