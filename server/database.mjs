import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";

export const newId = randomUUID;
export const secret = () => randomBytes(32).toString("base64url");
export const hash = value => createHash("sha256").update(value).digest("hex");
export const now = () => new Date().toISOString();
export const decode = (value, fallback = null) => value == null ? fallback : JSON.parse(value);

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, display_name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('creator','tester')),
  token_hash TEXT NOT NULL UNIQUE, seeded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS creators (
  user_id TEXT PRIMARY KEY REFERENCES users, budget INTEGER NOT NULL CHECK(budget >= 0),
  awarded INTEGER NOT NULL DEFAULT 0 CHECK(awarded >= 0)
);
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES creators, name TEXT NOT NULL, path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, duration_seconds REAL NOT NULL, seeded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users, kind TEXT NOT NULL, state TEXT NOT NULL,
  input TEXT NOT NULL, cache_key TEXT, output TEXT, error TEXT, lease_until TEXT, lease_token TEXT, review_id TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(state, created_at);
CREATE INDEX IF NOT EXISTS jobs_cache ON jobs(owner_id, cache_key, state, updated_at);
CREATE TABLE IF NOT EXISTS experiments (
  id TEXT PRIMARY KEY, creator_id TEXT NOT NULL REFERENCES creators, asset_id TEXT NOT NULL REFERENCES assets,
  title TEXT NOT NULL, instructions TEXT NOT NULL, questionnaire TEXT NOT NULL, transcript TEXT,
  analysis_job_id TEXT REFERENCES jobs, seeded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bounties (
  id TEXT PRIMARY KEY, experiment_id TEXT NOT NULL UNIQUE REFERENCES experiments, config TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'draft', deadline TEXT NOT NULL, max_participants INTEGER NOT NULL CHECK(max_participants > 0),
  points INTEGER NOT NULL CHECK(points > 0), reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved >= 0),
  claimed_count INTEGER NOT NULL DEFAULT 0 CHECK(claimed_count >= 0 AND claimed_count <= max_participants),
  invitation_hash TEXT UNIQUE, invitation_token TEXT
);
CREATE TABLE IF NOT EXISTS invitations (
  bounty_id TEXT NOT NULL REFERENCES bounties, tester_id TEXT NOT NULL REFERENCES users,
  PRIMARY KEY(bounty_id, tester_id)
);
CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY, bounty_id TEXT NOT NULL REFERENCES bounties, tester_id TEXT NOT NULL REFERENCES users,
  state TEXT NOT NULL DEFAULT 'claimed', consented INTEGER NOT NULL DEFAULT 0, claimed_at TEXT NOT NULL,
  UNIQUE(bounty_id, tester_id)
);
CREATE TABLE IF NOT EXISTS playback_events (
  sequence INTEGER PRIMARY KEY, assignment_id TEXT NOT NULL REFERENCES assignments, event_id TEXT NOT NULL,
  kind TEXT NOT NULL, position REAL NOT NULL, received_at TEXT NOT NULL, interval_start REAL, interval_end REAL,
  UNIQUE(assignment_id, event_id)
);
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY, assignment_id TEXT NOT NULL UNIQUE REFERENCES assignments,
  revision INTEGER NOT NULL, submitted_at TEXT NOT NULL, awarded_points INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS review_revisions (
  review_id TEXT NOT NULL REFERENCES reviews, revision INTEGER NOT NULL, answers TEXT NOT NULL, fingerprint TEXT NOT NULL,
  assessment TEXT, PRIMARY KEY(review_id, revision)
);
CREATE INDEX IF NOT EXISTS reviews_fingerprint ON review_revisions(fingerprint);
CREATE TABLE IF NOT EXISTS review_history (
  sequence INTEGER PRIMARY KEY, review_id TEXT NOT NULL REFERENCES reviews, revision INTEGER NOT NULL,
  action TEXT NOT NULL, actor TEXT NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rewards (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, points INTEGER NOT NULL CHECK(points > 0)
);
CREATE TABLE IF NOT EXISTS redemptions (
  id TEXT PRIMARY KEY, tester_id TEXT NOT NULL REFERENCES users, reward_id TEXT NOT NULL REFERENCES rewards,
  points INTEGER NOT NULL, idempotency_key TEXT NOT NULL, voucher TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
  UNIQUE(tester_id, idempotency_key)
);
CREATE TABLE IF NOT EXISTS points_transactions (
  id TEXT PRIMARY KEY, tester_id TEXT NOT NULL REFERENCES users, kind TEXT NOT NULL,
  reference_id TEXT NOT NULL, points INTEGER NOT NULL CHECK(points != 0), created_at TEXT NOT NULL,
  UNIQUE(kind, reference_id)
);
CREATE INDEX IF NOT EXISTS points_tester ON points_transactions(tester_id, created_at);
CREATE TABLE IF NOT EXISTS live_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

export function openDatabase(path = process.env.LIVE_DB_PATH || "var/live/hitlab.sqlite") {
  if (path !== ":memory:") {
    path = resolve(path);
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  }
  const database = new DatabaseSync(path);
  database.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;");
  database.exec(schema);
  return {
    one(sql, ...params) { return database.prepare(sql).get(...params); },
    all(sql, ...params) { return database.prepare(sql).all(...params); },
    run(sql, ...params) { return database.prepare(sql).run(...params); },
    transaction(work) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const result = work();
        database.exec("COMMIT");
        return result;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    close() { database.close(); },
  };
}

export function createUser(db, { displayName, role, budgetPoints = 0, seeded = false }) {
  const id = newId();
  const token = secret();
  db.transaction(() => {
    db.run("INSERT INTO users VALUES (?, ?, ?, ?, ?)", id, displayName, role, hash(token), Number(seeded));
    if (role === "creator") db.run("INSERT INTO creators(user_id, budget) VALUES (?, ?)", id, budgetPoints);
  });
  return { id, displayName, role, seeded, token };
}

export function rotateUserToken(db, id) {
  const token = secret();
  const user = db.one("UPDATE users SET token_hash = ? WHERE id = ? RETURNING id, display_name, role, seeded", hash(token), id);
  return user && { id, displayName: user.display_name, role: user.role, seeded: Boolean(user.seeded), token };
}

export function identify(db, token) {
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null;
  const row = db.one("SELECT id, display_name, role, seeded FROM users WHERE token_hash = ?", hash(token));
  return row && { id: row.id, displayName: row.display_name, role: row.role, seeded: Boolean(row.seeded) };
}

export function seedRewards(db) {
  db.run("INSERT OR IGNORE INTO rewards VALUES (?, ?, ?, ?)", "demo-screening", "Demo screening pass", "A sample voucher for a HitLab pilot screening.", 40);
  db.run("INSERT OR IGNORE INTO rewards VALUES (?, ?, ?, ?)", "demo-lab-credit", "Demo research lab voucher", "A sample HitLab research voucher.", 100);
}
