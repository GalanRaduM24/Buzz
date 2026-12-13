# Running the Buzz live backend

Use Node 22.13+ within the Node 22 release line with `ffprobe` installed. The pilot also needs `ffmpeg` with `libx264`. The backend stores private videos and a SQLite database below `var/` by default. Keep the application and database on the same host, with persistent disk storage for `var/`. The demo still starts with `npm run dev`.

## Start and verify

1. Run `npm ci`. Set `GEMINI_API_KEY` in a private, ignored `.env` file. The default models are `gemini-3.6-flash` for multimedia and research, and `gemini-3.1-flash-lite` for classification and quality review.
2. Run `npm run live:probe` to enumerate models available to the key and verify both configured models with structured inference.
3. Run `npm run live`. The API listens at `http://127.0.0.1:8000/api/live`. For remote participants, place it behind HTTPS and configure the frontend origin using `LIVE_WEB_ORIGINS`. Route live request and media URLs through the same reverse proxy and omit invitation and signed-media tokens from proxy logs.
4. Run `npm run live:admin -- user creator "Research team" 1000` to provision a creator with a research-point budget. Run `npm run live:admin -- user tester "Tester name"` per participant. Each command writes a private credential file. Send a participant only their own live bearer token and relevant invitation.
5. For focused local verification run `npm run test:live`. Real provider cases use the key if present. The canonical no-cost browser suite is `npm run test:smoke`; install its browser with `npx playwright install chromium`. Use `npm run test:ci` for deterministic backend tests without loading `.env`.

Search Grounding quota and model access belong to the Google project behind the key. If Google rejects a grounding request, creator research reports a provider error unless the caller supplied source excerpts. Content analysis can use supplied comments. HitLab returns the successful video analysis with `groundingError` when its separate market stage fails.

## Run the fan pilot

```sh
npm run live:pilot
npm run live -- --pilot
```

Pilot data uses a separate database and media directory under `var/live-pilot`. Set `LIVE_PILOT_DIR` to create a fresh pilot. The command renders two original 10-second motion studies and publishes three private research bounties with distinct questionnaires. It writes one creator account, five tester accounts and the invitation links to `var/live-pilot/participant-access.json` with owner-only permissions. Share individual credentials and invitations privately. The dataset starts with zero reviews and zero participant playback events.

A frontend can use [the live API adapter](../src/lib/liveApi.ts). The current workspace provides authenticated LIVE sign-in, public data, Studio and Pulse adapters. The legacy fan pilot remains separately operable through its authenticated HTTP API.

1. With the tester token, open a published `invitationPath` using an authenticated API client. Accept it with `POST /invitations/accept` and `{ "token": "<invitation token>" }`.
2. Claim with `POST /bounties/{id}/claim` and `{ "eligibilityConfirmed": true }`. Record the assignment ID, asset ID and exact questionnaire from the response.
3. Request `GET /assets/{assetId}/access` as the assigned tester. Open the returned signed URL in a video player. To participate in playback analytics, explicitly consent first via `PUT /assignments/{id}/consent`. A player can send `play`, `progress` every 5–10 seconds, `seek` on seek completion, and `pause` or `end`, each with a fresh `eventId` and its actual `positionSeconds`. Submit events in order.
4. Post `{ "answers": [{"questionId": "<id>", "value": "<response>"}] }` to `POST /assignments/{id}/reviews`, including all required items. Use numeric values for rating questions and exact option strings for choices. The backend queues Gemini assessment when configured.
5. The creator reads `GET /experiments/{id}/results` and decides through `POST /reviews/{id}/decision` with `decision`, `reason` and the current `expectedRevision`. To respond to clarification, the tester submits the same assignment's review again with its current `expectedRevision`.
6. The tester reads `GET /wallet`, selects a demonstration reward from `GET /rewards`, and redeems with `POST /rewards/{id}/redeem` and a unique `Idempotency-Key`. A successful redemption returns the voucher receipt.

Use the full `/api/live` prefix for the endpoint paths listed here. For authenticated requests set `Authorization: Bearer <tester or creator token>`. The API uses JSON request bodies except for direct video uploads. See [the API contract](LIVE_API_CONTRACT.md) for all operations.
