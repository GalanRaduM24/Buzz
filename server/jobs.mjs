import { decode, hash, newId, now, secret } from "./database.mjs";
import { LiveError, requireCondition as require } from "./errors.mjs";

const CACHE_MS = 6 * 60 * 60 * 1000;
const LEASE_MS = 60_000;
const LIMIT = 2;

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}

function view(row) {
  return {
    id: row.id, kind: row.kind, status: row.state, createdAt: row.created_at,
    updatedAt: row.updated_at, output: decode(row.output), error: decode(row.error),
  };
}

export class Jobs {
  constructor(db, workflow, gemini, studio = null) {
    this.db = db;
    this.workflow = workflow;
    this.gemini = gemini;
    this.studio = studio;
    this.active = new Set();
    this.timer = setInterval(() => this.tick(), 500).unref();
  }

  async close() {
    clearInterval(this.timer);
    await Promise.allSettled(this.active);
  }

  get(user, id) {
    const row = this.db.one("SELECT * FROM jobs WHERE id = ?", id);
    require(row, 404, "NOT_FOUND", "Job was not found or is unavailable to this account.");
    if (row.review_id) this.workflow.reviewRow(user, row.review_id);
    else require(row.owner_id === user.id, 404, "NOT_FOUND", "Job was not found or is unavailable to this account.");
    return view(row);
  }

  checkCapacity(owner) {
    const ownerPending = this.db.one("SELECT COUNT(*) AS count FROM jobs WHERE owner_id = ? AND state IN ('queued','running')", owner).count;
    const globalPending = this.db.one("SELECT COUNT(*) AS count FROM jobs WHERE state IN ('queued','running')").count;
    require(ownerPending < 12 && globalPending < 100, 429, "LIVE_QUEUE_FULL", "The analysis queue is full. Retry after a pending job completes.");
  }

  insert(ownerId, kind, input, cacheKey, state = "queued", result = null, reviewId = null) {
    const at = now();
    return view(this.db.one(`INSERT INTO jobs(id, owner_id, kind, state, input, cache_key, output, review_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`, newId(), ownerId, kind, state,
    JSON.stringify(input), cacheKey, result && JSON.stringify(result), reviewId, at, at));
  }

  enqueue(user, kind, { refresh, ...input }) {
    if (kind === "hitlab" && input.assetId) this.workflow.ownedAsset(user.id, input.assetId);
    if (kind !== "content" || !this.studio?.provider.configured) this.gemini.ensureConfigured();
    const key = hash(JSON.stringify(canonical({ kind, input, model: kind === "content" && this.studio?.provider.configured ? this.studio.provider.model : this.gemini.model, fastModel: this.gemini.fastModel, videoModel: this.gemini.videoModel })));
    return this.db.transaction(() => {
      const inFlight = this.db.one("SELECT * FROM jobs WHERE owner_id = ? AND cache_key = ? AND state IN ('queued','running') LIMIT 1", user.id, key);
      if (inFlight) return view(inFlight);
      if (!refresh) {
        const cutoff = new Date(Date.now() - CACHE_MS).toISOString();
        const cached = this.db.one(`SELECT output FROM jobs WHERE owner_id = ? AND cache_key = ?
          AND state = 'succeeded' AND updated_at > ? AND json_extract(output, '$.provenance') = 'live'
          ORDER BY updated_at DESC LIMIT 1`, user.id, key, cutoff);
        if (cached) return this.insert(user.id, kind, input, key, "succeeded", { ...decode(cached.output), provenance: "cached_live" });
      }
      this.checkCapacity(user.id);
      return this.insert(user.id, kind, input, key);
    });
  }

  assess(user, id) {
    this.gemini.ensureConfigured();
    return this.db.transaction(() => {
      const row = this.workflow.reviewRow(user, id);
      const key = `${id}:${row.revision}`;
      const existing = this.db.one(`SELECT * FROM jobs WHERE review_id = ? AND cache_key = ?
        AND state IN ('queued','running','succeeded') ORDER BY created_at DESC LIMIT 1`, id, key);
      if (existing) return view(existing);
      require(["submitted", "under_review"].includes(row.state), 409, "REVIEW_NOT_ASSESSABLE", "The current review is awaiting a different action.");
      this.checkCapacity(row.tester_id);
      const job = this.insert(row.tester_id, "assessment", { reviewId: id, revision: row.revision }, key, "queued", null, id);
      this.workflow.startAssessment(row);
      return job;
    });
  }

