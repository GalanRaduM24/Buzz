import { decode, hash, newId, now, secret, seedRewards } from "./database.mjs";
import { requireCondition as require } from "./errors.mjs";

export const assetView = row => ({
  id: row.id, name: row.name, mimeType: row.mime_type, sizeBytes: row.size_bytes,
  durationSeconds: row.duration_seconds, seeded: Boolean(row.seeded),
});

const missing = (row, label) => {
  require(row, 404, "NOT_FOUND", `${label} was not found or is unavailable to this account.`);
  return row;
};
const finalStates = new Set(["approved", "rewarded", "rejected"]);

const joined = `SELECT b.*, e.creator_id, e.asset_id, e.seeded FROM bounties b
  JOIN experiments e ON e.id = b.experiment_id`;
const assignmentQuery = `SELECT a.*, r.id AS review_id, r.revision, e.creator_id, e.asset_id, e.id AS experiment_id,
  b.config, b.deadline, b.state AS bounty_state FROM assignments a
  JOIN bounties b ON b.id = a.bounty_id JOIN experiments e ON e.id = b.experiment_id
  LEFT JOIN reviews r ON r.assignment_id = a.id`;

function coverage(intervals) {
  const merged = [];
  for (const { interval_start: start, interval_end: end } of intervals) {
    const previous = merged.at(-1);
    if (previous && start <= previous[1]) previous[1] = Math.max(previous[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

export class Workflow {
  constructor(db) {
    this.db = db;
    seedRewards(db);
  }

  ownedAsset(ownerId, id) {
    return missing(this.db.one("SELECT * FROM assets WHERE id = ? AND owner_id = ?", id, ownerId), "Asset");
  }

  createExperiment(user, input, seeded = false) {
    this.ownedAsset(user.id, input.assetId);
    if (input.analysisJobId) {
      const job = this.db.one("SELECT * FROM jobs WHERE id = ? AND owner_id = ? AND kind = 'hitlab' AND state = 'succeeded'", input.analysisJobId, user.id);
      require(job && decode(job.input).assetId === input.assetId, 400, "INVALID_ANALYSIS_JOB", "Choose a successful analysis of this asset.");
    }
    const deadline = new Date(input.bounty.deadline).toISOString();
    require(deadline > now(), 400, "INVALID_DEADLINE", "The bounty deadline must be in the future.");
    const id = newId();
    this.db.transaction(() => {
      this.db.run("INSERT INTO experiments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", id, user.id, input.assetId,
        input.title, input.instructions, JSON.stringify(input.questionnaire), input.materialTranscript ?? null, input.analysisJobId ?? null, Number(seeded));
      this.db.run("INSERT INTO bounties(id, experiment_id, config, deadline, max_participants, points) VALUES (?, ?, ?, ?, ?, ?)",
        newId(), id, JSON.stringify({ ...input.bounty, deadline }), deadline, input.bounty.maxParticipants, input.bounty.pointsPerReview);
    });
    return this.experiment(id);
  }

  experiment(id) {
    const row = missing(this.db.one("SELECT * FROM experiments WHERE id = ?", id), "Experiment");
    const bounty = this.db.one(`${joined} WHERE e.id = ?`, id);
    return {
      id, title: row.title, instructions: row.instructions, asset: assetView(this.ownedAsset(row.creator_id, row.asset_id)),
      bounty: this.bountyView(bounty), questionnaire: decode(row.questionnaire), seeded: Boolean(row.seeded),
    };
  }

  ownedExperiment(user, id) {
    missing(this.db.one("SELECT id FROM experiments WHERE id = ? AND creator_id = ?", id, user.id), "Experiment");
    return this.experiment(id);
  }

  experiments(user) {
    this.expire();
    return this.db.all("SELECT id FROM experiments WHERE creator_id = ? ORDER BY rowid DESC", user.id)
      .map(row => this.experiment(row.id));
  }

  bountyView(row) {
    return {
      ...decode(row.config), id: row.id, experimentId: row.experiment_id,
      remainingSlots: row.state === "closed" ? 0 : row.max_participants - row.claimed_count,
      status: row.state, seeded: Boolean(row.seeded), assignmentId: row.assignment_id ?? null,
    };
  }

  expireInTransaction() {
    this.db.run(`UPDATE bounties AS b SET state = 'closed',
      reserved = (SELECT COUNT(*) FROM assignments a WHERE a.bounty_id = b.id AND a.state IN ('submitted','under_review','needs_clarification')) * b.points
      WHERE b.state = 'published' AND b.deadline <= ?`, now());
  }

  expire() {
    this.db.transaction(() => this.expireInTransaction());
  }

  budget(userId) {
    const row = this.db.one(`SELECT c.budget, c.awarded, COALESCE(SUM(b.reserved), 0) AS reserved
      FROM creators c LEFT JOIN experiments e ON e.creator_id = c.user_id
      LEFT JOIN bounties b ON b.experiment_id = e.id WHERE c.user_id = ? GROUP BY c.user_id`, userId);
    return { role: "creator", budgetPoints: row.budget, reservedPoints: row.reserved,
      awardedPoints: row.awarded, availablePoints: row.budget - row.awarded - row.reserved };
  }

  publish(user, experimentId) {
    return this.db.transaction(() => {
      this.expireInTransaction();
      const row = missing(this.db.one(`${joined} WHERE e.id = ? AND e.creator_id = ?`, experimentId, user.id), "Experiment");
      if (row.state === "published") return this.publishedInvitation(experimentId, row.invitation_token);
      require(row.state === "draft" && row.deadline > now(), 409, "BOUNTY_CLOSED", "The bounty deadline has passed.");
      const required = row.points * row.max_participants;
      require(this.budget(user.id).availablePoints >= required, 409, "INSUFFICIENT_BUDGET", "The project has insufficient points to reserve this bounty.");
      const token = secret();
      this.db.run("UPDATE bounties SET state = 'published', reserved = ?, invitation_hash = ?, invitation_token = ? WHERE id = ?",
        required, hash(token), token, row.id);
      return this.publishedInvitation(experimentId, token);
    });
  }

  publishedInvitation(experimentId, token) {
    return { experiment: this.experiment(experimentId), invitationToken: token, invitationPath: `/api/live/invitations/${token}` };
  }

  invitation(token) {
    return missing(this.db.one(`${joined} WHERE invitation_hash = ? AND b.state = 'published' AND b.deadline > ?`, hash(token), now()), "Invitation");
  }

  acceptInvitation(user, token) {
    return this.db.transaction(() => {
      this.expireInTransaction();
      const bounty = this.invitation(token);
      this.db.run("INSERT OR IGNORE INTO invitations VALUES (?, ?)", bounty.id, user.id);
      return this.bountyView(bounty);
    });
  }

  bounties(user) {
    this.expire();
    return this.db.all(`SELECT b.*, e.seeded, a.id AS assignment_id FROM bounties b
      JOIN experiments e ON e.id = b.experiment_id
      LEFT JOIN assignments a ON a.bounty_id = b.id AND a.tester_id = ?
      LEFT JOIN invitations i ON i.bounty_id = b.id AND i.tester_id = ?
      WHERE b.state = 'published' AND b.claimed_count < b.max_participants AND a.id IS NULL
      AND (json_extract(b.config, '$.visibility') = 'marketplace' OR i.tester_id IS NOT NULL)
      ORDER BY b.deadline`, user.id, user.id).map(row => this.bountyView(row));
  }

  claim(user, bountyId) {
    return this.db.transaction(() => {
      this.expireInTransaction();
      const existing = this.db.one("SELECT id FROM assignments WHERE bounty_id = ? AND tester_id = ?", bountyId, user.id);
      if (existing) return this.assignment(user, existing.id);
      const bounty = missing(this.db.one(`${joined} WHERE b.id = ? AND b.state != 'draft'
        AND (json_extract(b.config, '$.visibility') = 'marketplace' OR EXISTS (
          SELECT 1 FROM invitations WHERE bounty_id = b.id AND tester_id = ?))`, bountyId, user.id), "Bounty");
      require(bounty.state === "published" && bounty.deadline > now(), 409, "BOUNTY_CLOSED", "The bounty is closed.");
      const updated = this.db.run("UPDATE bounties SET claimed_count = claimed_count + 1 WHERE id = ? AND claimed_count < max_participants", bountyId);
      require(updated.changes === 1, 409, "BOUNTY_FULL", "All participant slots have been claimed.");
      const id = newId();
      this.db.run("INSERT INTO assignments(id, bounty_id, tester_id, claimed_at) VALUES (?, ?, ?, ?)", id, bountyId, user.id, now());
      return this.assignment(user, id);
    });
  }

  assignmentRow(user, id) {
    return missing(this.db.one(`${assignmentQuery} WHERE a.id = ? AND a.tester_id = ?`, id, user.id), "Assignment");
  }

  assignment(user, id) {
    const row = this.assignmentRow(user, id);
    return {
      id, status: row.state, experiment: this.experiment(row.experiment_id), consented: Boolean(row.consented),
      reviewId: row.review_id ?? null, reviewRevision: row.revision ?? 0, claimedAt: row.claimed_at,
    };
  }

  assignments(user) {
    this.expire();
    return this.db.all("SELECT id FROM assignments WHERE tester_id = ? ORDER BY claimed_at DESC", user.id)
      .map(row => this.assignment(user, row.id));
  }

  assetAccess(user, id) {
    if (user.role === "creator") return this.ownedAsset(user.id, id);
    return missing(this.db.one(`SELECT s.* FROM assets s JOIN experiments e ON e.asset_id = s.id
      JOIN bounties b ON b.experiment_id = e.id JOIN assignments a ON a.bounty_id = b.id
      WHERE s.id = ? AND a.tester_id = ? LIMIT 1`, id, user.id), "Asset");
  }

  consent(user, id, consent) {
    return this.db.transaction(() => {
      const row = this.assignmentRow(user, id);
      this.db.run("UPDATE assignments SET consented = ? WHERE id = ?", Number(consent), id);
      if (row.consented && !consent) this.db.run("DELETE FROM playback_events WHERE assignment_id = ?", id);
      return this.assignment(user, id);
    });
  }

  event(user, id, event) {
    return this.db.transaction(() => {
      const row = this.assignmentRow(user, id);
      require(row.consented, 409, "PLAYBACK_CONSENT_REQUIRED", "Playback tracking requires participant consent.");
      const previousSubmission = this.db.one("SELECT kind, position FROM playback_events WHERE assignment_id = ? AND event_id = ?", id, event.eventId);
      if (previousSubmission) {
        require(previousSubmission.kind === event.type && previousSubmission.position === event.positionSeconds,
          409, "EVENT_ID_IN_USE", "This event ID already identifies different playback data.");
        return { accepted: true, duplicate: true };
      }
      require(["claimed", "in_progress", "needs_clarification"].includes(row.state) &&
        (row.deadline > now() || row.state === "needs_clarification"), 409, "PLAYBACK_CLOSED",
      "This assignment is no longer collecting playback events.");
      const asset = this.db.one("SELECT duration_seconds FROM assets WHERE id = ?", row.asset_id);
      require(event.positionSeconds <= asset.duration_seconds + 0.25, 400, "INVALID_PLAYBACK_POSITION", "Playback position exceeds the video length.");
      const previous = this.db.one("SELECT * FROM playback_events WHERE assignment_id = ? ORDER BY sequence DESC LIMIT 1", id);
      const playback = this.db.one("SELECT kind FROM playback_events WHERE assignment_id = ? AND kind <> 'seek' ORDER BY sequence DESC LIMIT 1", id);
      const receivedAt = now();
      const position = Math.min(asset.duration_seconds, event.positionSeconds);
      const elapsed = previous ? (Date.parse(receivedAt) - Date.parse(previous.received_at)) / 1000 : 0;
      const delta = previous ? position - Math.min(previous.position, asset.duration_seconds) : 0;
      const validInterval = previous && ["play", "progress"].includes(playback?.kind) &&
        ["progress", "pause", "end"].includes(event.type) && elapsed > 0 && elapsed <= 30 && delta > 0 && delta <= elapsed + 0.75;
      const intervalStart = validInterval ? Math.max(previous.position, position - elapsed) : null;
      this.db.run(`INSERT INTO playback_events(assignment_id, event_id, kind, position, received_at, interval_start, interval_end)
        VALUES (?, ?, ?, ?, ?, ?, ?)`, id, event.eventId, event.type, event.positionSeconds, receivedAt, intervalStart, validInterval ? position : null);
      if (row.state === "claimed") this.db.run("UPDATE assignments SET state = 'in_progress' WHERE id = ?", id);
      return { accepted: true, duplicate: false };
    });
  }

  intervals(id) {
    return coverage(this.db.all(`SELECT interval_start, interval_end FROM playback_events WHERE assignment_id = ?
      AND interval_end IS NOT NULL ORDER BY interval_start, interval_end`, id));
  }

  playbackEvidence(assignmentId, assetId, consented) {
    const durationSeconds = this.db.one("SELECT duration_seconds FROM assets WHERE id = ?", assetId).duration_seconds;
    const intervals = consented ? this.intervals(assignmentId) : [];
    const coveragePercent = intervals.reduce((total, [start, end]) => total + end - start, 0) / durationSeconds * 100;
    return { consented: Boolean(consented), durationSeconds, coveragePercent, intervals: intervals.slice(0, 100) };
  }

  reviewRow(user, id) {
    return missing(this.db.one(`SELECT a.*, r.id AS review_id, r.revision, r.submitted_at, r.awarded_points,
      v.answers, v.fingerprint, v.assessment, e.creator_id, e.asset_id, e.transcript, e.analysis_job_id,
      e.questionnaire, e.instructions, b.config, b.points, b.reserved
      FROM reviews r JOIN review_revisions v ON v.review_id = r.id AND v.revision = r.revision
      JOIN assignments a ON a.id = r.assignment_id JOIN bounties b ON b.id = a.bounty_id
      JOIN experiments e ON e.id = b.experiment_id WHERE r.id = ? AND (a.tester_id = ? OR e.creator_id = ?)`, id, user.id, user.id), "Review");
  }

  history(id, revision, action, actor, reason = "") {
    this.db.run("INSERT INTO review_history(review_id, revision, action, actor, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      id, revision, action, actor, reason, now());
  }

  review(user, id) {
    const row = this.reviewRow(user, id);
    const history = this.db.all(`SELECT action, actor, reason, revision, created_at AS at FROM review_history
      WHERE review_id = ? ORDER BY sequence`, id);
    return { id, assignmentId: row.id, status: row.state, revision: row.revision, answers: decode(row.answers),
      assessment: decode(row.assessment), history, awardedPoints: row.awarded_points, submittedAt: row.submitted_at, seeded: false };
  }

  submit(user, assignmentId, { answers, expectedRevision }) {
    return this.db.transaction(() => {
      const row = this.assignmentRow(user, assignmentId);
      require((!row.review_id && ["claimed", "in_progress"].includes(row.state)) || row.state === "needs_clarification",
        409, "REVIEW_ALREADY_SUBMITTED", "A review has already been submitted for this assignment.");
      require(row.state === "needs_clarification" || row.deadline > now(), 409, "BOUNTY_CLOSED", "The review deadline has passed.");
      require((row.revision ?? 0) === expectedRevision, 409, "REVIEW_REVISION_CHANGED", "Refresh the current review before submitting a revision.");
      const questions = decode(this.db.one("SELECT questionnaire FROM experiments WHERE id = ?", row.experiment_id).questionnaire);
      const provided = new Map(answers.map(answer => [answer.questionId, answer.value]));
      const valid = provided.size === answers.length && answers.every(a => questions.some(q => q.id === a.questionId)) &&
        questions.every(q => {
          const value = provided.get(q.id);
          if (value === undefined) return !q.required;
          if (q.type === "rating") return typeof value === "number";
          return typeof value === "string" && (q.type !== "choice" || q.options.includes(value));
        });
      require(valid, 400, "INVALID_ANSWERS", "Answer all required questions and match each question's answer type.");
      const sorted = questions.filter(q => provided.has(q.id)).map(q => ({ questionId: q.id, value: provided.get(q.id) }));
      const fingerprint = hash(JSON.stringify(sorted.map(a => [a.questionId,
        typeof a.value === "string" ? a.value.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ") : a.value])));
      const id = row.review_id ?? newId();
      const revision = expectedRevision + 1;
      if (row.review_id) this.db.run("UPDATE reviews SET revision = ?, submitted_at = ? WHERE id = ?", revision, now(), id);
      else this.db.run("INSERT INTO reviews(id, assignment_id, revision, submitted_at) VALUES (?, ?, ?, ?)", id, assignmentId, revision, now());
      this.db.run("INSERT INTO review_revisions(review_id, revision, answers, fingerprint) VALUES (?, ?, ?, ?)", id, revision, JSON.stringify(sorted), fingerprint);
      this.db.run("UPDATE assignments SET state = 'submitted' WHERE id = ?", assignmentId);
      this.history(id, revision, "submitted", "tester");
      return this.review(user, id);
    });
  }

  duplicates(row) {
    return this.db.one(`SELECT COUNT(DISTINCT r.id) AS count FROM review_revisions v
      JOIN reviews r ON r.id = v.review_id AND r.revision = v.revision
      JOIN assignments a ON a.id = r.assignment_id
      WHERE a.bounty_id = ? AND r.id <> ? AND v.fingerprint = ?`, row.bounty_id, row.review_id, row.fingerprint).count;
  }

  assessmentInput(row) {
    const job = row.analysis_job_id && this.db.one("SELECT output FROM jobs WHERE id = ? AND state = 'succeeded'", row.analysis_job_id);
    const materialContext = job ? { videoAnalysis: decode(job.output).result, transcript: row.transcript } :
      row.transcript ? { transcript: row.transcript } : null;
    const config = decode(row.config);
    return {
      materialContext, researchInstructions: row.instructions, bountyInstructions: config.instructions,
      approvalRequirements: config.approvalRequirements, questionnaire: decode(row.questionnaire), answers: decode(row.answers),
      playback: this.playbackEvidence(row.id, row.asset_id, row.consented), duplicateResponses: this.duplicates(row),
    };
  }

  startAssessment(row) {
    if (row.state === "submitted") {
      this.db.run("UPDATE assignments SET state = 'under_review' WHERE id = ?", row.id);
      this.history(row.review_id, row.revision, "under_review", "system");
    }
  }

  applyAssessment(row, assessment) {
    if (row.state !== "under_review") return;
    this.db.run("UPDATE review_revisions SET assessment = ? WHERE review_id = ? AND revision = ?", JSON.stringify(assessment), row.review_id, row.revision);
    this.history(row.review_id, row.revision, "assessed", "system", assessment.status);
    const config = decode(row.config);
    const answers = decode(row.answers);
    const needsNarrative = decode(row.questionnaire).some(question => question.type === "text" && question.required);
    const hasEvidence = assessment.evidence.some(item => answers.some(answer => answer.questionId === item.questionId));
    const playback = this.playbackEvidence(row.id, row.asset_id, row.consented);
    if (config.approval === "gemini_assisted" && assessment.status === "validated_candidate" &&
      assessment.relevance >= 3 && assessment.specificity >= 3 && assessment.completion === 4 &&
      assessment.uncertainty === "low" && needsNarrative && hasEvidence && this.duplicates(row) === 0 &&
      playback.consented && playback.coveragePercent >= Math.max(1, config.minimumPlaybackPercent) &&
      !assessment.reasonCodes.some(code => !["specific_observation", "relevant_feedback"].includes(code))) {
      this.resolveReview(row, "approve", "system", "Structured assessment and deterministic approval criteria passed.");
    }
  }

  decision(user, id, { decision, reason, expectedRevision }) {
    return this.db.transaction(() => {
      const row = this.reviewRow(user, id);
      require(user.id === row.creator_id && user.role === "creator", 403, "FORBIDDEN", "Only the experiment owner can decide a review.");
      require(row.revision === expectedRevision, 409, "REVIEW_REVISION_CHANGED", "Refresh the current review before deciding.");
      if ((decision === "approve" && row.state === "rewarded") || (decision === "reject" && row.state === "rejected") ||
        (decision === "clarify" && row.state === "needs_clarification")) return this.review(user, id);
      require(!finalStates.has(row.state), 409, "REVIEW_FINAL", "The review already has a final decision.");
      this.resolveReview(row, decision, "creator", reason);
      return this.review(user, id);
    });
  }

  resolveReview(row, decision, actor, reason) {
    const state = { approve: "approved", reject: "rejected", clarify: "needs_clarification" }[decision];
    this.db.run("UPDATE assignments SET state = ? WHERE id = ?", state, row.id);
    this.history(row.review_id, row.revision, state, actor, reason);
    if (decision === "clarify") return;
    const result = this.db.run("UPDATE bounties SET reserved = reserved - points WHERE id = ? AND reserved >= points", row.bounty_id);
    require(result.changes === 1, 409, "RESERVATION_UNAVAILABLE", "The review has no reserved reward allocation.");
    if (decision !== "approve") return;
    const createdAt = now();
    this.db.run("INSERT INTO points_transactions VALUES (?, ?, 'review_award', ?, ?, ?)", newId(), row.tester_id, row.review_id, row.points, createdAt);
    this.db.run("UPDATE creators SET awarded = awarded + ? WHERE user_id = ?", row.points, row.creator_id);
    this.db.run("UPDATE reviews SET awarded_points = ? WHERE id = ?", row.points, row.review_id);
    this.db.run("UPDATE assignments SET state = 'rewarded' WHERE id = ?", row.id);
    this.history(row.review_id, row.revision, "rewarded", "system", `Awarded ${row.points} points.`);
  }

  results(user, experimentId) {
    this.expire();
    const experiment = this.ownedExperiment(user, experimentId);
    const rows = this.db.all(`${assignmentQuery} WHERE b.experiment_id = ? ORDER BY a.claimed_at`, experimentId);
    const reviews = rows.filter(row => row.review_id).map(row => this.review(user, row.review_id));
    const approved = reviews.filter(review => review.status === "rewarded");
    const statuses = {};
    for (const row of rows) statuses[row.state] = (statuses[row.state] ?? 0) + 1;
    const questions = experiment.questionnaire.map(question => {
      const values = approved.flatMap(review => review.answers.filter(a => a.questionId === question.id).map(a => a.value));
      const choices = Object.fromEntries((question.options ?? []).map(option => [option, values.filter(value => value === option).length]));
      return { questionId: question.id, answerCount: values.length,
        averageRating: question.type === "rating" && values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, choices };
    });
    const consenting = rows.filter(row => row.consented);
    const intervals = consenting.map(row => this.intervals(row.id)).filter(sample => sample.length);
    const points = intervals.length ? Array.from({ length: 20 }, (_, index) => {
      const seconds = experiment.asset.durationSeconds * (index + 0.5) / 20;
      const viewers = intervals.filter(sample => sample.some(([start, end]) => seconds >= start && seconds <= end)).length;
      return { seconds, viewers, percent: 100 * viewers / intervals.length };
    }) : [];
    return { experimentId, claimed: rows.length, submitted: reviews.length, approved: approved.length, statuses, reviews, questions,
      retention: { methodology: "consented_client_playback_coverage", sampleSize: intervals.length, consentedAssignments: consenting.length, points } };
  }

  balance(testerId) {
    return this.db.one("SELECT COALESCE(SUM(points), 0) AS total FROM points_transactions WHERE tester_id = ?", testerId).total;
  }

  wallet(user) {
    if (user.role === "creator") {
      this.expire();
      return this.budget(user.id);
    }
    const transactions = this.db.all(`SELECT id, kind, points, reference_id AS referenceId, created_at AS createdAt
      FROM points_transactions WHERE tester_id = ? ORDER BY rowid DESC`, user.id);
    return { role: "tester", availablePoints: transactions.reduce((sum, tx) => sum + tx.points, 0), transactions };
  }

  rewards() {
    return this.db.all("SELECT id, title, description, points FROM rewards ORDER BY points")
      .map(row => ({ ...row, demonstration: true }));
  }

  redemption(row) {
    return { id: row.id, rewardId: row.reward_id, points: row.points, voucherCode: row.voucher, demonstration: true, redeemedAt: row.created_at };
  }

  redemptions(user) {
    return this.db.all("SELECT * FROM redemptions WHERE tester_id = ? ORDER BY rowid DESC", user.id).map(row => this.redemption(row));
  }

  redeem(user, rewardId, key) {
    return this.db.transaction(() => {
      const existing = this.db.one("SELECT * FROM redemptions WHERE tester_id = ? AND idempotency_key = ?", user.id, key);
      if (existing) {
        require(existing.reward_id === rewardId, 409, "IDEMPOTENCY_CONFLICT", "The idempotency key already belongs to a different reward.");
        return this.redemption(existing);
      }
      const reward = missing(this.db.one("SELECT * FROM rewards WHERE id = ?", rewardId), "Reward");
      require(this.balance(user.id) >= reward.points, 409, "INSUFFICIENT_POINTS", "You need more available points to redeem this reward.");
      const id = newId();
      const at = now();
      const row = this.db.one("INSERT INTO redemptions VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *", id, user.id,
        rewardId, reward.points, key, `DEMO-${secret().slice(0, 24)}`, at);
      this.db.run("INSERT INTO points_transactions VALUES (?, ?, 'redemption', ?, ?, ?)", newId(), user.id, id, -reward.points, at);
      return this.redemption(row);
    });
  }
}
