// DEMO adapter for the bounty marketplace. It behaves like a tiny backend
// held in memory for this tab: lifecycle transitions, slot counts, wallet
// balances and assessments all happen "server-side" here, so the UI code is
// identical in DEMO and LIVE. Points are earned per validated review.
import type {
  Answers,
  Assignment,
  Bounty,
  BountyDraft,
  BountyResults,
  CreatorBounty,
  HumanDecision,
  Question,
  Redemption,
  ReviewSubmission,
  Reward,
  Wallet,
} from "./types";
import type { BountyApi } from "./api";

const day = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export const defaultQuestionnaire: Question[] = [
  {
    id: "continue",
    prompt: "Would you keep watching after the first few seconds?",
    type: "single",
    options: ["Yes", "Not sure", "No"],
    required: true,
  },
  {
    id: "words",
    prompt: "Which words fit your reaction?",
    type: "multi",
    options: ["Curious", "Moved", "Energized", "Calm", "Confused", "Bored"],
    required: true,
  },
  {
    id: "share",
    prompt: "How likely are you to share it?",
    type: "scale",
    anchors: ["Very unlikely", "Very likely"],
    required: true,
  },
  {
    id: "detail",
    prompt: "What stood out, and what would you change?",
    type: "text",
    required: true,
  },
];

const OWNER = "creator-demo";
type Owned = Bounty & { owner: string; createdAt: string };

function seedBounties(now: number): Owned[] {
  const base = {
    questionnaire: defaultQuestionnaire,
    status: "open" as const,
    demo: true,
    eligibility: { criteria: ["18+", "Romania"], eligible: true },
  };
  return [
    {
      ...base,
      id: "b-after-hours",
      owner: OWNER,
      createdAt: iso(now - 2 * day),
      title: "After Hours — does the opening hold you?",
      task: "Watch an 11-second teaser and tell us where your attention went.",
      objective:
        "Find out whether the first three seconds create listening intent.",
      creator: { name: "Northline", handle: "northline", visible: true },
      media: {
        type: "video",
        src: "/media/performance.mp4",
        poster: "/media/artist.jpg",
        durationSec: 11,
      },
      actions: ["Watch the full teaser", "Answer 4 short questions"],
      estMinutes: 2,
      pointsPerReview: 40,
      slotsTotal: 60,
      slotsRemaining: 37,
      deadline: iso(now + 3 * day),
      category: "Music",
      eligibility: {
        criteria: ["18+", "Indie or alternative listener", "Romania"],
        eligible: true,
      },
    },
    {
      ...base,
      id: "b-three-frames",
      owner: OWNER,
      createdAt: iso(now - 1 * day),
      title: "Three frames, one story",
      task: "Swipe through a three-image sequence and say which frame you remember.",
      objective: "Choose the strongest frame for the release carousel.",
      creator: { name: "Northline", handle: "northline", visible: true },
      media: {
        type: "carousel",
        src: "/media/sea.jpg",
        images: ["/media/sea.jpg", "/media/festival.jpg", "/media/studio.jpg"],
      },
      actions: ["View all three images", "Answer 4 short questions"],
      estMinutes: 2,
      pointsPerReview: 30,
      slotsTotal: 40,
      slotsRemaining: 22,
      deadline: iso(now + 5 * day),
      category: "Visual",
    },
    {
      ...base,
      id: "b-cover-art",
      owner: "creator-other",
      createdAt: iso(now - 3 * day),
      title: "The artwork before the album",
      task: "Look at a cover and describe the music you expect.",
      objective: "Check whether the artwork matches the album's mood.",
      creator: { name: "Independent artist", visible: false },
      media: { type: "image", src: "/media/vinyl.jpg" },
      actions: ["Inspect the cover", "Answer 4 short questions"],
      estMinutes: 1,
      pointsPerReview: 25,
      slotsTotal: 80,
      slotsRemaining: 51,
      deadline: iso(now + 2 * day),
      category: "Visual",
    },
    {
      ...base,
      id: "b-live-cut",
      owner: "creator-other",
      createdAt: iso(now - 4 * day),
      title: "Live session cut — keep or trim?",
      task: "Watch a live performance excerpt and flag the moment you'd skip.",
      objective: "Decide where to trim a live clip before publishing.",
      creator: {
        name: "Coastline Sessions",
        handle: "coastline",
        visible: true,
      },
      media: {
        type: "video",
        src: "/media/performance.mp4",
        poster: "/media/crowd.jpg",
        durationSec: 11,
      },
      actions: ["Watch the clip", "Answer 4 short questions"],
      estMinutes: 2,
      pointsPerReview: 50,
      slotsTotal: 30,
      slotsRemaining: 4,
      deadline: iso(now + 0.6 * day),
      category: "Music",
    },
    {
      ...base,
      id: "b-studio",
      owner: "creator-other",
      createdAt: iso(now - 6 * day),
      title: "Studio diary pilot",
      task: "Watch a behind-the-scenes pilot and rate the pacing.",
      objective: "Validate a recurring studio vlog format.",
      creator: { name: "Studio Nine", visible: true },
      media: { type: "image", src: "/media/studio.jpg" },
      actions: ["View the pilot still", "Answer 4 short questions"],
      estMinutes: 3,
      pointsPerReview: 35,
      slotsTotal: 50,
      slotsRemaining: 0,
      deadline: iso(now + 1 * day),
      category: "Creator",
      status: "full",
    },
    {
      ...base,
      id: "b-festival",
      owner: "creator-other",
      createdAt: iso(now - 1 * day),
      title: "Festival recap — first impression",
      task: "Watch a festival recap still set and tell us how it feels.",
      objective: "Compare recap styles for a UK audience.",
      creator: { name: "Crowdline", visible: true },
      media: { type: "image", src: "/media/festival.jpg" },
      actions: ["View the recap", "Answer 4 short questions"],
      estMinutes: 2,
      pointsPerReview: 45,
      slotsTotal: 40,
      slotsRemaining: 18,
      deadline: iso(now + 4 * day),
      category: "Music",
      eligibility: {
        criteria: ["18+", "United Kingdom"],
        eligible: false,
        reason: "This study is limited to participants in the United Kingdom.",
      },
    },
  ];
}

