import { z } from "zod";
import { input as studioInput, creatorReport, hitlabReport, pulseReport } from "./studio/schema.mjs";

export const id = z.string().min(1).max(100);
const text = (max = 2000) => z.string().trim().min(1).max(max);
const integer = (min, max) => z.number().int().min(min).max(max);
const seconds = z.number().min(0).max(86_400);
const date = z.iso.datetime({ offset: true });
const https = z.url({ protocol: /^https$/ }).max(2048);
const source = z.object({ url: https, title: text(300), retrievedAt: date, origin: z.enum(["google_search", "web_search", "supplied"]) });
const support = z.object({ sourceIds: z.array(id).max(12), commentIds: z.array(id).max(12), detail: text() });
const claim = z.object({ statement: text(), kind: z.enum(["observed", "estimate", "hypothesis"]), evidence: support });
const recommendation = z.object({ action: text(), priority: z.enum(["high", "medium", "low"]), rationale: text(), uncertainty: text(), evidence: support });

export const intelligence = {
  creator: z.object({
    subject: text(300), channels: z.array(https).max(10).default([]),
    researchFocus: text(1000).optional(), competitors: z.array(text(200)).max(8).default([]),
    suppliedSources: z.array(z.object({ url: https, title: text(300), excerpt: text(3000) })).max(16).default([]),
    refresh: z.boolean().default(false),
  }),
  content: z.object({
    title: text(300), url: https.optional(), description: text(6000).optional(),
    comments: z.array(z.object({ id, text: text(3000), url: https.optional(), publishedAt: date.optional() })).max(150).default([]),
    refresh: z.boolean().default(false),
  }),
  hitlab: z.object({
    talentChannels: z.array(z.object({platform:z.enum(["youtube","instagram","tiktok","x","twitch","facebook"]),handle:text(80),url:https})).max(8).optional(),
    assetId: id.optional(), youtubeUrl: https.optional(), audienceContext: text(3000).optional(),
    marketResearch: z.boolean().default(true), refresh: z.boolean().default(false),
    // Studio Intelligence: Claude strategy over Gemini's observations (one call).
    strategy: z.boolean().default(false), title: text(200).optional(),
    pulseSignals: z.array(z.object({ title: text(300), category: text(60), polarity: text(20), interpretation: text(1000), action: text(1000) })).max(8).optional(),
  }).refine(x => Boolean(x.assetId) !== Boolean(x.youtubeUrl), "Provide exactly one video source"),
};

export const output = {
  creator: z.object({
    status: z.enum(["analyzed", "insufficient_data"]), identity: claim.nullable(), executiveSummary: text(3500),
    story: z.array(claim).max(8), reaction: z.array(claim).max(8), narratives: z.array(claim).max(5), momentum: z.array(claim).max(5),
    signals: z.array(claim).max(8), principalAudiences: z.array(claim).max(3), growthAudiences: z.array(claim).max(2),
    historicalPerformance: z.array(z.object({ metric: text(250), value: text(250), period: text(250), evidence: support })).max(12),
    competitiveResearch: z.array(claim).max(8), marketOpportunities: z.array(claim).max(8),
    recommendations: z.array(recommendation).max(10), limitations: z.array(text()).max(12),
  }),
  content: z.object({
    status: z.enum(["healthy", "opportunity", "warning", "critical", "insufficient_data"]), summary: text(3500),
    recurringOpinions: z.array(claim).max(10), positiveThemes: z.array(claim).max(10), negativeThemes: z.array(claim).max(10),
    reputationalRisks: z.array(claim).max(8), followUpOpportunities: z.array(claim).max(8), hotspots: z.array(claim).max(8),
    alerts: z.array(claim).max(8), recommendations: z.array(recommendation).max(10), limitations: z.array(text()).max(12),
  }),
  hitlab: z.object({
    status: z.enum(["analyzed", "insufficient_data"]), summary: text(3500), structure: text(3500),
    topicAndFormat: text(2000), openingHook: text(2000), narrativeAndPacing: text(3000),
    visualContent: text(3000).nullable(), audioContent: text(3000).nullable(),
    // What is audible vs. where it comes from. Origin is only asserted with
    // audiovisual evidence (e.g. lip/instrument sync); otherwise undetermined.
    audioProvenance: z.object({
      heard: text(1500), origin: z.enum(["live_capture", "soundtrack_or_overlay", "voiceover", "mixed", "undetermined", "no_audio"]),
      evidence: text(1000), confidence: z.enum(["low", "medium", "high"]),
    }).nullable(),
    existingAudienceFit: text(2000).nullable(), potentialNewAudiences: z.array(text()).max(6), audienceMismatch: z.array(text()).max(6),
    insights: z.array(z.object({
      category: z.enum(["opening_hook", "narrative", "pacing", "visual", "audio", "predicted_retention_risk", "strong_moment", "hotspot", "audience_fit"]),
      observation: text(), startSeconds: seconds.nullable(), endSeconds: seconds.nullable(),
      evidence: text(), possibleExplanation: text(), recommendedImprovement: text(), uncertainty: text(),
    })).max(25),
    creativeRecommendations: z.array(text()).max(12), humanTestingQuestions: z.array(text()).max(12), limitations: z.array(text()).max(12),
  }),
  market: z.object({
    similarFormatsAndCreators: z.array(claim).max(8), opportunities: z.array(claim).max(8), limitations: z.array(text()).max(10),
  }),
  assessment: z.object({
    status: z.enum(["validated_candidate", "needs_clarification", "needs_human_review", "invalid_candidate"]),
    relevance: integer(0, 4), specificity: integer(0, 4), completion: integer(0, 4),
    reasonCodes: z.array(z.enum(["specific_observation", "relevant_feedback", "missing_detail", "unanswered_question", "off_topic", "possible_duplicate", "playback_evidence_limited", "conflicting_evidence", "ambiguous"])).max(10),
    evidence: z.array(z.object({ questionId: id.nullable(), detail: text() })).max(12),
    uncertainty: z.enum(["low", "medium", "high"]),
    recommendedNextAction: text(),
  }),
};

