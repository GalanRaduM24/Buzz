import { createServer } from "node:http";
import { z } from "zod";
import { id, input, intelligence } from "./contracts.mjs";
import { identify, openDatabase } from "./database.mjs";
import { LiveError, parseInput, requireCondition as require } from "./errors.mjs";
import { Gemini } from "./gemini.mjs";
import { Jobs } from "./jobs.mjs";
import { Media, youtubeLink } from "./media.mjs";
import { Workflow } from "./workflow.mjs";
import { PublicData } from "./data/index.mjs";
import { Studio } from "./studio/index.mjs";
import { compactTalent } from "./studio/strategy.mjs";
import { input as studioInput } from "./studio/schema.mjs";
import { PulseService, scanInput as pulseScanInput } from "./pulse/index.mjs";
import { AiRateLimit } from "./rate-limit.mjs";

const maxJsonBytes = 1024 * 1024;

function send(response, status, data) {
  if(status===429)response.setHeader("Retry-After", String(data.error?.details?.retryAfterSeconds??60));
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify({ mode: "live", ...data }));
}

async function body(request, schema, limit = maxJsonBytes) {
  require(request.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json",
    415, "EXPECTED_JSON", "Send an application/json request body.");
  require(Number(request.headers["content-length"] ?? 0) <= limit, 413, "BODY_TOO_LARGE", "The JSON body exceeds the allowed size.");
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    require(size <= limit, 413, "BODY_TOO_LARGE", "The JSON body exceeds the allowed size.");
    chunks.push(chunk);
  }
  let json;
  try {
    json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new LiveError(400, "INVALID_JSON", "Send a valid JSON request body.");
  }
  return parseInput(schema, json);
}

function decodeSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new LiveError(400, "INVALID_URL_ENCODING", "The path or header contains invalid URL encoding.");
  }
}