function seedReviews(now: number): ReviewSubmission[] {
  const mk = (
    id: string,
    participant: string,
    hoursAgo: number,
    detail: string,
    assessment: ReviewSubmission["assessment"],
    status: ReviewSubmission["status"] = "pending",
  ): ReviewSubmission => ({
    id,
    assignmentId: `a-${id}`,
    bountyId: "b-after-hours",
    bountyTitle: "After Hours — does the opening hold you?",
    participant,
    submittedAt: iso(now - hoursAgo * 3_600_000),
    answers: [
      {
        prompt: "Would you keep watching after the first few seconds?",
        answer: "Yes",
      },
      { prompt: "Which words fit your reaction?", answer: "Curious, Moved" },
      { prompt: "How likely are you to share it?", answer: "3 / 5" },
      { prompt: "What stood out, and what would you change?", answer: detail },
    ],
    status,
    assessment,
    history: [],
  });
  return [
    mk("R-128", "Participant 128", 2, "Great song, I like the intro.", {
      status: "uncertain",
      reasonCodes: ["SIMILARITY_UNCERTAIN"],
      explanation:
        "Similar wording appears in another response. On its own this does not show the response is invalid.",
      uncertainty: "high",
      recommended: "clarify",
      evidence: [
        { label: "Required answers", value: "All present", state: "pass" },
        { label: "Playback", value: "10.4 of 11 s played", state: "pass" },
        {
          label: "Duplicate check",
          value: "Repeated wording, uncertain match",
          state: "uncertain",
        },
        { label: "Relevance", value: "Mentions the intro", state: "pass" },
      ],
      model: "demo-fixture",
    }),
    mk(
      "R-126",
      "Participant 126",
      5,
      "The chorus stood out, but I need to hear more.",
      {
        status: "uncertain",
        reasonCodes: ["PLAYBACK_EVIDENCE_INCOMPLETE"],
        explanation:
          "The completion event is missing. Ask for clarification rather than assuming the participant didn't watch.",
        uncertainty: "medium",
        recommended: "clarify",
        evidence: [
          { label: "Required answers", value: "All present", state: "pass" },
          {
            label: "Playback",
            value: "Completion event missing",
            state: "missing",
          },
          { label: "Relevance", value: "Specific to the clip", state: "pass" },
        ],
        model: "demo-fixture",
      },
    ),
    mk(
      "R-123",
      "Participant 123",
      9,
      "The vocal is good, but the edit feels rushed. I would not share it.",
      {
        status: "likely-valid",
        reasonCodes: ["SPECIFIC_FEEDBACK"],
        explanation:
          "Specific and complete. Negative opinions are equally eligible.",
        uncertainty: "low",
        recommended: "accept",
        evidence: [
          { label: "Required answers", value: "All present", state: "pass" },
          { label: "Playback", value: "Full play recorded", state: "pass" },
          {
            label: "Relevance",
            value: "Refers to vocal and edit",
            state: "pass",
          },
        ],
        model: "demo-fixture",
      },
    ),
    mk("R-119", "Participant 119", 20, "ok", {
      status: "likely-invalid",
      reasonCodes: ["REQUIRED_ANSWER_TOO_SHORT"],
      explanation:
        "The open answer has no detail about the clip. A human should decide; the participant can clarify.",
      uncertainty: "medium",
      recommended: "reject",
      evidence: [
        {
          label: "Required answers",
          value: "Open answer: 2 characters",
          state: "missing",
        },
        { label: "Playback", value: "3.1 of 11 s played", state: "uncertain" },
      ],
      model: "demo-fixture",
    }),
  ];
}