  tick() {
    while (this.active.size < LIMIT) {
      const row = this.db.transaction(() => {
        this.db.run("UPDATE jobs SET state = 'queued', lease_until = NULL, lease_token = NULL WHERE state = 'running' AND lease_until <= ?", now());
        const next = this.db.one("SELECT id FROM jobs WHERE state = 'queued' ORDER BY created_at, rowid LIMIT 1");
        if (!next) return null;
        return this.db.one(`UPDATE jobs SET state = 'running', lease_until = ?, lease_token = ?, updated_at = ?
          WHERE id = ? RETURNING *`, new Date(Date.now() + LEASE_MS).toISOString(), secret(), now(), next.id);
      });
      if (!row) return;
      const task = this.execute(row).catch(() => console.error("Live job finalization failed. Its lease will expire."))
        .finally(() => this.active.delete(task));
      this.active.add(task);
    }
  }

  async execute(row) {
    const heartbeat = setInterval(() => {
      try {
        this.db.run("UPDATE jobs SET lease_until = ? WHERE id = ? AND lease_token = ?",
          new Date(Date.now() + LEASE_MS).toISOString(), row.id, row.lease_token);
      } catch {
        console.error("Live job lease renewal failed.");
      }
    }, LEASE_MS / 4).unref();
    const input = decode(row.input);
    const owner = { id: row.owner_id };
    try {
      let result;
      if (row.kind === "assessment") {
        const review = this.workflow.reviewRow(owner, input.reviewId);
        require(review.revision === input.revision && review.state === "under_review", 409, "ASSESSMENT_SUPERSEDED", "The review changed before assessment.");
        const asset = this.workflow.ownedAsset(review.creator_id, review.asset_id);
        result = await this.gemini.assess(this.workflow.assessmentInput(review), asset);
      } else if (row.kind === "hitlab") {
        const asset = input.assetId && this.workflow.ownedAsset(owner.id, input.assetId);
        result = await this.gemini.hitlab(input, asset);
        if (input.strategy && this.studio) {
          // A failed strategy step keeps the paid Gemini result and says why.
          try {
            const { meta, ...strategy } = await this.studio.strategy({
              observations: result.result, talent: input.talentContext, pulse: input.pulseSignals,
              title: input.title, brief: input.brief, durationSeconds: asset?.duration_seconds,
            });
            const max = asset?.duration_seconds ?? Infinity;
            const clamp = (v) => (v == null || v < 0 || v > max + 0.5 ? null : v);
            for (const x of [...strategy.strengths, ...strategy.weaknesses]) x.startSeconds = clamp(x.startSeconds);
            for (const x of strategy.suggestedEdits) { x.startSeconds = clamp(x.startSeconds); x.endSeconds = clamp(x.endSeconds); }
            strategy.verdict.aiScore = Math.round(Math.max(0, Math.min(100, strategy.verdict.aiScore)));
            result = { ...result, strategy: { ...strategy, meta }, models: [...result.models, meta.model] };
          } catch (error) {
            result = { ...result, strategyError: error instanceof LiveError ? error.message : "The strategy step failed." };
          }
        }
      } else if (row.kind === "content" && this.studio?.provider.configured) {
        result = await this.studio.content(input);
      } else {
        result = await this.gemini[row.kind](input);
      }
      this.db.transaction(() => {
        const updated = this.db.run(`UPDATE jobs SET state = 'succeeded', output = ?, error = NULL,
          lease_until = NULL, lease_token = NULL, updated_at = ? WHERE id = ? AND lease_token = ?`,
        JSON.stringify(result), now(), row.id, row.lease_token);
        if (updated.changes && row.kind === "assessment") {
          const review = this.workflow.reviewRow(owner, input.reviewId);
          if (review.revision === input.revision) this.workflow.applyAssessment(review, result.result);
        }
      });
    } catch (error) {
      const safe = error instanceof LiveError ? error :
        new LiveError(500, "LIVE_JOB_FAILED", "The live job failed. Retry or review the server configuration.");
      this.db.run(`UPDATE jobs SET state = 'failed', error = ?, lease_until = NULL, lease_token = NULL, updated_at = ?
        WHERE id = ? AND lease_token = ?`, JSON.stringify(safe.toJSON()), now(), row.id, row.lease_token);
      if (!(error instanceof LiveError)) console.error("Live job failed while processing provider output or updating storage.");
    } finally {
      clearInterval(heartbeat);
    }
  }
}
