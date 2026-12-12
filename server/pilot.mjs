import { createReadStream } from "node:fs";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createUser, openDatabase } from "./database.mjs";
import { Media } from "./media.mjs";
import { Workflow } from "./workflow.mjs";
import { pilotPaths } from "./pilot-paths.mjs";

const ffmpeg = promisify(execFile);

// Original abstract sequences. No stock footage, voices, characters, or licensed music.
const clips = [
  {
    name: "Signal Garden — fast opening.mp4", background: "0x101a2b", audio: 440,
    filter: [
      "drawbox=x=44:y=43:w=232:h=94:color=0x70ddc9:t=fill:enable='between(t,0,2.4)'",
      "drawbox=x=72:y=57:w=64:h=64:color=0xfcb270:t=fill:enable='between(t,2.4,6.0)'",
      "drawbox=x=184:y=57:w=64:h=64:color=0x8dc5ff:t=fill:enable='between(t,2.4,6.0)'",
      "drawbox=x=118:y=48:w=84:h=84:color=0xfcb270:t=fill:enable='gte(t,6)'",
    ].join(","),
    transcript: "Original abstract motion study. No dialogue. A wide mint block appears immediately on navy, followed at 2.4 seconds by an orange and a blue square, then a single central orange square from 6 seconds. One soft 440 Hz tone fades in and out.",
  },
  {
    name: "Signal Garden — slow reveal.mp4", background: "0x18152c", audio: 330,
    filter: [
      "drawbox=x=144:y=74:w=32:h=32:color=0xc4a2ff:t=fill:enable='between(t,0.8,4.0)'",
      "drawbox=x=110:y=40:w=100:h=100:color=0xc4a2ff:t=7:enable='between(t,4.0,7.5)'",
      "drawbox=x=52:y=62:w=216:h=56:color=0x93edc6:t=fill:enable='gte(t,7.5)'",
    ].join(","),
    transcript: "Original abstract motion study. No dialogue. A purple square appears after a short dark opening, becomes a larger purple outline at 4 seconds, then a wide green rectangle appears at 7.5 seconds. One soft 330 Hz tone fades in and out.",
  },
];

export async function makePilotClip(path, index) {
  const clip = clips[index];
  await ffmpeg(process.env.FFMPEG_PATH || "ffmpeg", [
    "-v", "error", "-f", "lavfi", "-i", `color=c=${clip.background}:s=320x180:r=24:d=10`,
    "-f", "lavfi", "-i", `sine=frequency=${clip.audio}:sample_rate=44100:duration=10`,
    "-vf", clip.filter, "-af", "volume=0.15,afade=in:d=0.5,afade=out:st=8:d=2",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", "-shortest", path,
  ], { timeout: 30_000 });
  return clip;
}

const plans = [
  { title: "Test the opening hook", asset: 0, instructions: "Watch once. Describe what caught your attention and when.",
    questions: [{ id: "opening", prompt: "What did you first notice, and about when?", type: "text", required: true },
      { id: "hook", prompt: "How engaging was the opening from 1 to 5?", type: "rating", required: true }] },
  { title: "Review the slow reveal", asset: 1, instructions: "Describe how the timing affects the reveal and suggest one edit.",
    questions: [{ id: "timing", prompt: "Which moment felt too slow or too fast? Explain.", type: "text", required: true },
      { id: "change", prompt: "Choose the strongest improvement.", type: "choice", required: true, options: ["Earlier reveal", "Stronger sound cue", "Keep current pacing"] }] },
  { title: "Check visual and sound fit", asset: 0, instructions: "Listen with sound on if available. Explain how sound and picture work together.",
    questions: [{ id: "sound", prompt: "What did the soundtrack add or take away? Mention one moment.", type: "text", required: true },
      { id: "fit", prompt: "Rate the fit of sound and visuals from 1 to 5.", type: "rating", required: true }] },
];

export async function seedPilot(paths = pilotPaths()) {
  await mkdir(paths.directory, { recursive: true, mode: 0o700 });
  try {
    await stat(paths.credentials);
    return paths.credentials;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const staging = await mkdtemp(join(tmpdir(), "hitlab-pilot-media-"));
  const db = openDatabase(paths.dbPath);
  try {
    const seedLock = db.run("INSERT OR IGNORE INTO live_settings VALUES ('pilot_seed_started', 'true')").changes === 1;
    if (!seedLock) throw new Error("Pilot setup already started. Use a fresh LIVE_PILOT_DIR if a prior setup failed.");
    const workflow = new Workflow(db);
    const media = new Media(db, paths.mediaDirectory);
    const creator = createUser(db, { displayName: "Signal Garden", role: "creator", seeded: true, budgetPoints: 1800 });
    const testers = ["Pilot tester A", "Pilot tester B", "Pilot tester C", "Pilot tester D", "Pilot tester E"]
      .map(displayName => createUser(db, { displayName, role: "tester", seeded: true }));
    const assets = [];
    for (const index of clips.keys()) {
      const path = join(staging, `pilot-${index}.mp4`);
      const clip = await makePilotClip(path, index);
      assets.push(await media.ingest(creator.id, createReadStream(path), { name: clip.name, mimeType: "video/mp4", seeded: true }));
    }
    const experiments = plans.map((plan, index) => {
      const experiment = workflow.createExperiment(creator, {
        title: plan.title, assetId: assets[plan.asset].id, instructions: plan.instructions,
        materialTranscript: clips[plan.asset].transcript, questionnaire: plan.questions,
        bounty: {
          title: plan.title, description: "Private HitLab pilot using an original short abstract video.",
          instructions: plan.instructions, eligibility: "Invited pilot participants who can watch the clip.",
          estimatedMinutes: 3, pointsPerReview: 50 + 10 * index, maxParticipants: 5,
          deadline: new Date(Date.now() + 14 * 86400_000).toISOString(), visibility: "private",
          approval: "human", minimumPlaybackPercent: 50, approvalRequirements: "Answer every required question with specific feedback.",
        },
      }, true);
      const published = workflow.publish(creator, experiment.id);
      return {
        title: plan.title, experimentId: experiment.id, bountyId: experiment.bounty.id,
        invitationToken: published.invitationToken, invitationPath: published.invitationPath,
      };
    });
    await writeFile(paths.credentials, JSON.stringify({ creator, testers, assets, experiments }, null, 2) + "\n", { mode: 0o600, flag: "wx" });
    return paths.credentials;
  } finally {
    db.close();
    await rm(staging, { recursive: true, force: true });
  }
}