const rewardsSeed: Reward[] = [
  {
    id: "rw-ticket",
    title: "Concert ticket discount",
    partner: "Example venue",
    kind: "ticket",
    cost: 200,
    value: "10% off",
    available: true,
    terms: "Illustrative offer. No venue or partner agreement exists.",
    demo: true,
  },
  {
    id: "rw-stream",
    title: "One month of streaming",
    partner: "Example service",
    kind: "voucher",
    cost: 350,
    value: "1 month",
    available: true,
    terms: "Illustrative offer. Not redeemable with any real service.",
    demo: true,
  },
  {
    id: "rw-merch",
    title: "Independent merch voucher",
    partner: "Example store",
    kind: "merch",
    cost: 500,
    value: "€15",
    available: true,
    terms: "Illustrative offer. No store agreement exists.",
    demo: true,
  },
  {
    id: "rw-session",
    title: "Private listening session",
    partner: "—",
    kind: "content",
    cost: 800,
    value: "Invite",
    available: false,
    unavailableReason: "No partner offer is connected yet.",
    terms: "Not available.",
    demo: true,
  },
];

interface Db {
  bounties: Owned[];
  assignments: Assignment[];
  reviews: ReviewSubmission[];
  wallet: Wallet & { pending: number; lifetime: number };
  redemptions: Redemption[];
  rewards: Reward[];
}

let db: Db | null = null;
function store(): Db {
  if (db) return db;
  const now = Date.now();
  const history = [
    { label: "Cover art first impression", points: 25, d: 2 },
    { label: "Live session cut", points: 50, d: 4 },
    { label: "Podcast intro test", points: 40, d: 6 },
    { label: "Lyric video pacing", points: 45, d: 9 },
    { label: "Album teaser A/B", points: 40, d: 12 },
    { label: "Tour poster check", points: 40, d: 15 },
  ];
  db = {
    bounties: seedBounties(now),
    assignments: [],
    reviews: seedReviews(now),
    wallet: {
      available: 240,
      pending: 0,
      lifetime: 240,
      transactions: history.map((h, i) => ({
        id: `tx-seed-${i}`,
        type: "review_approved",
        points: h.points,
        label: `Validated review · ${h.label}`,
        at: iso(now - h.d * day),
        status: "confirmed",
      })),
    },
    redemptions: [],
    rewards: rewardsSeed,
  };
  return db;
}

/** Test hook: reset the in-memory demo backend. */
export function resetDemoServer() {
  db = null;
}

function publicBounty(b: Owned): Bounty {
  const { owner: _o, createdAt: _c, ...rest } = b;
  return clone(rest);
}

