import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { createUser } from "../server/database.mjs";
import { LiveError } from "../server/errors.mjs";
import { Gemini } from "../server/gemini.mjs";
import { createLiveServer } from "../server/http.mjs";
import { makePilotClip } from "../server/pilot.mjs";
import { openApi } from "../server/contracts.mjs";

const live = Boolean(process.env.GEMINI_API_KEY?.trim());
const unconfigured = () => new Gemini({});
const assessment = {
  status: "validated_candidate",
  relevance: 4,
  specificity: 4,
  completion: 4,
  reasonCodes: ["specific_observation", "relevant_feedback"],
  evidence: [
    {
      questionId: "opening",
      detail: "The participant identifies the first shape and color.",
    },
  ],
  uncertainty: "low",
  recommendedNextAction: "Consider this feedback for the next edit.",
};
const feedback =
  "The teal rectangle at the beginning is easy to spot, but I wanted a faster transition to the orange and blue squares.";
const answers = [
  { questionId: "opening", value: feedback },
  { questionId: "rating", value: 3 },
];

async function setup(t, gemini = unconfigured()) {
  const temp = await mkdtemp(join(tmpdir(), "hitlab-live-test-"));
  const app = createLiveServer({
    dbPath: join(temp, "live.sqlite"),
    mediaDirectory: join(temp, "media"),
    gemini,
  });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  t.after(async () => {
    await app.close();
    await rm(temp, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const creator = createUser(app.db, {
    role: "creator",
    displayName: "Test creator",
    budgetPoints: 250,
  });
  const outsider = createUser(app.db, {
    role: "creator",
    displayName: "Other creator",
    budgetPoints: 50,
  });
  const tester = createUser(app.db, {
    role: "tester",
    displayName: "Test participant",
  });
  const second = createUser(app.db, {
    role: "tester",
    displayName: "Second participant",
  });
  const third = createUser(app.db, {
    role: "tester",
    displayName: "Third participant",
  });
  async function raw(path, user, method = "GET", data, headers = {}) {
    const input =
      data !== undefined && !Buffer.isBuffer(data)
        ? JSON.stringify(data)
        : data;
    return fetch(`${url}/api/live${path}`, {
      method,
      body: input,
      headers: {
        ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
        ...(typeof input === "string"
          ? { "Content-Type": "application/json" }
          : {}),
        ...headers,
      },
    });
  }
  async function request(path, user, method, data, status = 200, headers) {
    const response = await raw(path, user, method, data, headers);
    const envelope = await response.json();
    assert.equal(response.status, status, JSON.stringify(envelope));
    assert.equal(envelope.mode, "live");
    return response.ok ? envelope.data : envelope.error;
  }
  async function upload() {
    const path = join(temp, "source.mp4");
    const clip = await makePilotClip(path, 0);
    const asset = await request(
      "/assets",
      creator,
      "POST",
      await readFile(path),
      201,
      {
        "Content-Type": "video/mp4",
        "X-Content-Authorized": "true",
        "X-Asset-Name": encodeURIComponent(clip.name),
      },
    );
    return { asset, clip };
  }
  async function experiment(overrides = {}) {
    const { asset, clip } = await upload();
    const { bounty = {}, ...experimentFields } = overrides;
    const draft = await request(
      "/experiments",
      creator,
      "POST",
      {
        title: "Test the opening",
        assetId: asset.id,
        instructions: "Watch the clip and describe the opening.",
        materialTranscript: clip.transcript,
        questionnaire: [
          {
            id: "opening",
            prompt: "What happens at the opening?",
            type: "text",
          },
          { id: "rating", prompt: "Rate the introduction.", type: "rating" },
        ],
        bounty: {
          title: "Opening hook",
          description: "Review this short original video.",
          instructions: "Describe the opening.",
          eligibility: "Invited volunteers",
          estimatedMinutes: 2,
          pointsPerReview: 50,
          maxParticipants: 2,
          deadline: new Date(Date.now() + 3600_000).toISOString(),
          approvalRequirements: "Answer all required questions.",
          ...bounty,
        },
        ...experimentFields,
      },
      201,
    );
    return { draft, asset };
  }
  async function participant() {
    const { draft, asset } = await experiment();
    const published = await request(
      `/experiments/${draft.id}/publish`,
      creator,
      "POST",
    );
    await request("/invitations/accept", tester, "POST", {
      token: published.invitationToken,
    });
    const assignment = await request(
      `/bounties/${draft.bounty.id}/claim`,
      tester,
      "POST",
      { eligibilityConfirmed: true },
    );
    const review = await request(
      `/assignments/${assignment.id}/reviews`,
      tester,
      "POST",
      { answers },
      201,
    );
    return { draft, asset, assignment, review };
  }
  async function poll(job, user = creator) {
    const deadline = Date.now() + 140_000;
    while (
      ["queued", "running"].includes(job.status) &&
      Date.now() < deadline
    ) {
      await sleep(400);
      job = await request(`/jobs/${job.id}`, user);
    }
    assert.ok(
      ["succeeded", "failed"].includes(job.status),
      JSON.stringify(job),
    );
    return job;
  }
  return {
    app,
    url,
    creator,
    outsider,
    tester,
    second,
    third,
    request,
    raw,
    upload,
    experiment,
    participant,
    poll,
  };
}

test("experiment reservation, ownership, private invitation and concurrent slot claims", async (t) => {
  const s = await setup(t);
  const { draft, asset } = await s.experiment();
  assert.equal(draft.bounty.status, "draft");
  assert.equal((await s.request("/experiments", s.creator)).length, 1);
  assert.equal((await s.request("/experiments", s.outsider)).length, 0);
  assert.equal(
    (await s.request("/experiments", s.tester, "GET", undefined, 403)).code,
    "FORBIDDEN",
  );
  const path = `/experiments/${draft.id}/publish`;
  assert.equal(
    (await s.request(path, s.outsider, "POST", undefined, 404)).code,
    "NOT_FOUND",
  );
  const published = await s.request(path, s.creator, "POST");
  assert.equal(
    published.invitationToken,
    (await s.request(path, s.creator, "POST")).invitationToken,
  );
  assert.equal(
    (
      await s.request(
        published.invitationPath.replace("/api/live", ""),
        s.tester,
      )
    ).id,
    draft.bounty.id,
  );
  assert.equal((await s.request("/wallet", s.creator)).availablePoints, 150);
  assert.equal((await s.request("/bounties", s.tester)).length, 0);
  assert.equal(
    (
      await s.request(
        `/assets/${asset.id}/access`,
        s.tester,
        "GET",
        undefined,
        404,
      )
    ).code,
    "NOT_FOUND",
  );
  const claimPath = `/bounties/${draft.bounty.id}/claim`;
  const claim = { eligibilityConfirmed: true };
  await s.request(claimPath, s.tester, "POST", claim, 404);
  await Promise.all(
    [s.tester, s.second, s.third].map((user) =>
      s.request("/invitations/accept", user, "POST", {
        token: published.invitationToken,
      }),
    ),
  );
  const claims = await Promise.all(
    [s.tester, s.second, s.third].map((user) =>
      s.raw(claimPath, user, "POST", claim),
    ),
  );
  assert.deepEqual(
    claims.map((result) => result.status).sort(),
    [200, 200, 409],
  );
  const index = claims.findIndex((result) => result.ok);
  const winner = [s.tester, s.second, s.third][index];
  const assigned = (await claims[index].json()).data;
  assert.equal(
    (await s.request(claimPath, winner, "POST", claim)).id,
    assigned.id,
  );
  const access = await s.request(`/assets/${asset.id}/access`, winner);
  const media = await fetch(s.url + access.path, {
    headers: { Range: "bytes=0-63" },
  });
  assert.equal(media.status, 206);
  assert.equal((await media.arrayBuffer()).byteLength, 64);
});

test("consented playback produces coverage, rejects conflicts, and can be withdrawn", async (t) => {
  const s = await setup(t);
  const { draft } = await s.experiment({
    bounty: { visibility: "marketplace" },
  });
  await s.request(`/experiments/${draft.id}/publish`, s.creator, "POST");
  const { id } = await s.request(
    `/bounties/${draft.bounty.id}/claim`,
    s.tester,
    "POST",
    { eligibilityConfirmed: true },
  );
  const base = `/assignments/${id}`;
  const play = { eventId: "one", type: "play", positionSeconds: 0 };
  await s.request(`${base}/events`, s.tester, "POST", play, 409);
  await s.request(`${base}/consent`, s.tester, "PUT", { consent: true });
  await s.request(`${base}/events`, s.tester, "POST", play);
  await sleep(550);
  await s.request(`${base}/events`, s.tester, "POST", {
    eventId: "two",
    type: "progress",
    positionSeconds: 0.5,
  });
  assert.equal(
    (await s.request(`${base}/events`, s.tester, "POST", play)).duplicate,
    true,
  );
  await s.request(
    `${base}/events`,
    s.tester,
    "POST",
    { ...play, positionSeconds: 0.4 },
    409,
  );
  await s.request(`${base}/events`, s.tester, "POST", {
    eventId: "three",
    type: "seek",
    positionSeconds: 9,
  });
  const path = `/experiments/${draft.id}/results`;
  const { retention } = await s.request(path, s.creator);
  assert.equal(retention.sampleSize, 1);
  assert.equal(retention.points[0].viewers, 1);
  assert.equal(retention.points.at(-1).viewers, 0);
  await s.request(`${base}/consent`, s.tester, "PUT", { consent: false });
  assert.equal((await s.request(path, s.creator)).retention.sampleSize, 0);
});

test("claim to clarification, revision, exactly-once points and voucher redemption", async (t) => {
  const s = await setup(t);
  const { draft, assignment, review } = await s.participant();
  const path = `/reviews/${review.id}`;
  const submit = `/assignments/${assignment.id}/reviews`;
  await s.request(path, s.second, "GET", undefined, 404);
  await s.request(
    `${path}/decision`,
    s.tester,
    "POST",
    { decision: "approve", reason: "good", expectedRevision: 1 },
    403,
  );
  await s.request(submit, s.tester, "POST", { answers }, 409);
  await s.request(`${path}/decision`, s.creator, "POST", {
    decision: "clarify",
    reason: "Add the second transition.",
    expectedRevision: 1,
  });
  const revision = await s.request(
    submit,
    s.tester,
    "POST",
    {
      expectedRevision: 1,
      answers: [
        {
          ...answers[0],
          value: feedback + " The orange square takes over at six seconds.",
        },
        answers[1],
      ],
    },
    201,
  );
  assert.equal(revision.revision, 2);
  await s.request(
    `${path}/decision`,
    s.creator,
    "POST",
    { decision: "approve", reason: "stale", expectedRevision: 1 },
    409,
  );
  const approve = {
    decision: "approve",
    reason: "Specific critical feedback.",
    expectedRevision: 2,
  };
  const approvals = await Promise.all(
    Array.from({ length: 3 }, () =>
      s.request(`${path}/decision`, s.creator, "POST", approve),
    ),
  );
  assert.ok(
    approvals.every(
      (item) => item.awardedPoints === 50 && item.status === "rewarded",
    ),
  );
  assert.equal((await s.request("/wallet", s.tester)).transactions.length, 1);
  assert.equal((await s.request("/wallet", s.creator)).reservedPoints, 50);
  const results = await s.request(
    `/experiments/${draft.id}/results`,
    s.creator,
  );
  assert.equal(results.approved, 1);
  assert.equal(results.questions[1].averageRating, 3);
  const redeem = "/rewards/demo-screening/redeem";
  const receipts = await Promise.all(
    Array.from({ length: 3 }, () =>
      s.request(redeem, s.tester, "POST", undefined, 201, {
        "Idempotency-Key": "screening-test-key",
      }),
    ),
  );
  assert.equal(new Set(receipts.map((item) => item.voucherCode)).size, 1);
  assert.equal((await s.request("/wallet", s.tester)).availablePoints, 10);
  assert.equal((await s.request("/redemptions", s.tester)).length, 1);
  assert.equal(
    (
      await s.request(redeem, s.tester, "POST", undefined, 409, {
        "Idempotency-Key": "different-key",
      })
    ).code,
    "INSUFFICIENT_POINTS",
  );
});

test("invalid media, absent Gemini configuration, and explicit provider failures", async (t) => {
  const s = await setup(t, {
    ready: () => true,
    ensureConfigured() {},
    model: "test-primary",
    fastModel: "test-fast",
    async hitlab() {
      throw new LiveError(
        429,
        "GEMINI_RATE_LIMITED",
        "Gemini rate limited the request. Retry later.",
      );
    },
  });
  const malformed = await s.request(
    "/assets",
    s.creator,
    "POST",
    Buffer.from("not video"),
    422,
    {
      "Content-Type": "video/mp4",
      "X-Content-Authorized": "true",
    },
  );
  assert.equal(malformed.code, "INVALID_MEDIA");
  assert.equal(
    (
      await s.request(
        "/hitlab/analyze",
        s.creator,
        "POST",
        { youtubeUrl: "https://example.com/v.mp4" },
        422,
      )
    ).code,
    "UNSUPPORTED_VIDEO_LINK",
  );
  const { asset } = await s.upload();
  const queued = await s.request(
    "/hitlab/analyze",
    s.creator,
    "POST",
    { assetId: asset.id },
    202,
  );
  const failed = await s.poll(queued);
  assert.equal(failed.status, "failed");
  assert.equal(failed.output, null);
  assert.equal(failed.error.code, "GEMINI_RATE_LIMITED");
  const offline = await setup(t);
  assert.equal((await offline.request("/health")).gemini, "unconfigured");
  assert.equal(
    (
      await offline.request(
        "/creators/analyze",
        offline.creator,
        "POST",
        { subject: "Example" },
        503,
      )
    ).code,
    "GEMINI_UNCONFIGURED",
  );
});

test("deterministic Gemini-assisted approval requires valid rules and refuses duplicate candidates", async (t) => {
  const s = await setup(t, {
    ready: () => true,
    ensureConfigured() {},
    model: "test-primary",
    fastModel: "test-fast",
    async assess() {
      return {
        result: assessment,
        provenance: "live",
        grounding: "not_requested",
        models: ["test-fast"],
        sources: [],
        generatedAt: new Date().toISOString(),
      };
    },
  });
  const { draft } = await s.experiment({
    bounty: {
      visibility: "marketplace",
      minimumPlaybackPercent: 1,
      approval: "gemini_assisted",
    },
  });
  await s.request(`/experiments/${draft.id}/publish`, s.creator, "POST");
  for (const [index, user] of [s.tester, s.second].entries()) {
    const assignment = await s.request(
      `/bounties/${draft.bounty.id}/claim`,
      user,
      "POST",
      { eligibilityConfirmed: true },
    );
    const path = `/assignments/${assignment.id}`;
    await s.request(`${path}/consent`, user, "PUT", { consent: true });
    await s.request(`${path}/events`, user, "POST", {
      eventId: "a",
      type: "play",
      positionSeconds: 0,
    });
    await sleep(350);
    await s.request(`${path}/events`, user, "POST", {
      eventId: "b",
      type: "progress",
      positionSeconds: 0.3,
    });
    const review = await s.request(
      `${path}/reviews`,
      user,
      "POST",
      { answers },
      201,
    );
    await s.poll(
      await s.request(
        `/reviews/${review.id}/assess`,
        user,
        "POST",
        undefined,
        202,
      ),
      user,
    );
    const result = await s.request(`/reviews/${review.id}`, user);
    assert.equal(result.status, index ? "under_review" : "rewarded");
    assert.equal(
      (await s.request("/wallet", user)).availablePoints,
      index ? 0 : 50,
    );
  }
});

test("published OpenAPI is reproducible and includes the live adapter paths", async () => {
  const contract = JSON.parse(
    await readFile(
      new URL("../docs/openapi.live.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(contract, openApi());
  assert.equal(contract.paths["/hitlab/analyze"].post["x-role"], "creator");
  for (const name of ["creator", "hitlab", "pulse"]) {
    const operation = contract.paths[`/studio/${name}`].post;
    assert.equal(operation["x-role"], "creator");
    assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
    const result = operation.responses["200"].content["application/json"].schema.properties.data;
    assert.ok(result.required.includes("meta"));
    assert.ok(result.properties.meta.required.includes("provider"));
    assert.ok(result.properties.meta.required.includes("model"));
  }
  assert.equal(
    contract.paths["/reviews/{id}/assess"].post.responses["202"].description,
    "Success",
  );
});

test(
  "actual Gemini inference assesses a submitted critical review and analyzes supplied reactions",
  { skip: !live, timeout: 150_000 },
  async (t) => {
    const s = await setup(t, new Gemini());
    const { review } = await s.participant();
    const job = await s.poll(
      await s.request(
        `/reviews/${review.id}/assess`,
        s.tester,
        "POST",
        undefined,
        202,
      ),
      s.tester,
    );
    assert.equal(job.status, "succeeded", JSON.stringify(job.error));
    assert.equal(job.output.provenance, "live");
    assert.ok(job.output.result.evidence.length);
    assert.equal(
      (await s.request(`/reviews/${review.id}`, s.creator)).status,
      "under_review",
    );
    const result = await s.poll(
      await s.request(
        "/content/analyze",
        s.creator,
        "POST",
        {
          title: "Signal Garden pilot",
          comments: [
            { id: "c1", text: "The mint opening was clear." },
            {
              id: "c2",
              text: "The rectangle is clear but the move to orange was slow.",
            },
            { id: "c3", text: "The second scene took too long." },
          ],
        },
        202,
      ),
    );
    assert.equal(result.status, "succeeded", JSON.stringify(result.error));
    assert.equal(result.output.grounding, "supplied_data");
    const creator = await s.poll(
      await s.request(
        "/creators/analyze",
        s.creator,
        "POST",
        {
          subject: "Signal Garden, the private HitLab sample",
          suppliedSources: [
            {
              url: "https://example.com/signal-garden",
              title: "Test-only press notes",
              excerpt:
                "Signal Garden is an original abstract-video research project. Two ten-second motion studies use contrasting opening speeds. No audience figures have been collected.",
            },
          ],
        },
        202,
      ),
    );
    assert.equal(creator.status, "succeeded", JSON.stringify(creator.error));
    assert.ok(
      creator.output.sources.some((source) => source.origin === "supplied"),
    );
    assert.equal(creator.output.result.historicalPerformance.length, 0);
  },
);

test(
  "actual authorized video upload, Gemini video analysis and cached provenance",
  { skip: !live, timeout: 150_000 },
  async (t) => {
    const s = await setup(t, new Gemini());
    const { asset } = await s.upload();
    const input = { assetId: asset.id, marketResearch: true };
    const result = await s.poll(
      await s.request("/hitlab/analyze", s.creator, "POST", input, 202),
    );
    assert.equal(result.status, "succeeded", JSON.stringify(result.error));
    assert.equal(result.output.provenance, "live");
    assert.ok(
      result.output.result.insights.some(
        (insight) => insight.startSeconds !== null,
      ),
    );
    if (result.output.grounding === "google_search")
      assert.ok(result.output.sources.length);
    else if (result.output.groundingError)
      t.diagnostic(`Market research: ${result.output.groundingError.code}`);
    const cached = await s.request(
      "/hitlab/analyze",
      s.creator,
      "POST",
      input,
      202,
    );
    assert.equal(cached.output.provenance, "cached_live");
    assert.equal(cached.output.generatedAt, result.output.generatedAt);
  },
);

test(
  "actual Google Search Grounding reports sources or account quota",
  { skip: !live, timeout: 150_000 },
  async (t) => {
    const s = await setup(t, new Gemini());
    const result = await s.poll(
      await s.request(
        "/creators/analyze",
        s.creator,
        "POST",
        {
          subject: "Marques Brownlee (MKBHD)",
          channels: ["https://www.youtube.com/@mkbhd"],
        },
        202,
      ),
    );
    if (result.error?.code === "GEMINI_RATE_LIMITED") {
      assert.equal(result.output, null);
      t.skip("Gemini account quota blocked Google Search Grounding.");
      return;
    }
    assert.equal(result.status, "succeeded", JSON.stringify(result.error));
    assert.equal(result.output.grounding, "google_search");
    assert.ok(result.output.sources.length);
  },
);
