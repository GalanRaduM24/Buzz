import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLiveServer } from "../server/http.mjs";
import { createUser } from "../server/database.mjs";
import { Gemini } from "../server/gemini.mjs";
import { Studio } from "../server/studio/index.mjs";
import { AiRateLimit } from "../server/rate-limit.mjs";

async function setup(t, options = {}) {
  const temp = await mkdtemp(join(tmpdir(), "buzz-security-"));
  const studio = new Studio({});
  let calls = 0;
  studio.creator = async ({ owner }) => {
    calls++;
    return {
      meta: { generatedAt: new Date().toISOString() },
      privateAccount: owner,
    };
  };
  studio.hitlab = studio.pulse = async () => {
    calls++;
    return { ok: true };
  };
  const app = createLiveServer({
    dbPath: join(temp, "test.sqlite"),
    mediaDirectory: join(temp, "media"),
    gemini: new Gemini({}),
    studio,
    ...options,
  });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  t.after(async () => {
    await app.close();
    await rm(temp, { recursive: true, force: true });
  });
  const manager = createUser(app.db, {
    role: "creator",
    displayName: "Manager",
    budgetPoints: 100,
  });
  const other = createUser(app.db, {
    role: "creator",
    displayName: "Other",
    budgetPoints: 100,
  });
  const tester = createUser(app.db, { role: "tester", displayName: "Tester" });
  async function request(path, user, body, headers = {}) {
    const res = await fetch(
      `http://127.0.0.1:${app.server.address().port}/api/live${path}`,
      {
        method: body === undefined ? "GET" : "POST",
        headers: {
          ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
          "Content-Type": "application/json",
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    return { status: res.status, data: await res.json(), headers: res.headers };
  }
  return { app, manager, other, tester, request, calls: () => calls };
}
const channels = [
  {
    platform: "youtube",
    handle: "ANTONIAOfficial",
    url: "https://www.youtube.com/@ANTONIAOfficial",
  },
];

test("paid Studio operations reject anonymous and tester accounts before provider dispatch", async (t) => {
  const s = await setup(t);
  for (const path of [
    "/studio/creator",
    "/studio/hitlab",
    "/studio/pulse",
    "/pulse/scan",
    "/hitlab/analyze",
    "/content/analyze",
    "/creators/analyze",
  ]) {
    assert.equal((await s.request(path, null, {})).status, 401, path);
    assert.equal((await s.request(path, s.tester, {})).status, 403, path);
  }
  assert.equal(s.calls(), 0);
  assert.equal(
    (await s.request("/studio/creator", s.manager, { channels })).status,
    200,
  );
  assert.equal(s.calls(), 1);
});
test("custom-channel Studio context remains scoped to its authenticated creator", async (t) => {
  const s = await setup(t);
  const customChannels = [
    {
      platform: "youtube",
      handle: "unlisted-creator",
      url: "https://www.youtube.com/@unlisted-creator",
    },
  ];
  const manager = await s.request("/studio/creator", s.manager, {
    channels: customChannels,
  });
  const other = await s.request("/studio/creator", s.other, {
    channels: customChannels,
  });
  assert.equal(manager.status, 200);
  assert.equal(manager.data.data.privateAccount, s.manager.id);
  assert.equal(other.status, 200);
  assert.equal(other.data.data.privateAccount, s.other.id);
});
test("AI requests have bounded account windows and Retry-After; CORS and input validation remain enforced", async (t) => {
  const s = await setup(t, { aiRateLimit: { limit: 1 } });
  assert.equal(
    (await s.request("/studio/creator", s.manager, { channels })).status,
    200,
  );
  const limited = await s.request("/studio/creator", s.manager, { channels });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.equal(
    (await s.request("/studio/creator", s.other, { channels })).status,
    200,
  );
  assert.equal(
    (
      await s.request(
        "/studio/creator",
        s.other,
        { channels },
        { Origin: "https://untrusted.invalid" },
      )
    ).status,
    403,
  );
  assert.equal(
    (await s.request("/studio/creator", s.tester, { channels })).status,
    403,
  );
  const s2 = await setup(t);
  assert.equal(
    (await s2.request("/studio/creator", s2.manager, { channels: [] })).status,
    400,
  );
});
test("rate limiter expires windows and never exceeds its account memory bound", () => {
  let time = 0;
  const limit = new AiRateLimit({
    limit: 1,
    maxAccounts: 1,
    windowMs: 1000,
    clock: () => time,
  });
  limit.consume("a");
  assert.throws(
    () => limit.consume("a"),
    (e) => e.status === 429,
  );
  assert.throws(
    () => limit.consume("b"),
    (e) => e.status === 429,
  );
  assert.equal(limit.windows.size, 1);
  time = 1000;
  limit.consume("b");
  assert.equal(limit.windows.size, 1);
});
test("Overview insights remain private even for a shared public roster artist", async (t) => {
  const s = await setup(t);
  const talent = s.app.publicData
    .list(s.manager)
    .find((x) => x.name.toLowerCase() === "antonia");
  assert.ok(talent);
  const input = { channels: talent.channels };
  await s.request("/studio/creator", s.manager, input);
  const own = s.app.publicData.view(s.manager, talent.id, null, null);
  const other = s.app.publicData.view(s.other, talent.id, null, null);
  assert.equal(own.insights.privateAccount, s.manager.id);
  assert.equal(other.insights, null);
  await s.request("/studio/creator", s.other, input);
  assert.equal(
    s.app.publicData.view(s.manager, talent.id, null, null).insights
      .privateAccount,
    s.manager.id,
  );
  assert.equal(
    s.app.publicData.view(s.other, talent.id, null, null).insights
      .privateAccount,
    s.other.id,
  );
});
test("saved Studio histories, jobs and uploaded assets are account and talent scoped", async (t) => {
  const s = await setup(t);
  const talent = s.app.publicData.context(s.manager, channels).talent.id;
  const saved = JSON.parse(
    await readFile(
      new URL("../data/demo-studio-antonia.json", import.meta.url),
    ),
  ).analyses[0].output;
  const job = s.app.jobs.insert(
    s.manager.id,
    "hitlab",
    { talentId: talent, title: "Private" },
    "test",
    "succeeded",
    saved,
  );
  const own = await s.request("/studio/analyses", s.manager, {
    talentChannels: channels,
  });
  assert.equal(own.data.data.analyses[0].jobId, job.id);
  assert.deepEqual(
    (await s.request("/studio/analyses", s.other, { talentChannels: channels }))
      .data.data.analyses,
    [],
  );
  const otherTalent = [
    {
      platform: "youtube",
      handle: "different",
      url: "https://youtube.com/@different",
    },
  ];
  assert.deepEqual(
    (
      await s.request("/studio/analyses", s.manager, {
        talentChannels: otherTalent,
      })
    ).data.data.analyses,
    [],
  );
  assert.equal((await s.request(`/jobs/${job.id}`, s.other)).status, 404);
  const id = "security-test-asset";
  s.app.db.run(
    "INSERT INTO assets VALUES (?,?,?,?,?,?,?,?)",
    id,
    s.manager.id,
    "Private clip",
    "/nonexistent.mp4",
    "video/mp4",
    10,
    1,
    0,
  );
  assert.equal((await s.request(`/assets/${id}/access`, s.other)).status, 404);
  assert.equal(
    (await s.request(`/assets/${id}/access`, s.manager)).status,
    200,
  );
  assert.equal((await s.request(`/media/${id}`)).status, 403);
});