function creatorView(b: Owned, d: Db): CreatorBounty {
  const mine = d.reviews.filter((r) => r.bountyId === b.id);
  const assigned = d.assignments.filter((a) => a.bountyId === b.id);
  const validated = mine.filter((r) => r.status === "approved").length;
  const reserved = b.pointsPerReview * b.slotsTotal;
  const spent = validated * b.pointsPerReview;
  return {
    ...publicBounty(b),
    createdAt: b.createdAt,
    stats: {
      claimed: b.slotsTotal - b.slotsRemaining,
      active: assigned.filter((a) => a.status === "claimed").length,
      submitted: mine.length,
      validated,
      rejected: mine.filter((r) => r.status === "rejected").length,
    },
    budget: { reserved, spent, remaining: reserved - spent },
  };
}

function answerText(q: Question, v: Answers[string] | undefined) {
  if (v === undefined) return "—";
  if (Array.isArray(v)) return v.join(", ");
  if (q.type === "scale") return `${v} / 5`;
  return String(v);
}

function assess(text: string): ReviewSubmission["assessment"] {
  const len = text.trim().length;
  const specific = len >= 40;
  return {
    status: specific
      ? "likely-valid"
      : len >= 15
        ? "uncertain"
        : "likely-invalid",
    reasonCodes: specific
      ? ["SPECIFIC_FEEDBACK"]
      : len >= 15
        ? ["LOW_DETAIL"]
        : ["REQUIRED_ANSWER_TOO_SHORT"],
    explanation: specific
      ? "The open answer refers to specific parts of the material. Sentiment is not assessed."
      : "The open answer has limited detail. A human should decide; clarification is an option.",
    uncertainty: specific ? "low" : "medium",
    recommended: specific ? "accept" : len >= 15 ? "clarify" : "reject",
    evidence: [
      { label: "Required answers", value: "All present", state: "pass" },
      {
        label: "Open answer length",
        value: `${len} characters`,
        state: specific ? "pass" : "uncertain",
      },
    ],
    model: "demo-heuristic",
  };
}

function push(a: Assignment, status: Assignment["status"], note: string) {
  a.status = status;
  a.history.push({ status, note, at: iso(Date.now()) });
}