export const question = z.object({ id, prompt: text(1000), type: z.enum(["text", "rating", "choice"]), required: z.boolean().default(true),
  options: z.array(text(200)).min(2).max(10).optional() }).refine(q =>
  q.type === "choice" ? Boolean(q.options) && new Set(q.options).size === q.options.length : !q.options,
"Choice questions require distinct options");
export const answer = z.object({ questionId: id, value: z.union([text(6000), integer(1, 5)]) });
export const bountyDraft = z.object({
  title: text(200), description: text(3000), instructions: text(6000), eligibility: text(3000),
  estimatedMinutes: integer(1, 240), pointsPerReview: integer(1, 10_000), maxParticipants: integer(1, 1000),
  deadline: date, visibility: z.enum(["private", "marketplace"]).default("private"),
  approval: z.enum(["human", "gemini_assisted"]).default("human"),
  approvalRequirements: text(3000), minimumPlaybackPercent: integer(0, 100).default(50),
});
export const input = {
  experiment: z.object({
    title: text(200), assetId: id, instructions: text(6000), questionnaire: z.array(question).min(1).max(20),
    materialTranscript: text(20_000).optional(), analysisJobId: id.optional(), bounty: bountyDraft,
  }).refine(x => new Set(x.questionnaire.map(q => q.id)).size === x.questionnaire.length, "Question IDs must be unique"),
  invite: z.object({ token: text(200) }),
  claim: z.object({ eligibilityConfirmed: z.literal(true) }),
  consent: z.object({ consent: z.boolean() }),
  event: z.object({ eventId: id, type: z.enum(["play", "progress", "pause", "seek", "end"]), positionSeconds: seconds }),
  review: z.object({ answers: z.array(answer).min(1).max(20), expectedRevision: integer(0, 100).default(0) }),
  decision: z.object({ decision: z.enum(["approve", "clarify", "reject"]), reason: text(2000), expectedRevision: integer(1, 100) }),
};

const jobError = z.object({ code: id, message: text(), details: z.unknown().optional() });
const researchResult = z.object({
  provenance: z.enum(["live", "cached_live"]), models: z.array(id), generatedAt: date,
  grounding: z.enum(["google_search", "web_search", "supplied_data", "unavailable", "not_requested"]),
  sources: z.array(source.extend({ id })), result: z.union([output.creator, output.content, output.hitlab, output.assessment]),
  marketResearch: output.market.nullable().optional(), groundingError: jobError.optional(),
});
export const job = z.object({
  id, kind: z.enum(["creator", "content", "hitlab", "assessment"]), status: z.enum(["queued", "running", "succeeded", "failed"]),
  createdAt: date, updatedAt: date, output: researchResult.nullable(), error: jobError.nullable(),
});

export const asset = z.object({ id, name: text(300), mimeType: z.enum(["video/mp4", "video/webm"]), durationSeconds: seconds,
  sizeBytes: z.number().int().positive(), seeded: z.boolean() });
