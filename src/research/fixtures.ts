import { images } from "../data/fixtures";
import type { Experiment, QualityRecord, Variant } from "./types";
export const genres = [
  "Indie",
  "Alternative",
  "Pop",
  "Electronic",
  "Hip-hop",
  "R&B",
  "Rock",
  "Jazz",
  "Afrobeat",
  "Classical",
];
export const demoVariants: Variant[] = [
  {
    id: "a",
    name: "Emotion",
    image: images.artist,
    src: "/media/performance.mp4",
    type: "video",
    duration: 11,
  },
  {
    id: "b",
    name: "Curiosity",
    image: images.studio,
    src: "/media/performance.mp4",
    type: "video",
    duration: 11,
  },
  {
    id: "c",
    name: "Live take",
    image: images.crowd,
    src: "/media/performance.mp4",
    type: "video",
    duration: 11,
  },
];
export const experimentFixture: Experiment = {
  id: "after-hours",
  title: "After Hours / teaser test",
  objective:
    "Understand which teaser creates listening intent among adult indie listeners.",
  status: "Collecting",
  variants: demoVariants,
  question: "Would you listen to the full song?",
  metric: "Listening intent",
  genres: ["Indie", "Alternative"],
  age: "18–30",
  market: "Romania",
  language: "English",
  target: 200,
  threshold: 5,
  points: 100,
  budget: 4000,
  days: 7,
  strategy: "Fixed random",
  valid: 120,
  pending: 8,
  synthetic: true,
  createdAt: "2026-12-12",
};
export const experimentsFixture: Experiment[] = [
  experimentFixture,
  {
    ...experimentFixture,
    id: "cover-art",
    title: "Cover art / first look",
    status: "Draft",
    valid: 0,
    pending: 0,
    target: 100,
    variants: demoVariants.slice(0, 2),
    budget: 1200,
  },
  {
    ...experimentFixture,
    id: "summer",
    title: "Summer sessions",
    status: "Completed",
    valid: 100,
    pending: 0,
    target: 100,
    budget: 2000,
  },
];
export const opportunities = [
  {
    id: "after-hours",
    title: "A first listen, before everyone else.",
    subtitle: "A private music teaser. Your honest first impression.",
    artist: "Unreleased / private research",
    image: images.artist,
    genre: "Indie",
    type: "Video teaser",
    duration: "11 sec",
    time: "~1 minute",
    questions: 4,
  },
  {
    id: "cover-art",
    title: "The artwork before the album.",
    subtitle: "What does a first impression sound like?",
    artist: "Independent artist / private research",
    image: images.vinyl,
    genre: "Alternative",
    type: "Cover artwork",
    duration: "Image test",
    time: "~2 minutes",
    questions: 4,
  },
  {
    id: "summer",
    title: "A little closer to the live feeling.",
    subtitle: "Help shape the next live session.",
    artist: "New session / private research",
    image: images.crowd,
    genre: "Pop",
    type: "Video teaser",
    duration: "11 sec",
    time: "~1 minute",
    questions: 4,
  },
  {
    id: "visual-story",
    title: "A story in three frames.",
    subtitle: "An existing visual sequence. A fresh point of view.",
    artist: "Visual research / private test",
    image: images.sea,
    genre: "Alternative",
    type: "Image sequence",
    duration: "3 images",
    time: "~2 minutes",
    questions: 4,
  },
];
export const qualityFixture: QualityRecord[] = [
  {
    id: "R-128",
    status: "Needs human review",
    text: "Great song, I like the intro.",
    reason:
      "Similar wording appears in another response. This alone does not establish an invalid submission.",
    signals: [
      {
        label: "Task completion",
        value: "All required answers present",
        state: "pass",
      },
      {
        label: "Playback evidence",
        value: "10.4 / 11 seconds recorded",
        state: "pass",
      },
      {
        label: "Duplicate signal",
        value: "Repeated wording; uncertain match",
        state: "uncertain",
      },
      {
        label: "Response relevance",
        value: "Refers to the intro",
        state: "pass",
      },
    ],
    history: [],
  },
  {
    id: "R-126",
    status: "Needs clarification",
    text: "The chorus stood out, but I need to hear more.",
    reason:
      "Playback completion event is missing. Request clarification rather than assuming non-participation.",
    signals: [
      {
        label: "Task completion",
        value: "Required answers present",
        state: "pass",
      },
      {
        label: "Playback evidence",
        value: "Completion event missing",
        state: "missing",
      },
      {
        label: "Response relevance",
        value: "Specific to the clip",
        state: "pass",
      },
    ],
    history: [],
  },
  {
    id: "R-123",
    status: "Validated",
    text: "The vocal is good, but the edit feels rushed. I would not share it.",
    reason:
      "Specific, complete feedback. A negative opinion is equally eligible.",
    signals: [
      {
        label: "Task completion",
        value: "All required answers present",
        state: "pass",
      },
      { label: "Playback evidence", value: "11 / 11 seconds", state: "pass" },
      {
        label: "Response relevance",
        value: "Specific creative observations",
        state: "pass",
      },
    ],
    history: [],
  },
  {
    id: "R-119",
    status: "Invalid",
    text: "[Required response missing]",
    reason:
      "The required listening-intent question has no answer. The participant can clarify or appeal.",
    signals: [
      {
        label: "Required answers",
        value: "Listening intent missing",
        state: "missing",
      },
      {
        label: "Uncertainty",
        value: "Human review available",
        state: "uncertain",
      },
    ],
    history: [],
  },
  {
    id: "R-118",
    status: "Pending",
    text: "The opening is memorable. I would listen to the full track.",
    reason: "Awaiting the quality service.",
    signals: [
      {
        label: "Task completion",
        value: "Submitted; checks pending",
        state: "uncertain",
      },
    ],
    history: [],
  },
  {
    id: "R-117",
    status: "Appealed",
    text: "I watched the whole video; playback stopped registering.",
    reason:
      "Participant requests a human review of incomplete playback evidence.",
    signals: [
      {
        label: "Playback evidence",
        value: "Incomplete; participant disputes",
        state: "uncertain",
      },
    ],
    history: [],
  },
];
// Confirmed demonstration snapshots. UI loads these; it does not calculate rewards.
export const rewardSnapshots = {
  initial: {
    balance: 240,
    validated: 3,
    progress: 3,
    threshold: 5,
    pending: 0,
  },
  pending: {
    balance: 240,
    validated: 3,
    progress: 3,
    threshold: 5,
    pending: 1,
  },
  validated: {
    balance: 340,
    validated: 5,
    progress: 5,
    threshold: 5,
    pending: 0,
  },
};
export const resultVariants = [
  {
    name: "Emotion",
    yes: 28,
    n: 40,
    rate: 70,
    low: 55,
    high: 82,
    share: 18,
    completion: 36,
  },
  {
    name: "Curiosity",
    yes: 23,
    n: 40,
    rate: 57.5,
    low: 42,
    high: 71,
    share: 15,
    completion: 34,
  },
  {
    name: "Live take",
    yes: 19,
    n: 40,
    rate: 47.5,
    low: 33,
    high: 63,
    share: 12,
    completion: 32,
  },
];
