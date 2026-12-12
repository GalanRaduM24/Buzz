// Supplied, synthetic research observations and associations. No retention analysis is performed here.
export const retentionFixture = {
  all: {
    label: "All eligible listeners",
    n: [40, 40, 40],
    counts: [
      [40, 39, 38, 38, 36, 35, 34, 32, 28, 27, 26, 26],
      [40, 40, 39, 39, 38, 37, 36, 34, 33, 32, 31, 30],
      [40, 38, 36, 35, 33, 32, 30, 28, 27, 26, 25, 24],
    ],
    average: [8.2, 8.8, 7.4],
    replays: [7, 9, 4],
    skips: [8, 5, 11],
  },
  indie: {
    label: "Indie listeners",
    n: [24, 22, 25],
    counts: [
      [24, 24, 23, 23, 22, 21, 20, 19, 17, 17, 16, 16],
      [22, 22, 22, 21, 21, 20, 20, 20, 19, 19, 18, 18],
      [25, 24, 23, 22, 21, 20, 19, 18, 17, 16, 16, 15],
    ],
    average: [8.4, 9.1, 7.6],
    replays: [5, 6, 3],
    skips: [4, 2, 6],
  },
};
export const retentionEvents = [
  {
    time: 3,
    title: "The opening holds attention",
    type: "Opening hook",
    observation: "38 of 40 viewers remain at second 3 in variant A.",
    evidence: "95% retention · n=40 · synthetic playback observations",
    quote: "“The first two seconds made me curious about the song.”",
    support: "4 / 40 participants mentioned the opening.",
    hypothesis: "The immediate vocal may be helping establish a connection.",
    recommendation:
      "Keep the opening concise when you upload your next creative.",
    confidence: "Preliminary association",
  },
  {
    time: 8,
    title: "A moment worth a closer listen",
    type: "Audience drop-off",
    observation:
      "Variant A drops from 32 to 28 viewers between seconds 7 and 8.",
    evidence: "4 / 40 viewers leave in this interval · synthetic observations",
    quote: "“I liked the voice, but the introduction felt a little long.”",
    support: "6 / 40 participants mentioned introduction length.",
    hypothesis:
      "The extended setup may contribute to viewers leaving. This is an association, not proof of cause.",
    recommendation:
      "Test an independently prepared version that reaches the chorus sooner.",
    confidence: "Uncertain · small sample",
  },
  {
    time: 9,
    title: "A transition people return to",
    type: "Replay interest",
    observation: "7 of 40 participants replayed the transition in variant A.",
    evidence:
      "7 unique replaying participants / 40 · synthetic playback events",
    quote: "“That transition made me want to listen again.”",
    support: "3 / 40 responses refer to this transition.",
    hypothesis:
      "The transition may be a strong point of interest for part of the audience.",
    recommendation:
      "Compare this moment with the same transition in another uploaded variant.",
    confidence: "Exploratory association",
  },
];