const bounty = bountyDraft.extend({ id, experimentId: id, remainingSlots: z.number().int().nonnegative(),
  status: z.enum(["draft", "published", "closed"]), seeded: z.boolean(), assignmentId: id.nullable() });
const experiment = z.object({ id, title: text(200), instructions: text(6000), asset, bounty, questionnaire: z.array(question), seeded: z.boolean() });
const assignmentStatus = z.enum(["claimed", "in_progress", "submitted", "under_review", "needs_clarification", "approved", "rejected", "rewarded"]);
const assignment = z.object({
  id, status: assignmentStatus, experiment, consented: z.boolean(), reviewId: id.nullable(),
  reviewRevision: z.number().int().nonnegative(), claimedAt: date,
});
const history = z.object({ action: z.string(), actor: z.enum(["tester", "creator", "system"]), reason: z.string(), revision: z.number().int(), at: date });
const review = z.object({ id, assignmentId: id, status: assignmentStatus, revision: z.number().int(),
  answers: z.array(answer), assessment: output.assessment.nullable(), history: z.array(history), awardedPoints: z.number().int(),
  submittedAt: date, seeded: z.literal(false) });
const reward = z.object({ id, title: z.string(), description: z.string(), points: z.number().int(), demonstration: z.literal(true) });
const redemption = z.object({ id, rewardId: id, points: z.number().int(), voucherCode: z.string(), demonstration: z.literal(true), redeemedAt: date });
const transaction = z.object({ id, kind: z.enum(["review_award", "redemption"]), points: z.number().int(), referenceId: id, createdAt: date });
const results = z.object({
  experimentId: id, claimed: z.number().int(), submitted: z.number().int(), approved: z.number().int(),
  statuses: z.record(z.string(), z.number().int()), reviews: z.array(review),
  questions: z.array(z.object({ questionId: id, answerCount: z.number().int(), averageRating: z.number().nullable(),
    choices: z.record(z.string(), z.number().int()) })),
  retention: z.object({ methodology: z.literal("consented_client_playback_coverage"), sampleSize: z.number().int(), consentedAssignments: z.number().int(),
    points: z.array(z.object({ seconds, viewers: z.number().int(), percent: z.number() })) }),
});

const routes = [];
function route(method, path, summary, role, response, request, status = 200, extras = {}) {
  routes.push({ method, path, summary, role, response, request, status, ...extras });
}
route("get", "/health", "Read service and Gemini configuration health", "public", z.object({
  status: z.literal("ok"), gemini: z.enum(["configured", "unconfigured"]), models: z.array(id),
}));
const studioMeta = z.object({
  provider: z.enum(["gemini", "claude"]), model: text(120), generatedAt: date, seconds: z.number().int().min(0),
  fallback: z.object({ from: z.enum(["gemini", "claude"]), reason: text(120) }).optional(),
});
for (const [name, response] of [["creator", creatorReport], ["hitlab", hitlabReport], ["pulse", pulseReport]])
  route("post", `/studio/${name}`, `Run authenticated ${name} intelligence`, "creator", response.extend({ meta: studioMeta }), studioInput[name]);