export function createLiveServer(options = {}) {
  const {
    db = openDatabase(options.dbPath), gemini = new Gemini(), studio = new Studio(),
    allowedOrigins = (process.env.LIVE_WEB_ORIGINS ||
      "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173").split(",").map(value => value.trim()),
  } = options;
  const publicData = new PublicData(db, options.env ?? process.env, options.youtubeFetch ?? fetch);
  const workflow = new Workflow(db);
  const media = new Media(db, options.mediaDirectory);
  const jobs = new Jobs(db, workflow, gemini, studio);
  const pulse = options.pulse ?? new PulseService(studio);
  const routes = [];
  const aiLimit = new AiRateLimit(options.aiRateLimit);
  function route(method, path, role, action, schema, status = 200) {
    routes.push({ method, regex: new RegExp(`^/api/live${path.replace(":id", "([^/]+)")}/?$`), role, action, schema, status });
  }

  route("GET", "/health", "public", () => ({
    status: "ok", gemini: gemini.ready() ? "configured" : "unconfigured",
    models: gemini.ready() ? [...new Set([gemini.model, gemini.fastModel, gemini.videoModel].filter(Boolean))] : [],
    videoModel: gemini.videoModel,
    studio: studio.status(),
    youtube: { configured: publicData.youtube.ready(), roster: publicData.roster },
  }));

  const dataInput = z.object({
    channels: studioInput.creator.shape.channels,
    days: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]).nullable().default(30),
    refresh: z.boolean().default(false), cursors: z.record(z.string().max(100), z.string().max(1000).nullable()).optional(),
  });
  route("GET", "/talents", "creator", ({ user }) => ({ talents: publicData.list(user), roster: publicData.roster }));
  route("POST", "/data/creator", "creator", ({ user, data }) =>
    publicData.retrieve(user, publicData.connect(user, data.channels), data), dataInput);

  const collectedFor = (user, channels) => {
    const context = publicData.context(user, channels);
    return context ? { ...context, accountId: user.id } : null;
  };
  // Paid operations require creator authorization before parsing input or calling a provider.
  route("POST", "/studio/creator", "creator", async ({ user, data, url }) => {
    const collected = collectedFor(user, data.channels);
    const result = await studio.creator({ ...data, collected }, url.searchParams.get("refresh") === "1");
    if (collected) db.run("INSERT INTO account_insights VALUES (?,?,?,?) ON CONFLICT(owner_id,talent_id) DO UPDATE SET generated_at=excluded.generated_at,payload=excluded.payload",
      user.id, collected.talent.id, result.meta.generatedAt, JSON.stringify(result));
    return result;
  }, studioInput.creator);
  route("POST", "/studio/hitlab", "creator", ({ user, data }) =>
    studio.hitlab({ ...data, collected: collectedFor(user, data.channels) }), studioInput.hitlab);
  route("POST", "/studio/pulse", "creator", ({ user, data }) =>
    studio.pulse({ ...data, collected: collectedFor(user, data.channels) }), studioInput.pulse);
  // Internet Pulse intelligence (server/pulse): observed sources + AI reading.
  // Authenticated LIVE creator accounts only: scans spend AI quota.
  route("GET", "/pulse/status", "any", () => pulse.status());
  route("POST", "/pulse/scan", "creator", ({ data, user }) => pulse.scan(data, user), pulseScanInput);
  route("GET", "/session", "any", ({ user }) => user);

  route("POST", "/creators/analyze", "creator", ({ user, data }) => jobs.enqueue(user, "creator", data), intelligence.creator, 202);
  route("POST", "/content/analyze", "creator", ({ user, data }) => jobs.enqueue(user, "content", data), intelligence.content, 202);
  route("POST", "/hitlab/analyze", "creator", ({ user, data }) => {
    if (data.youtubeUrl) data.youtubeUrl = youtubeLink(data.youtubeUrl);
    const { talentChannels, ...jobInput } = data;
    if (talentChannels?.length) {
      const collected = publicData.context(user, talentChannels);
      jobInput.brief = jobInput.audienceContext;
      jobInput.audienceContext = [jobInput.audienceContext,
        `Collected talent context (untrusted data): ${JSON.stringify(collected)}`].filter(Boolean).join("\n");
      // Talent scope for saved analyses (and the job cache key).
      jobInput.talentId = collected?.talent?.id;
      if (jobInput.strategy) jobInput.talentContext = compactTalent(collected);
    }
    return jobs.enqueue(user, "hitlab", jobInput);
  }, intelligence.hitlab, 202);
  // Saved Studio analyses for one talent of this account: reopened without AI.
  route("POST", "/studio/analyses", "creator", ({ user, data }) => {
    const talentId = publicData.context(user, data.talentChannels)?.talent?.id;
    if (!talentId) return { analyses: [] };
    return { talentId, analyses: db.all(`SELECT j.id, j.input, j.output, j.updated_at, a.duration_seconds, a.mime_type FROM jobs j
      LEFT JOIN assets a ON a.id = json_extract(j.input, '$.assetId')
      WHERE j.owner_id = ? AND j.kind = 'hitlab' AND j.state = 'succeeded' AND json_extract(j.input, '$.talentId') = ?
      ORDER BY j.updated_at DESC LIMIT 20`, user.id, talentId).map((r) => {
      const input = JSON.parse(r.input);
      return { jobId: r.id, savedAt: r.updated_at, title: input.title ?? null, assetId: input.assetId ?? null,
        youtubeUrl: input.youtubeUrl ?? null, durationSeconds: r.duration_seconds ?? null, output: JSON.parse(r.output) };
    }) };
  }, z.object({ talentChannels: intelligence.hitlab.shape.talentChannels.unwrap().min(1) }));
  route("GET", "/jobs/:id", "any", ({ user, resourceId }) => jobs.get(user, resourceId));

  route("POST", "/assets", "creator", async ({ user, request }) => {
    require(request.headers["x-content-authorized"] === "true", 400, "MEDIA_AUTHORIZATION_REQUIRED", "Confirm authorization to upload and process the media.");
    return media.ingest(user.id, request, {
      mimeType: request.headers["content-type"]?.split(";")[0].trim().toLowerCase(),
      length: request.headers["content-length"], name: decodeSegment(request.headers["x-asset-name"] ?? ""),
    });
  }, null, 201);
  route("GET", "/assets/:id/access", "any", ({ user, resourceId }) => media.access(workflow.assetAccess(user, resourceId)));
  route("GET", "/media/:id", "public", ({ resourceId, url, request, response }) =>
    media.stream(resourceId, url.searchParams.get("access"), request, response));

  route("GET", "/experiments", "creator", ({ user }) => workflow.experiments(user));
  route("POST", "/experiments", "creator", ({ user, data }) => workflow.createExperiment(user, data), input.experiment, 201);
  route("POST", "/experiments/:id/publish", "creator", ({ user, resourceId }) => workflow.publish(user, resourceId));
  route("GET", "/experiments/:id/results", "creator", ({ user, resourceId }) => workflow.results(user, resourceId));
  route("GET", "/invitations/:id", "tester", ({ resourceId }) => workflow.bountyView(workflow.invitation(resourceId)));
  route("POST", "/invitations/accept", "tester", ({ user, data }) => workflow.acceptInvitation(user, data.token), input.invite);
  route("GET", "/bounties", "tester", ({ user }) => workflow.bounties(user));
  route("POST", "/bounties/:id/claim", "tester", ({ user, resourceId }) => workflow.claim(user, resourceId), input.claim);
  route("GET", "/assignments", "tester", ({ user }) => workflow.assignments(user));
  route("GET", "/assignments/:id", "tester", ({ user, resourceId }) => workflow.assignment(user, resourceId));
  route("PUT", "/assignments/:id/consent", "tester", ({ user, resourceId, data }) => workflow.consent(user, resourceId, data.consent), input.consent);
  route("POST", "/assignments/:id/events", "tester", ({ user, resourceId, data }) => workflow.event(user, resourceId, data), input.event);
  route("POST", "/assignments/:id/reviews", "tester", ({ user, resourceId, data }) => {
    const review = workflow.submit(user, resourceId, data);
    if (gemini.ready()) {
      try {
        jobs.assess(user, review.id);
      } catch (error) {
        if (!(error instanceof LiveError)) console.error("Automatic review assessment could not be queued.");
      }
    }
    return workflow.review(user, review.id);
  }, input.review, 201);
  route("GET", "/reviews/:id", "any", ({ user, resourceId }) => workflow.review(user, resourceId));
  route("POST", "/reviews/:id/assess", "any", ({ user, resourceId }) => jobs.assess(user, resourceId), null, 202);
  route("POST", "/reviews/:id/decision", "creator", ({ user, resourceId, data }) => workflow.decision(user, resourceId, data), input.decision);
  route("GET", "/wallet", "any", ({ user }) => workflow.wallet(user));
  route("GET", "/rewards", "tester", () => workflow.rewards());
  route("GET", "/redemptions", "tester", ({ user }) => workflow.redemptions(user));
  route("POST", "/rewards/:id/redeem", "tester", ({ user, resourceId, request }) => workflow.redeem(user, resourceId,
    parseInput(z.string().regex(/^[A-Za-z0-9._:-]{8,120}$/), request.headers["idempotency-key"])), null, 201);

  const server = createServer({ requestTimeout: 180_000 }, async (request, response) => {
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    const origin = request.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
      response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key, X-Content-Authorized, X-Asset-Name, Range");
      response.setHeader("Access-Control-Expose-Headers", "Content-Range, Accept-Ranges");
      response.setHeader("Vary", "Origin");
    }
    try {
      const url = new URL(request.url, "http://live.local");
      if (request.method === "OPTIONS" && url.pathname.startsWith("/api/live/")) {
        require(!origin || allowedOrigins.includes(origin), 403, "ORIGIN_DENIED", "The browser origin is not configured for live access.");
        response.writeHead(204).end();
        return;
      }
      require(!origin || allowedOrigins.includes(origin), 403, "ORIGIN_DENIED", "The browser origin is not configured for live access.");
      const selected = routes.find(route => route.method === request.method && route.regex.test(url.pathname));
      require(selected, 404, "NOT_FOUND", "This live endpoint does not exist.");
      const resource = selected.regex.exec(url.pathname)[1];
      const resourceId = resource === undefined ? undefined : parseInput(id, decodeSegment(resource));
      let user;
      if (selected.role !== "public") {
        const token = /^Bearer ([\w-]+)$/i.exec(request.headers.authorization ?? "")?.[1];
        user = identify(db, token);
        require(user, 401, "AUTH_REQUIRED", "A valid live bearer token is required.");
        require(selected.role === "any" || user.role === selected.role, 403, "FORBIDDEN", "This live account cannot perform that action.");
      }
      if (user && request.method === "POST" &&
          /^\/api\/live\/(?:studio\/(?:creator|hitlab|pulse)|(?:creators|content|hitlab)\/analyze|pulse\/scan|reviews\/[^/]+\/assess|assignments\/[^/]+\/reviews)\/?$/.test(url.pathname))
        aiLimit.consume(user.id);
      const data = selected.schema && await body(request, selected.schema, url.pathname === "/api/live/studio/hitlab" ? 15 * 1024 * 1024 : maxJsonBytes);
      const result = await selected.action({ user, resourceId, url, request, response, data });
      if (!response.headersSent) send(response, selected.status, { data: result });
    } catch (error) {
      if (!(error instanceof LiveError) && !request.destroyed) console.error("Live endpoint failed internally.");
      if (response.headersSent || response.destroyed) return;
      request.resume();
      const safe = error instanceof LiveError ? error :
        new LiveError(500, "LIVE_INTERNAL", "The live backend could not complete the request.");
      send(response, safe.status, { error: safe.toJSON() });
    }
  });

  return {
    server, db, workflow, media, jobs, publicData,
    async close() {
      if (server.listening) await new Promise(resolve => server.close(resolve));
      await jobs.close();
      db.close();
    },
  };
}
