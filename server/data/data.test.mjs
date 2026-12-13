import test from "node:test";
import assert from "node:assert/strict";
import { openDatabase, createUser } from "../database.mjs";
import { PublicData } from "./index.mjs";

const channelId = "UCiJEzFjpYeRwouIX-pms7sA";
const channel = {
  id: channelId,
  snippet: { title: "Official creator" },
  statistics: { subscriberCount: "0", viewCount: "900", videoCount: "2" },
  contentDetails: { relatedPlaylists: { uploads: "UUfixture" } },
};
const video = (id) => ({
  id,
  snippet: {
    title: id,
    channelId,
    publishedAt: new Date().toISOString(),
    thumbnails: {
      default: { url: "https://i.ytimg.com/vi/" + id + "/default.jpg" },
    },
  },
  contentDetails: { duration: "PT20S" },
  statistics: { viewCount: "0", commentCount: "0" },
});
test("official retrieval paginates, batches, caches, retains nulls and preserves data on refresh failure", async () => {
  const db = openDatabase(":memory:");
  let calls = 0,
    fail = false;
  const transport = async (input) => {
    calls++;
    const url = new URL(input);
    if (fail)
      return Response.json(
        { error: { errors: [{ reason: "quotaExceeded" }] } },
        { status: 403 },
      );
    if (url.pathname.endsWith("/channels"))
      return Response.json({ items: [channel] });
    if (url.pathname.endsWith("/playlistItems"))
      return Response.json(
        url.searchParams.has("pageToken")
          ? {
              items: [
                {
                  contentDetails: {
                    videoId: "secondvideo",
                    videoPublishedAt: new Date().toISOString(),
                  },
                },
              ],
            }
          : {
              items: [
                {
                  contentDetails: {
                    videoId: "firstvideo1",
                    videoPublishedAt: new Date().toISOString(),
                  },
                },
              ],
              nextPageToken: "page-two",
            },
      );
    return Response.json({
      items: url.searchParams.get("id").split(",").map(video),
    });
  };
  const service = new PublicData(
    db,
    {
      YOUTUBE_API_KEY: "local-test-key",
      YOUTUBE_PAGES_PER_SYNC: "1",
      ARTIST_ROSTER_PATH: "/tmp/buzz-no-roster.json",
    },
    transport,
  );
  const user = createUser(db, { displayName: "Test", role: "creator" });
  const id = service.connect(user, [
    {
      platform: "youtube",
      handle: channelId,
      url: "https://www.youtube.com/channel/" + channelId,
    },
  ]);
  const first = await service.retrieve(user, id, { days: null });
  assert.equal(first.posts.length, 1);
  assert.equal(first.sync.complete, false);
  assert.equal(first.posts[0].likes, null);
  assert.equal(first.posts[0].views, 0);
  assert.equal(first.accounts[0].metrics.subscribers, 0);
  assert.equal(first.posts[0].format, "video");
  const second = await service.retrieve(user, id, {
    days: null,
    cursors: first.sync.cursors,
  });
  assert.equal(second.posts.length, 2);
  assert.equal(second.sync.complete, true);
  const before = calls;
  await service.retrieve(user, id, { days: null });
  assert.equal(calls, before, "repeated reads use persistent cache");
  fail = true;
  db.run("DELETE FROM public_api_cache");
  const failed = await service.retrieve(user, id, {
    days: null,
    refresh: true,
  });
  assert.equal(failed.posts.length, 2);
  assert.equal(failed.sync.status, "error");
  assert.equal(failed.sync.lastSuccessAt, second.sync.lastSuccessAt);
  const other = createUser(db, { displayName: "Other", role: "creator" });
  assert.throws(() => service.talent(other, id), /unavailable/);
  const ctx = service.context(user, [
    {
      platform: "youtube",
      handle: channelId,
      url: "https://www.youtube.com/channel/" + channelId,
    },
  ]);
  assert.equal(ctx.talent.id, id);
  assert.equal(ctx.posts.length, 2);
  db.close();
});
test("Global Records import is idempotent and historical snapshots never overwrite fresh official metrics", () => {
  const db = openDatabase(":memory:");
  const service = new PublicData(db, {});
  assert.equal(service.roster.imported, 37);
  const counts = () => db.one("SELECT count(*) AS n FROM public_snapshots").n;
  const before = counts();
  service.importRoster();
  assert.equal(counts(), before);
  assert.equal(db.one("SELECT count(*) AS n FROM public_talents").n, 37);
  const account = db.one(
    "SELECT * FROM public_accounts WHERE platform='youtube' LIMIT 1",
  );
  db.run(
    "UPDATE public_accounts SET payload=? WHERE id=?",
    JSON.stringify({ subscribers: 123, source: "YouTube Data API v3" }),
    account.id,
  );
  service.importRoster();
  assert.equal(
    JSON.parse(
      db.one("SELECT payload FROM public_accounts WHERE id=?", account.id)
        .payload,
    ).subscribers,
    123,
  );
  assert.ok(
    db.one(
      "SELECT count(*) AS n FROM public_content WHERE json_extract(payload,'$.sourceKind')='historical'",
    ).n > 0,
  );
  db.close();
});
