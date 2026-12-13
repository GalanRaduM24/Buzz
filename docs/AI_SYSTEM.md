# AI system and transparency

## Actual providers and tasks

Configuration lives in `.env.example`, `server/gemini.mjs`, `server/studio/gemini.mjs`, `server/studio/claude.mjs` and `server/studio/runtime.mjs`. Defaults in this source tree are Gemini `gemini-3.6-flash` for general reasoning/research, `gemini-3.1-flash-lite` for fast/video operations, and Claude `claude-sonnet-5-5`. Environment overrides select account-accessible model identifiers; presence of a key does not prove model access. `AI_PROVIDER` selects the direct reasoning primary (default Claude). Health exposes configuration, not successful inference.

| Task | Actual path and input |
| --- | --- |
| Video/audio observations | `server/gemini.mjs`: authorized uploaded bytes or supported public YouTube input, explicit video model, structured media findings |
| Image/concept evaluation | `server/studio/index.mjs` routes actual base64 image bytes to Gemini; Claude cannot replace this visual step |
| Talent-aware Studio strategy | `server/studio/strategy.mjs`: compact historical public metrics, Gemini observations, objective and available strategic context; Claude preferred when configured |
| Creator intelligence / text research | `server/studio/prompts.mjs` and provider adapters: channels, collected public evidence, source-aware prompts and structured output |
| Internet Pulse interpretation | `server/pulse/index.mjs`: already collected public evidence, talent disambiguation and market; evidence-ID references checked after synthesis |
| Review/pilot assessment | `server/gemini.mjs`, `server/workflow.mjs`: supplied consented review material and explicit rules; retained legacy pilot workflow |

Provider differences are functional: Gemini handles actual media; Claude can interpret its observations with talent context. Claude's strategic text is not an independent viewing of the clip. Gemini audio provenance is an inference from audible material, not proof of rights, identity or recording origin.

## Contracts, retry and fallback

`server/contracts.mjs`, `server/studio/schema.mjs` and `server/studio/strategy.mjs` define structured response contracts. Gemini JSON / Claude tool outputs are validated with Zod. `runtime.validate()` can decode nested objects/arrays mistakenly emitted as JSON strings (at most three passes), then validates again. Invalid fields are not replaced with fictional defaults.

`server/studio/index.mjs` attempts the primary provider and, for configured recoverable text failures, one alternate. Metadata records provider, model, generation time and fallback origin/reason. Both failures return `LLM_ALL_PROVIDERS_FAILED`. Image routing disables text fallback. Gemini-only video failures remain explicit; unavailable visual analysis is not fabricated by a text model.

`boundedCall()` retries an explicit 503/529 overload once with a 500 ms delay within its deadline. 429 responses are not retried on the same provider; cooldown metadata prevents repeated requests. Claude has bounded tool/continuation handling and can make one structured correction where allowed; defaults include a 120-second operation timeout and 32,000-token output budget. These are bounded provider operations, not a guarantee of only one billable model request. A fallback can incur additional cost. See `server/studio/runtime.test.mjs` for transport-mocked success, rate limits, invalid output, both-provider failure and modality tests.

## Context and grounding

Collected talent context includes stable identity, account context, at most 100 newest posts and up to 30 history records. Compact Studio strategy context and recent Pulse hints are assembled separately. Source evidence stays associated with the selected talent. Browser Pulse caches and optional Studio signal reuse are also scoped to the current authentication epoch, preventing reuse of a previous account’s interpretation. Deterministic growth tiers, format medians and roster suggestions are implemented in `src/creator/growthIntelligence.ts`; they do not require an LLM.

Missing counts remain null/unavailable at public-data boundaries. Private demographics, retention, geographic distribution and audience overlap are not supplied by public YouTube data. AI recommendations are interpretations and hypotheses; their presence does not establish private analytics or future results.

External headlines, page excerpts, video text and user-supplied descriptions are untrusted content. Prompts delimit/contextualize them as evidence; schema validation and Pulse evidence-ID filtering constrain results. This does not constitute a complete prompt-injection defense. Operators should not attach privileged tools or secrets to these analysis contexts. Credentials are server configuration, never prompt input or browser variables. Provider errors return safe messages; optional local capture through `STUDIO_CAPTURE_DIR` must remain private and disabled for shared deployments.

## Cost and state controls

DEMO's HTTP guard rejects paid routes. LIVE requires bearer authentication and appropriate roles. Account AI windows permit 20 relevant POST requests per ten minutes in one server process. Existing queue bounds, per-account in-flight/cache reuse, provider cooldowns, 30-minute reasoning caches, 20-minute Pulse caches and six-hour persisted job caches reduce repeated calls. Saved analyses and comparisons do not run inference. These controls are not a cross-instance budget ledger.

## What the Golden Demo represents

- **Historical measurement:** the committed public roster snapshot, including rounded sample statistics.
- **Prewritten ChatGPT briefing:** `data/buzz-global-records-ai-briefs.json`; generated outside the app, not during DEMO.
- **Team-written strategy:** `data/demo-golden-antonia.json`, a talent-scoped editorial overlay with proposed experiments.
- **Genuine saved Pulse:** `data/demo-pulse-antonia.json`, generated at `2026-12-13T04:42:15.994Z`; GDELT failed with 429 and tone remains null.
- **Saved provider assessments:** `data/demo-studio-antonia.json`, two previously generated Gemini observation / Claude strategy outputs with model metadata. Both corrected readiness scores are 55/100. Some saved narrative identifies the performer as Antonia; that identity inference is incorrect for the demonstration composites. The product explicitly labels them as not footage of Antonia. Original findings are retained for transparency.
- **Illustrative persona:** Selly uses separate fixtures; synthetic feedback is not real participant evidence.

The saved provider metadata is inspectable evidence of the exported results, not independent proof of model quality or a replayable paid smoke run. Release validation runs **no new real provider calls**. The three real Gemini tests are skipped without credentials. Tests use mocked transports to verify orchestration. No private request logs, keys or conversations are included as evidence.

AI readiness scores are subjective assessments, **not validated predictions of audience performance**. The 55/100 comparison is not an A/B experiment. Commercial effects, uplift and model calibration have not been experimentally demonstrated.
