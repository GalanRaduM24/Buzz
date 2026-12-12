# HitLab live API

The live backend is a separate Node 22.13+ service. It defaults to `http://127.0.0.1:8000`. Demo routes and adapters keep their existing behavior. The frontend integration can use [the separate live adapter](../src/lib/liveApi.ts). The [OpenAPI contract](openapi.live.json) defines the wire formats.

## Transport

- Routes start at `/api/live`. Successful JSON responses have `{ mode: "live", data: ... }`. Errors have `{ mode: "live", error: { code, message, details? } }`.
- Pass `Authorization: Bearer <opaque token>` for private routes. The live server provisions creator and tester credentials separately from the demo. Treat access tokens and invitations as secrets.
- Resource IDs are opaque strings. Timestamps are ISO 8601 UTC. Playback positions and media duration are seconds. Points are whole integers.
- Set `LIVE_WEB_ORIGINS` to the exact frontend origins, or route `/api/live` through a same-origin reverse proxy. Private media uses a short-lived URL issued after an ownership check.

## Intelligence

| Method and path | Purpose |
| --- | --- |
| GET `/health` | Service and Gemini configuration state, without making a paid request |
| GET `/session` | Current live user and role |
| POST `/creators/analyze` | Creator, public-discussion and competitive research |
| POST `/content/analyze` | Published-content reactions and evidence-backed alerts |
| POST `/hitlab/analyze` | Analyze an owned asset or a supported public YouTube URL |
| GET `/jobs/{id}` | Poll the owner-scoped intelligence or review assessment job |
| POST `/assets` | Upload an authorized MP4 or WebM as a binary request body |
| GET `/assets/{id}/access` | Issue short-lived playback access to owned or assigned media |
| GET `/media/{id}` | Stream the signed media URL, with byte-range support |

Asset upload uses `Content-Type: video/mp4` or `video/webm`, `X-Content-Authorized: true`, and an optional URL-encoded `X-Asset-Name`. `ffprobe` checks the actual container, video stream and duration. For Gemini use, the creator attests that they are authorized to send the asset for AI processing. For private or inaccessible YouTube material, use an authorized upload.

Intelligence submissions return HTTP 202. Poll jobs until `succeeded` or `failed`. Job states are `queued`, `running`, `succeeded` and `failed`. A successful result carries `provenance: "live" | "cached_live"`, provider models, generation time and source retrieval times. A provider failure is explicit. Creator analysis can use caller-supplied public source excerpts and content analysis can use supplied comments. If the optional market stage is unavailable, the video result carries `groundingError` and a null market report. Creator research follows Story → Reaction → Narratives → Momentum → Signals → Evidence. Content statuses are `healthy`, `opportunity`, `warning`, `critical` and `insufficient_data`. HitLab retention risks are predictions. Measured retention comes from experiment results.

## Audience testing

| Method and path | Purpose |
| --- | --- |
| GET, POST `/experiments` | List owned experiments and create a draft with an asset, questionnaire and bounty |
| POST `/experiments/{id}/publish` | Publish, reserve points and issue an invitation |
| GET `/invitations/{id}` | Preview a private invitation link with live tester credentials |
| POST `/invitations/accept` | Grant the signed-in tester access to a private bounty |
| GET `/experiments/{id}/results` | Questionnaire summaries, approved answers, review queue and measured playback coverage |
| GET `/bounties` | Discover eligible-to-claim marketplace opportunities and accepted invitations |
| POST `/bounties/{id}/claim` | Claim or retrieve the tester's single slot |
| GET `/assignments`, GET `/assignments/{id}` | Track assignments and get instructions, questionnaire, consent and review state |
| PUT `/assignments/{id}/consent` | Record or withdraw playback event consent |
| POST `/assignments/{id}/events` | Submit a consented, idempotent play/progress/pause/seek/end event |
| POST `/assignments/{id}/reviews` | Submit one review, or create a new revision after a clarification request |
| GET `/reviews/{id}` | Read review, assessment and decision history as its tester or experiment owner |
| POST `/reviews/{id}/assess` | Request or retry Gemini assessment for the current review revision |
| POST `/reviews/{id}/decision` | Record a reasoned creator decision |

Publishing reserves `maxParticipants × pointsPerReview` from the creator's project budget. Claims enforce the published deadline, role, access, eligibility attestation and capacity. Private opportunities require an invitation. Each approved review earns its configured points once. Automatic approvals additionally require strong model ratings, a completed questionnaire, eligible playback evidence and no exact answer duplicate. All other assessments can go through human review. Human approval remains available during provider outages. A rejection releases its points. Unused slots release their reservations after the deadline and previously submitted reviews can still be resolved.

Playback coverage uses observed playback intervals from opted-in assignments. It reports its sample size and excludes seeks and assignments without usable events. Results are client-reported research telemetry with known sampling limits. Review aggregate counts include only real submissions, including submissions by participants in the pilot.

## Points and demonstration vouchers

| Method and path | Purpose |
| --- | --- |
| GET `/wallet` | Tester balance and ledger, or creator research budget and reservations |
| GET `/rewards` | Demonstration reward catalogue |
| POST `/rewards/{id}/redeem` | Atomically debit points and issue one voucher per idempotency key |
| GET `/redemptions` | Recover issued voucher receipts |

Vouchers are explicitly marked as demonstrations and have no cash value. Retries reuse `Idempotency-Key` for the same redemption. A new key requests a new redemption. The client never calculates or awards points.

## Local startup

See [live backend setup](LIVE_SETUP.md) for credentials, the pilot and verification commands.
