// LIVE adapter for the bounty marketplace, mapped onto the frontend domain.
// The service owns lifecycle, slots, balances and awards; nothing here
// computes points.
import type { BountyApi } from "./api";
import type {
  Answers,
  Assignment,
  AssignmentStatus,
  Bounty,
  BountyDraft,
  BountyResults,
  CreatorBounty,
  Question,
  Redemption,
  ReviewSubmission,
  Reward,
  Wallet,
} from "./types";
import { pollJob, request } from "../live/http";
import type {
  LiveAssessment,
  LiveAsset,
  LiveAssignment,
  LiveAssignmentStatus,
  LiveBounty,
  LiveExperiment,
  LiveJob,
  LiveQuestion,
  LiveRedemption,
  LiveResults,
  LiveReview,
  LiveReward,
  LiveWallet,
} from "../live/contract";

const enc = encodeURIComponent;

const statusMap: Record<LiveAssignmentStatus, AssignmentStatus> = {
  claimed: "claimed",
  in_progress: "claimed",
  submitted: "pending",
  under_review: "pending",
  needs_clarification: "clarification",
  approved: "approved",
  rewarded: "approved",
  rejected: "rejected",
};

const toQuestion = (q: LiveQuestion): Question => ({
  id: q.id,
  prompt: q.prompt,
  required: q.required,
  type: q.type === "rating" ? "scale" : q.type === "choice" ? "single" : "text",
  options: q.options,
  anchors: q.type === "rating" ? ["1", "5"] : undefined,
});

function toBounty(b: LiveBounty, questionnaire: LiveQuestion[] = []): Bounty {
  const ended = new Date(b.deadline).getTime() <= Date.now();
  return {
    id: b.id,
    title: b.title,
    task: b.description,
    objective: b.description,
    creator: { name: "Creator", visible: false },
    media: { type: "video", src: "", locked: true },
    actions: b.instructions
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4),
    estMinutes: b.estimatedMinutes,
    pointsPerReview: b.pointsPerReview,
    slotsTotal: b.maxParticipants,
    slotsRemaining: b.remainingSlots,
    deadline: b.deadline,
    category: b.visibility === "private" ? "Invitation" : "Marketplace",
    eligibility: {
      criteria: b.eligibility ? [b.eligibility] : [],
      eligible: true,
    },
    questionnaire: questionnaire.map(toQuestion),
    status:
      b.status === "draft"
        ? "draft"
        : b.status === "closed" || ended
          ? "closed"
          : b.remainingSlots <= 0
            ? "full"
            : "open",
  };
}

function toAssignment(
  a: LiveAssignment,
  review?: LiveReview | null,
): Assignment {
  const history =
    review?.history.map((h) => ({
      status: statusMap[a.status],
      note: h.reason || h.action,
      at: h.at,
    })) ?? [];
  const decision = review?.history.filter((h) => h.actor === "creator").at(-1);
  return {
    id: a.id,
    bountyId: a.experiment.bounty.id,
    bountyTitle: a.experiment.bounty.title,
    status: statusMap[a.status],
    claimedAt: a.claimedAt,
    expiresAt: a.experiment.bounty.deadline,
    submittedAt: review?.submittedAt,
    pointsAwarded: review?.awardedPoints || undefined,
    decision: decision
      ? { reason: decision.reason, at: decision.at }
      : undefined,
    history,
    revision: a.reviewRevision,
    reviewId: a.reviewId,
  };
}

async function assignmentWithReview(a: LiveAssignment) {
  const review = a.reviewId
    ? await request<LiveReview>(`/reviews/${enc(a.reviewId)}`).catch(() => null)
    : null;
  return toAssignment(a, review);
}

const assessmentMap: Record<
  LiveAssessment["status"],
  {
    status: NonNullable<ReviewSubmission["assessment"]>["status"];
    recommended: "accept" | "clarify" | "reject";
  }
> = {
  validated_candidate: { status: "likely-valid", recommended: "accept" },
  needs_clarification: { status: "uncertain", recommended: "clarify" },
  needs_human_review: { status: "uncertain", recommended: "clarify" },
  invalid_candidate: { status: "likely-invalid", recommended: "reject" },
};