export const demoBountyApi: BountyApi = {
  async assess() {
    await wait(300);
  },
  async uploadMedia(file) {
    // Demo media stays in this browser as an object URL; nothing is uploaded.
    await wait(200);
    return {
      id: `local-${crypto.randomUUID().slice(0, 6)}`,
      url: URL.createObjectURL(file),
    };
  },
  async marketplace() {
    await wait();
    return store()
      .bounties.filter((b) => b.status !== "draft")
      .map(publicBounty);
  },
  async bounty(id) {
    await wait(200);
    const b = store().bounties.find((x) => x.id === id);
    if (!b) throw new Error("This bounty is no longer available.");
    return publicBounty(b);
  },
  async acceptInvitation() {
    await wait(200);
    throw new Error(
      "Invitations are part of the live service. Switch to LIVE to accept one.",
    );
  },
  async claim(id) {
    await wait(450);
    const d = store();
    const b = d.bounties.find((x) => x.id === id);
    if (!b) throw new Error("This bounty is no longer available.");
    const existing = d.assignments.find(
      (a) =>
        a.bountyId === id &&
        ["claimed", "pending", "clarification"].includes(a.status),
    );
    if (existing) return clone(existing);
    if (!b.eligibility.eligible)
      throw new Error(
        b.eligibility.reason || "You're not eligible for this bounty.",
      );
    if (b.slotsRemaining <= 0 || b.status !== "open")
      throw new Error("All slots have been claimed.");
    b.slotsRemaining -= 1;
    if (b.slotsRemaining === 0) b.status = "full";
    const now = Date.now();
    const a: Assignment = {
      id: `as-${crypto.randomUUID().slice(0, 8)}`,
      bountyId: id,
      status: "claimed",
      claimedAt: iso(now),
      expiresAt: iso(
        Math.min(new Date(b.deadline).getTime(), now + 2 * 3_600_000),
      ),
      history: [
        { status: "claimed", note: "Slot reserved for you.", at: iso(now) },
      ],
    };
    d.assignments.unshift(a);
    return clone(a);
  },
  async assignments() {
    await wait(250);
    return clone(store().assignments);
  },
  async material(assignmentId) {
    await wait(200);
    const d = store();
    const a = d.assignments.find((x) => x.id === assignmentId);
    const b = a && d.bounties.find((x) => x.id === a.bountyId);
    if (!b) throw new Error("Assignment not found.");
    return publicBounty(b);
  },
  async consent() {
    /* Demo: consent is held in the profile only. */
  },
  async event() {
    /* Demo: playback events are not stored. */
  },
  async submit(id, answers) {
    await wait(600);
    const d = store();
    const a = d.assignments.find((x) => x.id === id);
    if (!a) throw new Error("Assignment not found.");
    if (a.status !== "claimed")
      throw new Error("This assignment was already submitted.");
    const b = d.bounties.find((x) => x.id === a.bountyId)!;
    a.answers = answers;
    a.submittedAt = iso(Date.now());
    push(a, "pending", "Submitted. Awaiting review.");
    d.wallet.pending += b.pointsPerReview;
    const text = String(
      answers.detail ??
        Object.values(answers).find(
          (v) => typeof v === "string" && v.length > 3,
        ) ??
        "",
    );
    const review: ReviewSubmission = {
      id: `R-${a.id.slice(3, 9)}`,
      assignmentId: a.id,
      bountyId: b.id,
      bountyTitle: b.title,
      participant: "You (demo fan)",
      submittedAt: a.submittedAt,
      answers: b.questionnaire.map((q) => ({
        prompt: q.prompt,
        answer: answerText(q, answers[q.id]),
      })),
      status: "pending",
      assessment: null,
      history: [],
    };
    d.reviews.unshift(review);
    // The quality agent assesses asynchronously, like the real backend.
    setTimeout(() => {
      review.assessment = assess(text);
    }, 2500);
    return clone(a);
  },
  async clarify(id, text) {
    await wait();
    const d = store();
    const a = d.assignments.find((x) => x.id === id);
    if (!a) throw new Error("Assignment not found.");
    a.clarification = text;
    push(a, "pending", "Clarification added. Back in review.");
    const b = d.bounties.find((x) => x.id === a.bountyId);
    if (b) d.wallet.pending += b.pointsPerReview;
    const r = d.reviews.find((x) => x.assignmentId === id);
    if (r) {
      r.status = "pending";
      r.answers.push({ prompt: "Clarification", answer: text });
    }
    return clone(a);
  },
  async appeal(id, reason) {
    await wait();
    const a = store().assignments.find((x) => x.id === id);
    if (!a) throw new Error("Assignment not found.");
    a.appeal = reason;
    push(a, "appealed", "Appeal received. A person will review it.");
    return clone(a);
  },
  async wallet() {
    await wait(250);
    return clone(store().wallet);
  },
  async rewards() {
    await wait(250);
    return clone(store().rewards);
  },
  async redemptions() {
    await wait(200);
    return clone(store().redemptions);
  },
  async redeem(rewardId) {
    await wait(700);
    const d = store();
    const r = d.rewards.find((x) => x.id === rewardId);
    if (!r || !r.available)
      throw new Error(r?.unavailableReason || "This reward is unavailable.");
    if (d.wallet.available < r.cost)
      throw new Error("Not enough points for this reward.");
    d.wallet.available -= r.cost;
    const at = iso(Date.now());
    d.wallet.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 6)}`,
      type: "redemption",
      points: -r.cost,
      label: `Redeemed · ${r.title}`,
      at,
      status: "confirmed",
    });
    const red: Redemption = {
      id: `rd-${crypto.randomUUID().slice(0, 6)}`,
      rewardId,
      title: r.title,
      cost: r.cost,
      code: `DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      at,
      status: "confirmed",
      demo: true,
    };
    d.redemptions.unshift(red);
    return { redemption: clone(red), wallet: clone(d.wallet) };
  },
  async creatorBounties() {
    await wait(300);
    const d = store();
    return d.bounties
      .filter((b) => b.owner === OWNER)
      .map((b) => creatorView(b, d));
  },
  async createBounty(draft: BountyDraft) {
    await wait(700);
    const d = store();
    if (!draft.media) throw new Error("Add the creative material first.");
    const b: Owned = {
      id: `b-${crypto.randomUUID().slice(0, 8)}`,
      owner: OWNER,
      createdAt: iso(Date.now()),
      title: draft.title,
      task: draft.instructions,
      objective: draft.objective,
      creator: { name: "You", visible: true },
      media: draft.media,
      actions: [
        "Review the material",
        `Answer ${draft.questionnaire.length} short questions`,
      ],
      estMinutes: Math.max(1, Math.round(draft.questionnaire.length * 0.6)),
      pointsPerReview: draft.pointsPerReview,
      slotsTotal: draft.participants,
      slotsRemaining: draft.participants,
      deadline: new Date(draft.deadline).toISOString(),
      category: "Creator",
      eligibility: { criteria: draft.criteria, eligible: true },
      questionnaire: draft.questionnaire,
      status: "open",
      demo: true,
    };
    d.bounties.unshift(b);
    return creatorView(b, d);
  },
  async results(id) {
    await wait(300);
    const d = store();
    const b = d.bounties.find((x) => x.id === id);
    if (!b) throw new Error("Bounty not found.");
    const valid = d.reviews.filter(
      (r) => r.bountyId === id && r.status === "approved",
    );
    const questions = b.questionnaire.map((q) => {
      const answers = valid.map(
        (r) => r.answers.find((a) => a.prompt === q.prompt)?.answer ?? "",
      );
      if (q.type === "text")
        return {
          id: q.id,
          prompt: q.prompt,
          type: q.type,
          quotes: answers.filter(Boolean).slice(0, 4),
        };
      if (q.type === "scale") {
        const nums = answers
          .map((a) => parseFloat(a))
          .filter((n) => !Number.isNaN(n));
        return {
          id: q.id,
          prompt: q.prompt,
          type: q.type,
          mean: nums.length
            ? nums.reduce((s, n) => s + n, 0) / nums.length
            : undefined,
        };
      }
      return {
        id: q.id,
        prompt: q.prompt,
        type: q.type,
        counts: (q.options || []).map((o) => ({
          option: o,
          n: answers.filter((a) => a.split(", ").includes(o)).length,
        })),
      };
    });
    const res: BountyResults = {
      bountyId: id,
      validated: valid.length,
      questions,
      provenance: "demo",
    };
    return res;
  },
  async reviews() {
    await wait(300);
    const d = store();
    const mine = new Set(
      d.bounties.filter((b) => b.owner === OWNER).map((b) => b.id),
    );
    return clone(d.reviews.filter((r) => mine.has(r.bountyId)));
  },
  async decide(id, decision: HumanDecision, reason) {
    await wait(450);
    const d = store();
    const r = d.reviews.find((x) => x.id === id);
    if (!r) throw new Error("Review not found.");
    const status =
      decision === "accept"
        ? "approved"
        : decision === "clarify"
          ? "clarification"
          : "rejected";
    const at = iso(Date.now());
    r.status = status;
    r.history.push({ status, note: reason, at });
    const a = d.assignments.find((x) => x.id === r.assignmentId);
    const b = d.bounties.find((x) => x.id === r.bountyId);
    if (a && b) {
      const wasPending = a.status === "pending";
      a.decision = { reason, reasonCode: r.assessment?.reasonCodes[0], at };
      push(a, status, reason);
      if (wasPending)
        d.wallet.pending = Math.max(0, d.wallet.pending - b.pointsPerReview);
      if (status === "approved") {
        a.pointsAwarded = b.pointsPerReview;
        d.wallet.available += b.pointsPerReview;
        d.wallet.lifetime += b.pointsPerReview;
        d.wallet.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 6)}`,
          type: "review_approved",
          points: b.pointsPerReview,
          label: `Validated review · ${b.title}`,
          at,
          status: "confirmed",
        });
      }
    }
    return clone(r);
  },
};

/** Demo-only shortcut used on the fan receipt: performs the creator's
 *  decision on this tab's demo backend. */
export async function demoDecideForAssignment(
  assignmentId: string,
  decision: HumanDecision,
) {
  const r = store().reviews.find((x) => x.assignmentId === assignmentId);
  if (!r) throw new Error("Review not found.");
  const reasons = {
    accept: "Specific, complete feedback. Accepted by the creator.",
    clarify:
      "Please add one concrete detail about the material. Positive or negative is fine.",
    reject:
      "The open answer does not describe the material. You can appeal this decision.",
  };
  return demoBountyApi.decide(r.id, decision, reasons[decision]);
}
