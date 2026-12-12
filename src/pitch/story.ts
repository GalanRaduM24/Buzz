export const scenes = [
  {
    id: "opening",
    title: "Opening",
    note: "Open with the question every creator faces. What happens when this goes public?",
  },
  {
    id: "noise",
    title: "The noise",
    note: "Comments and analytics are spread across platforms. Teams have to find patterns by hand.",
  },
  {
    id: "past",
    title: "Understand the past",
    note: "Creator Intelligence brings audience segments, growth opportunities, posts, public discussions, and trends into one workflow.",
  },
  {
    id: "present",
    title: "Monitor the present",
    note: "Use the example comments to show how a recurring theme becomes a recommendation with evidence.",
  },
  {
    id: "future",
    title: "Test the future",
    note: "Scrub the clip, then show why modeled retention and measured feedback are labeled separately.",
  },
  {
    id: "bounties",
    title: "Human intelligence",
    note: "A creator launches a private test. People take part and earn points for validated feedback.",
  },
  {
    id: "impact",
    title: "Who it helps",
    note: "Creators make decisions, managers identify opportunities, and fans get rewarded for their attention.",
  },
  {
    id: "model",
    title: "The business model",
    note: "Creators pay for research. Participants provide feedback and earn rewards. HitLab connects both sides.",
  },
  {
    id: "launch",
    title: "Launch HitLab",
    note: "End on the promise, then open the live product for the demonstration.",
  },
] as const;

export const comments = [
  "I almost skipped the intro.",
  "That second hook pulled me back.",
  "The vocal gets buried at the start.",
  "I’d replay it from the first hook.",
  "Bring the voice in sooner.",
  "That transition is the best part.",
];

export const bountySteps = [
  {
    short: "Launch",
    title: "Open a research bounty",
    detail: "The creator defines the question and shares a private test.",
    stamp: "BRIEF ISSUED",
  },
  {
    short: "Discover",
    title: "Find the opportunity",
    detail: "A participant finds a bounty that fits their interests.",
    stamp: "ENTRY OPEN",
  },
  {
    short: "Watch",
    title: "Watch the content",
    detail: "The participant experiences the clip before it goes public.",
    stamp: "SCREENING",
  },
  {
    short: "Respond",
    title: "Submit specific feedback",
    detail:
      "The participant explains what worked and where they lost interest.",
    stamp: "RESPONSE FILED",
  },
  {
    short: "Validate",
    title: "Assess relevance with Gemini",
    detail:
      "Gemini assesses whether the response addresses the task and references the content.",
    stamp: "RELEVANCE CHECK",
  },
  {
    short: "Earn",
    title: "Earn points",
    detail: "Validated participation earns points in the participant’s wallet.",
    stamp: "POINTS CREDITED",
  },
  {
    short: "Redeem",
    title: "Unlock rewards",
    detail: "Participants can exchange their points for available rewards.",
    stamp: "REWARD ACCESS",
  },
];

export const audiences = [
  {
    name: "Creators",
    copy: "Make better creative decisions before committing resources.",
  },
  {
    name: "Managers",
    copy: "Understand audience reactions and identify emerging opportunities.",
  },
  { name: "Fans", copy: "Get rewarded for contributing meaningful feedback." },
];

export const hotspots = [
  {
    time: 0,
    label: "Opening",
    detail:
      "Check whether the first frame gives viewers a reason to keep watching.",
  },
  {
    time: 4,
    label: "Visual change",
    detail: "Ask viewers what they notice when the framing changes.",
  },
  {
    time: 8,
    label: "Replay cue",
    detail:
      "Compare this moment with the timestamps viewers choose to revisit.",
  },
];