function toSubmission(r: LiveReview, e: LiveExperiment): ReviewSubmission {
  const prompt = (id: string | null) =>
    e.questionnaire.find((q) => q.id === id)?.prompt;
  const a = r.assessment;
  return {
    id: r.id,
    assignmentId: r.assignmentId,
    bountyId: e.bounty.id,
    bountyTitle: e.bounty.title,
    participant: `Tester ${r.assignmentId.slice(-4)}`,
    submittedAt: r.submittedAt,
    answers: r.answers.map((x) => ({
      prompt: prompt(x.questionId) ?? x.questionId,
      answer: typeof x.value === "number" ? `${x.value} / 5` : x.value,
    })),
    status: statusMap[r.status],
    revision: r.revision,
    assessment: a
      ? {
          ...assessmentMap[a.status],
          reasonCodes: a.reasonCodes.map((c) => c.toUpperCase()),
          explanation: a.recommendedNextAction,
          uncertainty: a.uncertainty,
          evidence: [
            {
              label: "Relevance",
              value: `${a.relevance} / 4`,
              state:
                a.relevance >= 3
                  ? "pass"
                  : a.relevance >= 2
                    ? "uncertain"
                    : "missing",
            },
            {
              label: "Specificity",
              value: `${a.specificity} / 4`,
              state:
                a.specificity >= 3
                  ? "pass"
                  : a.specificity >= 2
                    ? "uncertain"
                    : "missing",
            },
            {
              label: "Completion",
              value: `${a.completion} / 4`,
              state:
                a.completion >= 3
                  ? "pass"
                  : a.completion >= 2
                    ? "uncertain"
                    : "missing",
            },
            ...a.evidence.map((x) => ({
              label: prompt(x.questionId) ?? "Evidence",
              value: x.detail,
              state: "uncertain" as const,
            })),
          ],
          model: "Gemini (assistive)",
        }
      : null,
    history: r.history.map((h) => ({
      status: statusMap[r.status],
      note: `${h.actor}: ${h.reason || h.action}`,
      at: h.at,
    })),
  };
}

const toTx = (w: Extract<LiveWallet, { role: "tester" }>): Wallet => ({
  available: w.availablePoints,
  pending: null,
  lifetime: null,
  transactions: w.transactions.map((t) => ({
    id: t.id,
    type: t.kind === "review_award" ? "review_approved" : "redemption",
    points: t.points,
    label: t.kind === "review_award" ? "Validated review" : "Redeemed reward",
    at: t.createdAt,
    status: "confirmed",
  })),
});

async function testerWallet(): Promise<Wallet> {
  const w = await request<LiveWallet>("/wallet");
  if (w.role !== "tester")
    throw new Error("Sign in with a participant account to see a wallet.");
  return toTx(w);
}

const toReward = (r: LiveReward): Reward => ({
  id: r.id,
  title: r.title,
  partner: "Demonstration",
  kind: "voucher",
  cost: r.points,
  value: r.title,
  available: true,
  terms: r.description,
  demo: r.demonstration,
});

const toRedemption = (r: LiveRedemption, rewards: Reward[]): Redemption => ({
  id: r.id,
  rewardId: r.rewardId,
  title: rewards.find((x) => x.id === r.rewardId)?.title ?? "Reward",
  cost: r.points,
  code: r.voucherCode,
  at: r.redeemedAt,
  status: "confirmed",
  demo: r.demonstration,
});

function liveQuestionnaire(q: Question[]): LiveQuestion[] {
  return q.map((x) => {
    if (x.type === "scale")
      return {
        id: x.id,
        prompt: x.prompt,
        type: "rating",
        required: x.required,
      };
    if (x.type === "single" || x.type === "multi")
      return {
        id: x.id,
        prompt: x.prompt,
        type: "choice",
        required: x.required,
        options: [...new Set(x.options ?? [])],
      };
    return { id: x.id, prompt: x.prompt, type: "text", required: x.required };
  });
}

async function experimentResults(e: LiveExperiment) {
  return e.bounty.status === "draft"
    ? null
    : await request<LiveResults>(`/experiments/${enc(e.id)}/results`).catch(
        () => null,
      );
}

function toCreatorBounty(
  e: LiveExperiment,
  r: LiveResults | null,
): CreatorBounty {
  const b = toBounty(e.bounty, e.questionnaire);
  const reserved = e.bounty.maxParticipants * e.bounty.pointsPerReview;
  const spent = (r?.approved ?? 0) * e.bounty.pointsPerReview;
  return {
    ...b,
    creator: { name: "You", visible: true },
    media: {
      type: "video",
      src: "",
      locked: true,
      durationSec: e.asset.durationSeconds,
    },
    createdAt: new Date().toISOString(),
    stats: {
      claimed: r?.claimed ?? e.bounty.maxParticipants - e.bounty.remainingSlots,
      active: Math.max(0, (r?.claimed ?? 0) - (r?.submitted ?? 0)),
      submitted: r?.submitted ?? 0,
      validated: r?.approved ?? 0,
      rejected: r?.statuses.rejected ?? 0,
    },
    budget: { reserved, spent, remaining: reserved - spent },
  };
}

