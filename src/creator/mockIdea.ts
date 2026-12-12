// Simulated answer for an idea: simple word rules checked against the
// comment themes of the creator’s posts. A real backend would use a model.
import { hash } from "./mock";
import type { Idea, IdeaResult, Post, Sentiment } from "./types";

export interface Signal {
  /** The rule applies when the idea or title matches this… */
  when: RegExp;
  /** …and does not match this. */
  unless?: RegExp;
  /** Above zero: a reason to like the idea. Below zero: an objection. */
  points: number;
  who: string;
  why: string;
  /** Label of the comment theme that backs it up. */
  theme?: string;
  improve?: string;
  opinion: string;
  tone: Sentiment;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function mockIdea(
  idea: Idea,
  signals: Signal[],
  posts: Post[],
): IdeaResult {
  const text = `${idea.title} ${idea.text}`;
  const hits = signals
    .filter((s) => s.when.test(text) && !s.unless?.test(text))
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const themes = posts.flatMap((p) => p.themes);
  const reactions = (keep: (s: Signal) => boolean) =>
    hits.filter(keep).map((s) => ({
      who: s.who,
      why: s.why,
      comment: themes.find((t) => t.label === s.theme)?.comments[0].text,
    }));
  const likes = reactions((s) => s.points > 0);
  const objections = reactions((s) => s.points < 0);
  const score = Math.max(
    15,
    Math.min(
      95,
      55 +
        hits.reduce((n, s) => n + s.points, 0) +
        (idea.thumbnail ? 3 : 0) +
        (hash(text) % 4),
    ),
  );

  const verdict = !hits.length
    ? "Your comments say little about this topic. Add more detail, or treat this as a weak signal."
    : score >= 75
      ? `Strong idea. ${likes[0].who} have a clear reason to watch${objections.length ? ", and the objections are easy to answer" : ", and nothing in your comments speaks against it"}.`
      : objections.length
        ? `${score >= 55 ? "Promising, with one thing to solve first" : "Risky as it is"}. ${objections[0].who} have a clear reason to object.`
        : `Promising. ${likes[0].who} would watch, but the idea needs a stronger hook.`;

  const improve =
    hits.find((s) => s.points < 0 && s.improve)?.improve ??
    (!idea.thumbnail
      ? "Add a thumbnail. Viewers see it before they read the title."
      : idea.title.length > 55
        ? "Shorten the title to under 55 characters, so phones show all of it."
        : "End with a question, so viewers ask for the next one.");

  // Shares add up to 100; the rest of the viewers wait and see.
  const voices = hits.slice(0, 4);
  const total = voices.reduce((n, s) => n + Math.abs(s.points), 0) + 8;
  const opinions: IdeaResult["opinions"] = voices.map((s) => ({
    text: s.opinion,
    tone: s.tone,
    share: Math.round((Math.abs(s.points) / total) * 100),
  }));
  opinions.push({
    text: "No strong opinion yet. They wait to see the video.",
    tone: "mixed",
    share: 100 - opinions.reduce((n, o) => n + o.share, 0),
  });

  return {
    id: crypto.randomUUID(),
    idea,
    createdAt: Date.now(),
    score,
    verdict,
    improve,
    likes,
    objections,
    opinions: opinions.sort((a, b) => b.share - a.share),
  };
}

/** Why the first result beats the others, in one sentence. */
export function reasonFor(best: IdeaResult, others: IdeaResult[]): string {
  const lead = best.score - Math.max(...others.map((o) => o.score));
  if (!lead) return "The best scores are equal, so trust your own taste.";
  if (lead < 5)
    return `It is close, only ${lead} ahead, so trust your own taste too.`;
  const fewest = Math.min(...others.map((o) => o.objections.length));
  const like = best.likes[0]
    ? ` ${best.likes[0].who} will like it: ${lower(best.likes[0].why)}`
    : "";
  if (!best.objections.length && fewest > 0)
    return `It is the only version without a clear objection.${like}`;
  if (best.objections.length < fewest)
    return `It draws fewer objections than the others.${like}`;
  return `It gives more viewers a reason to watch.${like}`;
}
