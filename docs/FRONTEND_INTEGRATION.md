# Frontend ↔ live API integration

The frontend has two data modes, switched from the header (or the auth screen):

- **DEMO** keeps every original fixture and mock adapter. Nothing leaves the browser.
- **LIVE** talks only to the HitLab live API (`/api/live`, see `docs/LIVE_API_CONTRACT.md` on `feature/live-intelligence`). A failing live call shows an error state with retry. It never falls back to demo data.

The mode is stored per tab (`sessionStorage`), and all creator/fan state is keyed by `mode:session`, so results from one mode, account or session never render in another.

## Running against the backend

```sh
npm run live            # backend on 127.0.0.1:8000 (Codex branch)
npm run dev             # Vite proxies /api → HITLAB_API_TARGET (default 127.0.0.1:8000)
```

Sign in on the auth screen: switch to **LIVE** and paste the access token from `npm run live:admin` or the pilot's `participant-access.json`. The token is held in `sessionStorage` for that tab and sent as `Authorization: Bearer`. No API key or backend URL is bundled; `GEMINI_API_KEY` stays on the server.

## Where things live

| File                       | Role                                                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/live/http.ts`         | Envelope unwrapping, typed `ApiError` (provider/auth/validation/timeout/network), job polling                                      |
| `src/live/contract.ts`     | Mirror of the wire types the frontend consumes                                                                                     |
| `src/creator/adapters.ts`  | Creator adapter: DEMO wraps the original mocks; LIVE maps `/creators/analyze`, `/content/analyze`, `/assets`, `/hitlab/analyze`    |
| `src/bounty/demoServer.ts` | DEMO bounty backend held in memory (lifecycle, slots, per-review points)                                                           |
| `src/bounty/liveApi.ts`    | LIVE bounty adapter: experiments, invitations, claims, signed media, consent, playback events, reviews, decisions, wallet, rewards |

## Mapping notes

- **Overview** and **Pulse** both use `POST /creators/analyze`. Pulse passes the topic as `researchFocus` and renders Story → Reaction → Narratives → Momentum → Signals with cited sources. Claims keep their `observed`/`estimate`/`hypothesis` kind as provenance labels.
- **HitLab Sandbox** uploads MP4/WebM with `X-Content-Authorized: true`, or sends a YouTube URL. Only insights with `startSeconds` go on the seekable timeline; the rest are listed without a timestamp. `groundingError`, `insufficient_data` and `limitations` show as a partial-result notice. Gemini's `humanTestingQuestions` seed the follow-up bounty questionnaire, and the job id is passed as `analysisJobId`.
- **Posts** in LIVE: there is no ingestion feed, so creators analyse a post on request (title, optional link, pasted comments) and it joins the monitor with the service's status.
- **Bounties**: creating one calls `POST /experiments` then `/publish` (visibility `marketplace`, human approval). Questionnaire types map `single/multi → choice`, `scale → rating`, `text → text`.
- **Fans**: private bounties are reached via “Have a private invitation?” or `#fan/invite/<token>`. Claims require the eligibility attestation checkbox. Media comes from `/assets/{id}/access`. Playback events are sent only with consent, in order, with progress throttled to 5 s. A clarification request is answered by revising the answers (`expectedRevision`).
- **Wallet**: balances and ledger come from `GET /wallet`. Redemptions send one `Idempotency-Key` per confirmation, reused on retry. Rewards animate only after the API confirms them.

## Gaps found while integrating (for the backend)

1. No endpoint lists a creator's posts or channel metrics. Posts and monthly views are therefore analysed on request or shown as “not available”.
2. No appeal endpoint. The fan UI hides “Appeal” in LIVE and says so.
3. No pending-points or lifetime totals in `GET /wallet`; the UI shows “—”.
4. Bounties expose no creator identity or preview media before claiming; cards show “Material unlocks after you claim”.
5. There's no list endpoint for reviews across experiments; the review queue aggregates `GET /experiments/{id}/results` per experiment.
6. Assessments run only when requested; the queue offers “Request AI assessment” (`POST /reviews/{id}/assess`).
7. Registration isn't part of the live API; LIVE sign-in is token-based.

## Verified

Against an isolated instance of the backend (pilot dataset, Gemini unconfigured): token sign-in for creator and tester, `GEMINI_UNCONFIGURED` surfaced as a provider error with retry and a degraded-service banner, experiments listed, invitation accepted, slot claimed, signed media played, review submitted, creator approval, wallet 0 → 50. The Playwright suite mocks the same wire format (`tests/refinement.spec.ts`).

## Frontend environment

- `VITE_HITLAB_MODE=demo|live`: initial mode on first load (public, bundled).
- `VITE_API_BASE_URL`: live API base, default `/api/live` (public, bundled).
- `HITLAB_API_TARGET`: dev-server proxy target for `/api` (not bundled).

Never put secrets in `VITE_*` variables.
