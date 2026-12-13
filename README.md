# Buzz

Buzz is an AI-powered talent management workspace for artists and their
managers. It brings public performance signals, market context, content
intelligence, and pre-publication creative analysis into one talent-specific
workflow.

## What works

- **Overview:** talent-scoped performance cards, date and platform filters,
  top content, publishing patterns, and official YouTube channel snapshots.
- **Content:** persisted public YouTube uploads with available thumbnails,
  titles, publication dates, views, likes, and comments; search, sorting,
  period filters, per-video detail, and comparisons against that talent's
  comparable earlier posts.
- **Internet Pulse:** a LIVE scan of Google News headlines, Wikipedia
  pageviews, and GDELT news tone, with source links and a labelled AI
  interpretation. Market and talent context are scoped to the selected artist.
- **Studio:** multimodal video and image analysis, talent-aware strategy,
  saved analyses, playback, and side-by-side comparison of two saved analyses.
- **Talent roster:** the local Global Records roster contains 37 artist
  profiles. The existing Selly demo profile remains available in DEMO.
- **DEMO / LIVE separation:** DEMO uses labelled fixtures and makes no paid AI
  requests. LIVE uses the authenticated local API and configured data/AI
  providers. A LIVE failure is shown as an error; it never falls back to demo
  data.

Studio comparison is an AI assessment of saved work, not an audience A/B test.
Suggested experiments are plans only; Buzz does not run them or report
audience results.

## Architecture

- `src/` — React 19, TypeScript, Vite, Zustand, Motion, Recharts, Radix UI, and
  the Buzz workspaces.
- `server/` — Node.js ESM HTTP API under `/api/live`, SQLite persistence,
  YouTube public-data collection, Internet Pulse sources, and Gemini/Claude
  workflows.
- `data/global-records-artists.json` — the local Global Records roster.
- `var/` — ignored local SQLite data, access files, media, and optional demo
  transfer bundles. Keep its contents private and out of Git.

The backend uses Node's built-in SQLite support. Its default local database and
media locations are `var/live/hitlab.sqlite` and `var/live/media`; configure
them with `LIVE_DB_PATH` and `LIVE_MEDIA_DIR` when needed. The frontend calls
the same-origin `/api/live` path; Vite proxies it to the local backend.

## Requirements and startup

Use Node.js 22.12 or newer and npm. The API uses the built-in `node:sqlite`
module, and the frontend uses Vite 7.

```sh
npm ci
cp .env.example .env
# Set the required local provider and data-source variables in .env.
npm start
```

Open [http://localhost:5173](http://localhost:5173). `npm start` starts the
local API and Vite development server and opens the browser when available. To run them separately, use
`npm run live` for the API and `npm run dev` for Vite. The API defaults to
`127.0.0.1:8000`; `HITLAB_API_TARGET` controls the Vite proxy target.

Choose **DEMO** to explore the fixture workspace without an API account or
paid inference. For LIVE, create or use a local creator account with
`npm run live:admin -- user creator "Local Demo Creator"`; the command writes
the access credential to the private `LIVE_ACCESS_DIR`. Enter that token in the
LIVE sign-in form. Do not paste credentials into source, issue reports, or
commits.

### Environment variables

Copy `.env.example` to `.env`; keep `.env` local and private. Configure only
what the services you use require. Supported variable names include:

- Frontend/proxy: `VITE_HITLAB_MODE`, `VITE_API_BASE_URL`,
  `HITLAB_API_TARGET`, `PORT`.
- API and local storage: `LIVE_HOST`, `LIVE_PORT`, `LIVE_WEB_ORIGINS`,
  `LIVE_DB_PATH`, `LIVE_MEDIA_DIR`, `LIVE_ACCESS_DIR`, `LIVE_PILOT_DIR`.
- AI providers: `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`,
  `GEMINI_FAST_MODEL`, `GEMINI_VIDEO_MODEL`, `ANTHROPIC_API_KEY`,
  `CLAUDE_MODEL`, `CLAUDE_EFFORT`, `AI_TIMEOUT_MS`.
- Public data and media tooling: `YOUTUBE_API_KEY`, `YOUTUBE_CACHE_SECONDS`,
  `YOUTUBE_PAGES_PER_SYNC`, `ARTIST_ROSTER_PATH`, `FFMPEG_PATH`,
  `FFPROBE_PATH`.
- Optional standalone marketing server: `BUZZ_HOST`, `BUZZ_PORT`,
  `BUZZ_ACCESS_DIR`.
- Browser tests: `PLAYWRIGHT_CHROME_PATH`.

Provider keys are server-only. `VITE_*` settings are client-visible and must
never contain credentials.

## Data sources and limitations

- LIVE YouTube data comes from the official YouTube Data API v3 and covers
  public channel statistics and public uploads. It is not authorized YouTube
  Analytics access: Buzz cannot report private audience demographics or
  measured retention. Channel view totals are cumulative; differences between
  dated snapshots are not exact views earned during a period.
- Content metrics are shown only when supplied by the source. Engagement rates
  require available views, likes, and comments; comparisons require enough
  comparable posts. Collection limits, missing metrics, or sparse history are
  reported rather than filled with invented values.
- Internet Pulse is a bounded public-source sample. It does not have
  authorized TikTok, Instagram, X, or Reddit analytics, and its AI reading is
  based on indexed headlines and the returned public measurements, not full
  article text.
- Studio scores and recommendations are AI judgments, not measurements or
  promises of virality. Audio origin may be uncertain. The side-by-side
  comparison does not expose a video to viewers or measure audience
  preference; only a real platform or audience experiment can do that.
- DEMO data is illustrative and explicitly labelled. It is not a forecast or
  evidence about an actual audience.

## Development and validation

AI-assisted changes should stay on an isolated feature branch or worktree,
preserve unrelated local assets, and be reviewed before integration. Keep
credentials and local data out of prompts and Git. Verify data provenance and
mode boundaries rather than treating generated assessments as facts.

```sh
npm run build
npm run lint
env -u GEMINI_API_KEY -u ANTHROPIC_API_KEY node --test tests/live.test.mjs server/data/data.test.mjs server/studio/runtime.test.mjs
npm run test:e2e
```

The production build includes the TypeScript project check. Browser tests use
Google Chrome by default; set `PLAYWRIGHT_CHROME_PATH` to another local Chrome
binary if necessary. The backend test command explicitly unsets provider keys
to keep tests on mocked paths. LIVE provider calls may incur cost; use mocked
tests or DEMO for routine UI checks.

The local saved-analysis transfer utility is
`server/studio/demo-transfer.mjs`. It copies records and authorized media
between local databases; bundles belong under ignored `var/` and must not be
committed.