let lastRewards: Reward[] = [];

export const liveBountyApi: BountyApi = {
  async marketplace() {
    const list = await request<LiveBounty[]>("/bounties");
    return list.map((b) => toBounty(b));
  },
  async bounty(id) {
    const list = await request<LiveBounty[]>("/bounties");
    const b = list.find((x) => x.id === id);
    if (b) return toBounty(b);
    const mine = await request<LiveAssignment[]>("/assignments");
    const a = mine.find((x) => x.experiment.bounty.id === id);
    if (a) return toBounty(a.experiment.bounty, a.experiment.questionnaire);
    throw new Error("This bounty is no longer available.");
  },
  async acceptInvitation(tokenOrLink) {
    const token = tokenOrLink.trim().split(/[/#]/).filter(Boolean).pop() ?? "";
    const b = await request<LiveBounty>("/invitations/accept", {
      body: { token },
    });
    return toBounty(b);
  },
  async claim(id) {
    const a = await request<LiveAssignment>(`/bounties/${enc(id)}/claim`, {
      body: { eligibilityConfirmed: true },
    });
    return toAssignment(a);
  },
  async assignments() {
    const list = await request<LiveAssignment[]>("/assignments");
    return Promise.all(list.map(assignmentWithReview));
  },
  async material(assignmentId) {
    const a = await request<LiveAssignment>(
      `/assignments/${enc(assignmentId)}`,
    );
    const access = await request<{ path: string; expiresAt: string }>(
      `/assets/${enc(a.experiment.asset.id)}/access`,
    );
    const b = toBounty(a.experiment.bounty, a.experiment.questionnaire);
    return {
      ...b,
      task: a.experiment.instructions || b.task,
      media: {
        type: "video",
        src: access.path,
        durationSec: a.experiment.asset.durationSeconds,
      },
    };
  },
  async consent(assignmentId, consent) {
    await request(`/assignments/${enc(assignmentId)}/consent`, {
      method: "PUT",
      body: { consent },
    });
  },
  async event(assignmentId, type, positionSeconds) {
    await request(`/assignments/${enc(assignmentId)}/events`, {
      body: {
        eventId: crypto.randomUUID(),
        type,
        positionSeconds: Math.max(0, positionSeconds),
      },
    });
  },
  async submit(id, answers: Answers, _playback, revision = 0) {
    await request<LiveReview>(`/assignments/${enc(id)}/reviews`, {
      body: {
        answers: Object.entries(answers)
          .filter(([, v]) => v !== "" && !(Array.isArray(v) && !v.length))
          .map(([questionId, v]) => ({
            questionId,
            value: Array.isArray(v) ? v.join(", ") : v,
          })),
        expectedRevision: revision,
      },
    });
    const a = await request<LiveAssignment>(`/assignments/${enc(id)}`);
    return assignmentWithReview(a);
  },
  async clarify() {
    throw new Error(
      "In LIVE, clarify by revising your answers and submitting again.",
    );
  },
  async appeal() {
    throw new Error("Appeals are not available in the live service yet.");
  },
  wallet: testerWallet,
  async rewards() {
    lastRewards = (await request<LiveReward[]>("/rewards")).map(toReward);
    return lastRewards;
  },
  async redemptions() {
    const [list, rewards] = await Promise.all([
      request<LiveRedemption[]>("/redemptions"),
      lastRewards.length ? Promise.resolve(lastRewards) : this.rewards(),
    ]);
    return list.map((r) => toRedemption(r, rewards));
  },
  async redeem(rewardId, idempotencyKey) {
    const r = await request<LiveRedemption>(
      `/rewards/${enc(rewardId)}/redeem`,
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey ?? crypto.randomUUID() },
      },
    );
    const wallet = await testerWallet();
    return { redemption: toRedemption(r, lastRewards), wallet };
  },
  async creatorBounties() {
    const list = await request<LiveExperiment[]>("/experiments");
    const results = await Promise.all(list.map(experimentResults));
    return list.map((e, i) => toCreatorBounty(e, results[i]));
  },
  async createBounty(draft: BountyDraft) {
    if (!draft.assetId)
      throw new Error(
        "LIVE bounties need an uploaded MP4 or WebM. Upload the material first.",
      );
    const exp = await request<LiveExperiment>("/experiments", {
      body: {
        title: draft.title,
        assetId: draft.assetId,
        instructions: draft.instructions,
        questionnaire: liveQuestionnaire(draft.questionnaire),
        analysisJobId: draft.analysisId,
        bounty: {
          title: draft.title,
          description: draft.objective,
          instructions: draft.instructions,
          eligibility: draft.criteria.join(", ") || "Adults",
          estimatedMinutes: Math.max(
            1,
            Math.round(draft.questionnaire.length * 0.6) + 1,
          ),
          pointsPerReview: draft.pointsPerReview,
          maxParticipants: draft.participants,
          deadline: new Date(draft.deadline).toISOString(),
          visibility: "marketplace",
          approval: "human",
          approvalRequirements:
            "Complete answers that refer to the material. Positive and negative opinions are equally valid.",
          minimumPlaybackPercent: 50,
        },
      },
    });
    const pub = await request<{ experiment: LiveExperiment }>(
      `/experiments/${enc(exp.id)}/publish`,
      {
        method: "POST",
      },
    );
    return toCreatorBounty(pub.experiment, null);
  },
  async results(id) {
    const list = await request<LiveExperiment[]>("/experiments");
    const e = list.find((x) => x.bounty.id === id || x.id === id);
    if (!e) throw new Error("Bounty not found.");
    const r = await request<LiveResults>(`/experiments/${enc(e.id)}/results`);
    const approved = r.reviews.filter(
      (x) => x.status === "approved" || x.status === "rewarded",
    );
    const res: BountyResults = {
      bountyId: id,
      validated: r.approved,
      provenance: "observed",
      retention: r.retention.sampleSize
        ? {
            sampleSize: r.retention.sampleSize,
            points: r.retention.points.map((p) => ({
              seconds: p.seconds,
              percent: p.percent,
            })),
          }
        : undefined,
      questions: e.questionnaire.map((q) => {
        const agg = r.questions.find((x) => x.questionId === q.id);
        const t = toQuestion(q);
        if (q.type === "text")
          return {
            id: q.id,
            prompt: q.prompt,
            type: t.type,
            quotes: approved
              .map((rv) => rv.answers.find((x) => x.questionId === q.id)?.value)
              .filter((v): v is string => typeof v === "string")
              .slice(0, 4),
          };
        if (q.type === "rating")
          return {
            id: q.id,
            prompt: q.prompt,
            type: t.type,
            mean: agg?.averageRating ?? undefined,
          };
        return {
          id: q.id,
          prompt: q.prompt,
          type: t.type,
          counts: (q.options ?? []).map((o) => ({
            option: o,
            n: agg?.choices[o] ?? 0,
          })),
        };
      }),
    };
    return res;
  },
  async reviews() {
    const list = await request<LiveExperiment[]>("/experiments");
    const results = await Promise.all(list.map(experimentResults));
    return list.flatMap((e, i) =>
      (results[i]?.reviews ?? []).map((r) => toSubmission(r, e)),
    );
  },
  async decide(id, decision, reason, revision = 1) {
    const r = await request<LiveReview>(`/reviews/${enc(id)}/decision`, {
      body: {
        decision: decision === "accept" ? "approve" : decision,
        reason,
        expectedRevision: revision,
      },
    });
    const updated = (await this.reviews()).find((x) => x.id === r.id);
    if (!updated)
      throw new Error(
        "The decision was saved, but the review could not be reloaded.",
      );
    return updated;
  },
  async assess(reviewId) {
    const first = await request<LiveJob<unknown>>(
      `/reviews/${enc(reviewId)}/assess`,
      { method: "POST" },
    );
    await pollJob(first, { timeoutMs: 120_000 });
  },
  async uploadMedia(file) {
    const a = await uploadAsset(file);
    return { id: a.id, url: "" };
  },
};

/** POST /assets with the binary body; the creator attests authorization. */
export function uploadAsset(file: File, signal?: AbortSignal) {
  if (file.type !== "video/mp4" && file.type !== "video/webm")
    throw new Error("LIVE accepts MP4 or WebM video uploads.");
  return request<LiveAsset>("/assets", {
    method: "POST",
    raw: file,
    signal,
    headers: {
      "Content-Type": file.type,
      "X-Content-Authorized": "true",
      "X-Asset-Name": encodeURIComponent(file.name),
    },
  });
}
