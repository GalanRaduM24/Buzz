# hitlab.

**Before the world hears it.** A frontend for private audience research and creative validation in music.

The creator studio has three tabs: **Overview**, **Posts** and **HitLab**. Artist research includes experiments, recruitment, retention intelligence, quality review, and adaptive trace playback. Fans have Discover, Activity, Rewards, and Profile.

## Creator Studio (new)

The artist side is now a creator studio for influencers. A new session first asks for the creator's channels (`#artist/channels`: TikTok, Instagram, YouTube, X, Twitch, Facebook) and then opens three tabs:

- **Overview**: name, web-search description, top 3 audience segments plus 2 high-growth ones, the 5 main conversations, monthly views per platform, a conclusion and improvement tips.
- **Posts**: every post across channels with a live status (rising / on track / watch / action needed) based on comment signals. Detail view has a summary, key moments, shared comment themes and advice (follow up, respond, or take down and apologise).
- **HitLab**: paste an unlisted clip link and get who it is for, per-segment reactions, audience gained or at risk, moments that matter, then send it to top followers for feedback.

Everything runs on mocks behind `creatorApi` in `src/creator/api.ts`. The team split for the next steps is in [`docs/TEAM_PLAN.md`](docs/TEAM_PLAN.md). The earlier panel-research workspace is still available at `#artist/experiments` (⌘K → "Panel experiments").

## Live development

Quick start: `./start.sh` (or `npm start`) installs dependencies if needed, starts the dev server and opens the browser. Pass a port as the first argument, e.g. `./start.sh 3000`.

```sh
npm ci
npm run dev
```

Open **http://localhost:5173/**. The welcome screen provides development-only **Artist demo** and **Fan demo** entry points. Registration and role-specific onboarding are also interactive. Demo sign-in credentials: `demo@hitlab.local` / `hitlab-demo123`.

```sh
npm run build
npm run preview
npm run lint
npm run test:e2e
```

Production builds remove the demo session entry points. Production authentication requires the real authentication adapter; frontend route guards are only a UX mechanism. HMR runs through Vite. Browser tests use installed Google Chrome, configurable through `PLAYWRIGHT_CHROME_PATH`.

## Working journeys

- Welcome, role selection, sign-in, registration, verification preview, recovery, reset, invalid credentials, expired session, logout confirmation.
- Artist onboarding → experiments → existing media and variant uploads/previews → audience, question, reward, budget, duration and assignment configuration → review and content rights → explicit demo launch.
- Experiments → retention workspace → real media playback, seeking from a chart/event, variant and segment comparison → associated qualitative evidence and expandable research advisor → quality decisions with reason and history.
- Audience targeting → supplied tester profiles → selected invitation draft → copyable private demo link. No messages are delivered.
- Fan onboarding → genre-filtered discovery → supplied blinded assignment → real playback/image preview → neutral multi-step feedback → pending receipt → clarification/appeal or explicit validation fixture → confirmed milestone snapshot → illustrative voucher preview.
- Profiles and preferences include consent management, notifications, profile images, and session-only updates. Consent withdrawal prevents joining another test.

## Honest frontend boundaries

This repository implements no backend. Authentication, private uploads, assignment, research execution, quality validation, advisor analysis, audience availability, points, and redemption endpoints are **not connected**. Demo notices appear in the UI.

Research analytics, evidence, source excerpts, assignments, quality signals, reward balances and traces are isolated fixtures in `src/research/fixtures.ts`, `retentionData.ts`, `src/data/fixtures.ts`, and `src/data/experiment.ts`. They are synthetic, not actual research findings. Every research rate includes a denominator; supplied confidence intervals overlap and significance is not established.

The advisor displays an explicit fixed demonstration answer, not generated analysis. It distinguishes supplied observations from hypotheses and does not infer causation. The adaptive simulation replays hand-authored snapshots; it implements no allocation, validation, retention-analysis, or posterior-update algorithm. Beta density evaluation only draws the supplied distributions.

Pending reviews never add points. The validated demonstration snapshot explicitly contains two newly validated historical/current reviews and a confirmed 100-point milestone; the UI loads that state rather than calculating a reward ledger. Voucher actions only save a preview, with no debit, payout, real redemption, or implied partner agreement.

Newly launched demo experiments contain no invented observations. They display an awaiting-data state and can link to the separate synthetic example.

## Integration and privacy

`src/research/api.ts` defines typed frontend integration seams, not endpoint implementations. Agree on the actual contracts with the backend team before connecting them. These interfaces cover auth, profiles, experiments, audience availability, private media, assignments, playback events, feedback, appeals, human decisions, rewards, analytics and incremental optimization traces.

Private feedback and local media references stay in memory. Uploaded media is previewed with object URLs, never saved publicly or sent to external APIs. Session identifiers and the explicit consent preference use `sessionStorage` in development only. Sign-out clears responses and releases tracked object URLs. No credentials are logged or stored. Demo schedules and displayed receipt times use Europe/Bucharest.

Playback evidence is consented and includes play, pause, progress, seeking, replay, completion, and explicit early exit. It is not proof of authenticity. No camera, microphone monitoring, fingerprinting, or hidden surveillance is used.

## Stack and design

React 19, TypeScript, Vite, semantic CSS tokens, Motion, Zustand, Radix Dialog, Lucide, Recharts and custom interactive SVG retention charts. Lazy-loaded workspaces, reduced-motion support, keyboard alternatives, focus states, and Radix modal focus management are included. Shared springs and transitions live in `src/lib/motion.ts`.

Design baseline: [HitLab audience research Figma](https://www.figma.com/design/A0XgHi8aX0BWEziVJU9Vmn?node-id=23-169). Outdated navigation in those frames is superseded by the two-module product structure.

## Representative media

Self-hosted Cormorant Garamond and Inter: Google Fonts, SIL Open Font License.

Photography: local representative images from Unsplash under the [Unsplash License](https://unsplash.com/license). They illustrate the demo and are not source evidence. Original photo IDs: `1459749411175-04bf5292ceea`, `1461360370896-922624d12aa1`, `1516280440614-37939bbacd81`, `1470225620780-dba8ba36b745`, `1598488035139-bdbb2231ce04`, `1471922694854-ff1b63b20054`.

Video: [A long-haired woman singing on stage, Mixkit #478](https://mixkit.co/free-stock-video/a-long-haired-woman-singing-on-stage-478/), [Mixkit Stock Video Free License](https://mixkit.co/license/#videoFree). The multiple demo variants intentionally share this licensed sample; synthetic retention traces are independent of its actual content.
