# hitlab.

**Before the world hears it.** A frontend for private audience research and creative validation in music.

Creators get **Overview**, **Posts**, **HitLab** (video sandbox), **Pulse** (market research) and **Bounties** (paid audience research, review queue, experiments, audience). Fans get **Bounties**, **Activity**, **Wallet** and **Profile**, and earn points per validated review.

## DEMO and LIVE

The header switch picks the data source. **DEMO** keeps every original fixture and mock, unchanged. **LIVE** uses the HitLab live API (`/api/live`, proxied by Vite to `HITLAB_API_TARGET`, default `http://127.0.0.1:8000`) and signs in with an access token. A live failure is shown as an error with retry, never replaced by demo data. See [`docs/FRONTEND_INTEGRATION.md`](docs/FRONTEND_INTEGRATION.md).

The original first-listen fan demo is still available at `#fan/classic`, and the panel experiments under Bounties → Experiments. The team split is in [`docs/TEAM_PLAN.md`](docs/TEAM_PLAN.md).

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
npm run test:e2e          # PORT=5174 npm run test:e2e to target another dev server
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
