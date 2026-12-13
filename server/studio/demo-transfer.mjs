// Moves saved Studio analyses (and their authorized media) between local
// databases without repeating inference. No credentials or databases leave
// the machine: the bundle is a folder of JSON + media under var/ (gitignored).
//
//   export: node server/studio/demo-transfer.mjs export --db <source.sqlite> --media <source media dir>
//           --jobs <jobId,jobId> [--out var/demo-transfer]
//   import: node server/studio/demo-transfer.mjs import --bundle var/demo-transfer --user <creator user id>
//           [--db <target.sqlite>] [--media <target media dir>]   (defaults: LIVE_DB_PATH / LIVE_MEDIA_DIR)
//
// Import re-owns everything to the given creator, resolves the talent through
// PublicData.connect (same as the app), keeps the original generation times
// (so the UI still says "previously generated") and is idempotent.
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { newId, openDatabase } from "../database.mjs";
import { PublicData } from "../data/index.mjs";

const args = Object.fromEntries(
  process.argv
    .slice(3)
    .reduce(
      (a, v, i, all) =>
        v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]]] : a,
      [],
    ),
);
const sha = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
const fail = (m) => {
  console.error(m);
  process.exit(1);
};

function exportBundle() {
  const db = openDatabase(args.db);
  const mediaDir = resolve(
    args.media ?? process.env.LIVE_MEDIA_DIR ?? "var/live/media",
  );
  const out = resolve(args.out ?? "var/demo-transfer");
  mkdirSync(join(out, "media"), { recursive: true, mode: 0o700 });
  const items = (args.jobs ?? "")
    .split(",")
    .filter(Boolean)
    .map((id) => {
      const job = db.one(
        "SELECT * FROM jobs WHERE id = ? AND kind = 'hitlab' AND state = 'succeeded'",
        id,
      );
      if (!job) fail(`Job ${id} is not a succeeded Studio analysis.`);
      const input = JSON.parse(job.input);
      const channels = input.talentId
        ? db.all(
            "SELECT platform, handle, url FROM public_accounts WHERE talent_id = ?",
            input.talentId,
          )
        : [];
      if (!channels.length)
        fail(`Job ${id} has no talent channels to re-resolve.`);
      let asset = null;
      if (input.assetId) {
        const row = db.one("SELECT * FROM assets WHERE id = ?", input.assetId);
        if (!row) fail(`Asset ${input.assetId} is missing.`);
        const file = existsSync(row.path)
          ? row.path
          : join(mediaDir, basename(row.path));
        if (!existsSync(file))
          fail(`Media file for asset ${row.id} is missing.`);
        const name = `${row.id}${extname(file)}`;
        copyFileSync(file, join(out, "media", name));
        asset = {
          id: row.id,
          name: row.name,
          file: name,
          sha256: sha(file),
          mimeType: row.mime_type,
          sizeBytes: row.size_bytes,
          durationSeconds: row.duration_seconds,
        };
      }
      return {
        jobId: job.id,
        createdAt: job.created_at,
        updatedAt: job.updated_at,
        input,
        output: JSON.parse(job.output),
        channels,
        asset,
      };
    });
  if (!items.length) fail("Pass --jobs <id,id>.");
  writeFileSync(
    join(out, "bundle.json"),
    JSON.stringify(
      { version: 1, exportedAt: new Date().toISOString(), items },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log(`Exported ${items.length} analysis(es) to ${out}`);
}

function importBundle() {
  const dir = resolve(args.bundle ?? "var/demo-transfer");
  const bundle = JSON.parse(readFileSync(join(dir, "bundle.json"), "utf8"));
  const db = openDatabase(args.db);
  const mediaDir = resolve(
    args.media ?? process.env.LIVE_MEDIA_DIR ?? "var/live/media",
  );
  mkdirSync(mediaDir, { recursive: true, mode: 0o700 });
  const user = db.one(
    "SELECT u.id, u.role FROM users u JOIN creators c ON c.user_id = u.id WHERE u.id = ?",
    args.user ?? "",
  );
  if (!user || user.role !== "creator")
    fail(
      "Pass --user <id> of an existing creator account in the target database.",
    );
  const data = new PublicData(db, process.env);
  let imported = 0;
  for (const item of bundle.items) {
    const done = db.one(
      "SELECT id FROM jobs WHERE owner_id = ? AND kind = 'hitlab' AND json_extract(input, '$.importedFrom') = ?",
      user.id,
      item.jobId,
    );
    if (done) {
      console.log(`Skip ${item.jobId}: already imported as ${done.id}`);
      continue;
    }
    const talentId = data.connect(user, item.channels);
    const input = { ...item.input, talentId, importedFrom: item.jobId };
    db.transaction(() => {
      if (item.asset) {
        const src = join(dir, "media", item.asset.file);
        if (sha(src) !== item.asset.sha256)
          fail(`Media checksum mismatch for ${item.asset.file}.`);
        const assetId = newId();
        const path = join(mediaDir, assetId + extname(item.asset.file));
        copyFileSync(src, path);
        db.run(
          "INSERT INTO assets(id, owner_id, name, path, mime_type, size_bytes, duration_seconds, seeded) VALUES (?, ?, ?, ?, ?, ?, ?, 0)",
          assetId,
          user.id,
          item.asset.name,
          path,
          item.asset.mimeType,
          item.asset.sizeBytes,
          item.asset.durationSeconds,
        );
        input.assetId = assetId;
      }
      // No cache key: an import never short-circuits a new upload's analysis.
      db.run(
        "INSERT INTO jobs(id, owner_id, kind, state, input, cache_key, output, created_at, updated_at) VALUES (?, ?, 'hitlab', 'succeeded', ?, NULL, ?, ?, ?)",
        newId(),
        user.id,
        JSON.stringify(input),
        JSON.stringify(item.output),
        item.createdAt,
        item.updatedAt,
      );
    });
    imported++;
  }
  console.log(`Imported ${imported} analysis(es) for creator ${user.id}.`);
}

const action = process.argv[2];
if (action === "export") exportBundle();
else if (action === "import") importBundle();
else fail("Usage: demo-transfer.mjs export|import (see header).");