route("get", "/session", "Read the current live session", "any", z.object({ id, displayName: text(200), role: z.enum(["creator", "tester"]), seeded: z.boolean() }));
for (const [prefix, kind] of [["creators", "creator"], ["content", "content"], ["hitlab", "hitlab"]]) {
  route("post", `/${prefix}/analyze`, `Queue ${kind} intelligence`, "creator", job, intelligence[kind], 202);
}
route("get", "/jobs/{id}", "Poll a job you may access", "any", job);
route("post", "/assets", "Upload authorized media as a binary body", "creator", asset, null, 201, { binary: true });
route("get", "/assets/{id}/access", "Issue short-lived media access", "any", z.object({ path: z.string(), expiresAt: date }));
route("get", "/media/{id}", "Stream media using a signed URL", "public", null, null, 200, { stream: true });
route("get", "/experiments", "List your experiments", "creator", z.array(experiment));
route("post", "/experiments", "Create a draft experiment and bounty", "creator", experiment, input.experiment, 201);
route("post", "/experiments/{id}/publish", "Publish and reserve the bounty budget", "creator", z.object({ experiment, invitationToken: z.string(), invitationPath: z.string() }));
route("get", "/experiments/{id}/results", "Read experiment results", "creator", results);
route("get", "/invitations/{id}", "Preview an invitation as a signed-in tester", "tester", bounty);
route("post", "/invitations/accept", "Accept a private testing invitation", "tester", bounty, input.invite);
route("get", "/bounties", "Discover available bounties", "tester", z.array(bounty));
route("post", "/bounties/{id}/claim", "Claim an available slot", "tester", assignment, input.claim);
route("get", "/assignments", "List your assignments", "tester", z.array(assignment));
route("get", "/assignments/{id}", "Read an assignment", "tester", assignment);
route("put", "/assignments/{id}/consent", "Set playback telemetry consent", "tester", assignment, input.consent);
route("post", "/assignments/{id}/events", "Record a consented playback event", "tester", z.object({ accepted: z.literal(true), duplicate: z.boolean() }), input.event);
route("post", "/assignments/{id}/reviews", "Submit a review or a requested revision", "tester", review, input.review, 201);
route("get", "/reviews/{id}", "Read review and decision history", "any", review);
route("post", "/reviews/{id}/assess", "Request assessment of the current review revision", "any", job, null, 202);
route("post", "/reviews/{id}/decision", "Decide a review and award points on approval", "creator", review, input.decision);
route("get", "/wallet", "Read tester points or creator budget", "any", z.union([
  z.object({ role: z.literal("tester"), availablePoints: z.number().int(), transactions: z.array(transaction) }),
  z.object({ role: z.literal("creator"), budgetPoints: z.number().int(), reservedPoints: z.number().int(),
    awardedPoints: z.number().int(), availablePoints: z.number().int() }),
]));
route("get", "/rewards", "List demonstration rewards", "tester", z.array(reward));
route("post", "/rewards/{id}/redeem", "Debit points and issue a demonstration voucher", "tester", redemption, null, 201, { idempotency: true });
route("get", "/redemptions", "List your issued vouchers", "tester", z.array(redemption));

export function openApi() {
  const paths = {};
  const components = {};
  const schema = (value, io = "output") => {
    const { $schema, ...result } = z.toJSONSchema(value, { unrepresentable: "any", io });
    return result;
  };
  const ref = (name, value) => {
    components[name] ??= schema(value);
    return { $ref: `#/components/schemas/${name}` };
  };
  const errorEnvelope = ref("ErrorEnvelope", z.object({ mode: z.literal("live"), error: jobError }));
  const common = new Map([
    [job, ref("Job", job)], [asset, ref("Asset", asset)], [experiment, ref("Experiment", experiment)],
    [assignment, ref("Assignment", assignment)], [review, ref("Review", review)],
    [reward, ref("Reward", reward)], [redemption, ref("Redemption", redemption)],
  ]);
  const resultSchema = value => common.get(value) ?? (value instanceof z.ZodArray && common.has(value.element)
    ? { type: "array", items: common.get(value.element) }
    : schema(value));
  const header = (name, headerSchema, required = false) => ({ name, in: "header", required, schema: headerSchema });
  for (const spec of routes) {
    const { method, path, summary, role, response, request, status, binary, stream, idempotency } = spec;
    const parameters = path.includes("{id}") ? [{ name: "id", in: "path", required: true, schema: schema(id) }] : [];
    if (binary) parameters.push(header("X-Content-Authorized", { type: "string", enum: ["true"] }, true), header("X-Asset-Name", { type: "string" }));
    if (idempotency) parameters.push(header("Idempotency-Key", { type: "string", minLength: 8, maxLength: 120 }, true));
    if (stream) parameters.push({ name: "access", in: "query", required: true, schema: { type: "string" } }, header("Range", { type: "string" }));
    const video = { "video/mp4": { schema: { type: "string", format: "binary" } }, "video/webm": { schema: { type: "string", format: "binary" } } };
    const streamed = { description: "Video bytes", content: video };
    (paths[path] ??= {})[method] = {
      summary, "x-role": role, security: role === "public" ? [] : [{ bearerAuth: [] }],
      ...(parameters.length ? { parameters } : {}),
      ...(request || binary ? { requestBody: { required: true, content: binary ? video : { "application/json": { schema: schema(request, "input") } } } } : {}),
      responses: {
        [status]: stream ? streamed : { description: "Success", content: { "application/json": { schema: {
          type: "object", required: ["mode", "data"], properties: { mode: { const: "live" }, data: resultSchema(response) },
        } } } },
        ...(stream ? { 206: streamed } : {}),
        default: { description: "Live API error", content: { "application/json": { schema: errorEnvelope } } },
      },
    };
  }
  return {
    openapi: "3.1.0", info: { title: "HitLab Live API", version: "1.0.0" },
    servers: [{ url: "/api/live" }], paths,
    components: { schemas: components, securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "opaque" } } },
  };
}
