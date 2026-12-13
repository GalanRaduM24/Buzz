// One contract for every provider. The LLM fills these shapes in a single
// call; the frontend maps them 1:1 onto the Overview, Posts, HitLab and
// Pulse views. Unknown numbers are null, never guessed.
import { z } from "zod";

const platform = z.enum([
  "youtube",
  "instagram",
  "tiktok",
  "x",
  "twitch",
  "facebook",
]);
const sentiment = z.enum(["positive", "mixed", "negative"]);
const priority = z.enum(["high", "medium", "low"]);
const kind = z.enum(["observed", "estimate", "hypothesis"]);
const sourceUrl = z.url({ protocol: /^https?$/ });
const percent = z.number().min(0).max(100);
const link = z.object({ label: z.string(), url: sourceUrl });

const segment = z.object({
  name: z.string(),
  platforms: z
    .array(platform)
    .describe(
      "Required. Platforms from the channel list where this segment is evidenced; [] when none is specific.",
    ),
  kind,
  share: z
    .number()
    .nullable()
    .describe(
      "Audience percentage only when a source or a concrete sample supports it. Otherwise null; do not guess.",
    ),
  growth: z
    .number()
    .nullable()
    .describe(
      "Growth over 90 days only when comparable dated evidence supports it; otherwise null.",
    ),
  detail: z.string().describe("One sentence with the concrete evidence."),
});

export const creatorReport = z.object({
  status: z.enum(["ok", "insufficient_data"]),
  overview: z.object({
    name: z.string(),
    role: z
      .string()
      .describe(
        "Short noun phrase, e.g. 'Romanian influencer and entrepreneur'.",
      ),
    asOf: z.string().describe("Date of the research, e.g. '12 Dec 2026'."),
    channels: z.array(
      z.object({
        platform,
        handle: z.string(),
        followers: z
          .number()
          .nullable()
          .describe(
            "Latest public follower/subscriber count. null when not found.",
          ),
        source: z.string().nullable(),
      }),
    ),
    mainAudience: z
      .array(segment)
      .describe("Exactly the top 3 audience segments."),
    emergingAudience: z
      .array(segment)
      .describe("Exactly 2 segments with the highest growth potential."),
    discussions: z
      .array(
        z.object({
          title: z.string(),
          summary: z.string(),
          sentiment,
          sources: z.array(z.string()).describe("Publisher names."),
          link: link
            .nullable()
            .describe("The best URL to read this discussion."),
        }),
      )
      .describe(
        "At most 5, the most important recent conversations about the creator.",
      ),
    views: z
      .array(
        z.object({
          month: z.string().describe("Three-letter month, e.g. 'Jun'."),
          platform,
          views: z.number().nullable(),
        }),
      )
      .describe(
        "Monthly views for the last 6 months, only from a cited source (e.g. vidIQ, Social Blade). Empty when not found.",
      ),
    viewsNote: z
      .string()
      .describe("Where the view numbers come from, or why they are missing."),
    reactions: z
      .array(
        z.object({
          month: z.string(),
          positive: z.number(),
          mixed: z.number(),
          negative: z.number(),
          event: z
            .string()
            .nullable()
            .describe("The public event that drove the tone that month."),
        }),
      )
      .describe(
        "Tone of comments and coverage for the same 6 months; each row sums to 100.",
      ),
    reactionsNote: z.string(),
    conclusion: z.string().describe("At most two sentences."),
    tips: z
      .array(z.object({ title: z.string(), detail: z.string(), priority }))
      .describe("3 to 5 concrete improvements."),
    sources: z.array(link).describe("Every source used, max 12."),
  }),
  posts: z
    .array(
      z.object({
        platform,
        title: z.string(),
        url: sourceUrl.nullable(),
        publishedAt: z.string().describe("ISO date (YYYY-MM-DD)."),
        durationSec: z.number().nullable(),
        views: z.number().nullable(),
        likes: z.number().nullable(),
        comments: z.number().nullable(),
        sentiment: z
          .object({
            positive: percent,
            neutral: percent,
            negative: percent,
          })
          .nullable()
          .describe(
            "Comment sentiment percentages only when a concrete comment sample supports them; otherwise null.",
          ),
        summary: z
          .string()
          .describe("How the post is going and how it is perceived."),
        keyMoments: z.array(z.object({ time: z.string(), note: z.string() })),
        themes: z
          .array(
            z.object({
              label: z.string(),
              share: percent
                .nullable()
                .describe(
                  "Share only when counted in a concrete sample; otherwise null.",
                ),
              sentiment,
              example: z.string(),
            }),
          )
          .describe(
            "Common ideas in the comments or coverage. example is a short paraphrase, not an invented quote.",
          ),
        flag: z
          .string()
          .nullable()
          .describe(
            "A worrying pattern, e.g. a group feeling offended. null if none.",
          ),
        status: z.enum(["rising", "ok", "watch", "alert"]),
        headline: z.string().describe("The advice in one line."),
        advice: z
          .string()
          .describe(
            "What to do now: continue, follow up fast, respond, or delete and apologise, with why.",
          ),
      }),
    )
    .describe(
      "The most recent real posts found across the channels, newest first, max 8.",
    ),
});

export const hitlabReport = z.object({
  score: z
    .number()
    .min(0)
    .max(100)
    .describe(
      "Estimated creative readiness, 0-100: 75+ publish (or film) it, 60-74 fix first, below 60 hold.",
    ),
  summary: z.string(),
  hook: z.object({
    verdict: z.string(),
    detail: z.string(),
    confidence: z.enum(["low", "medium", "high"]),
  }),
  observations: z.array(
    z.object({
      kind: z.enum([
        "hook",
        "retention-risk",
        "strong-moment",
        "hotspot",
        "mismatch",
      ]),
      title: z.string(),
      detail: z.string(),
      confidence: z.enum(["low", "medium", "high"]),
      startSec: z
        .number()
        .nullable()
        .describe(
          "Only when the timestamp is known from the page (chapters, description).",
        ),
      uncertainty: z.string(),
    }),
  ),
  audience: z.object({
    existing: z.array(
      z.object({
        segment: z.string(),
        fit: percent
          .nullable()
          .describe(
            "Estimated fit only when defensible from supplied audience evidence; otherwise null.",
          ),
        note: z.string(),
      }),
    ),
    expansion: z.array(
      z.object({ segment: z.string(), rationale: z.string() }),
    ),
    mismatch: z.array(z.object({ segment: z.string(), rationale: z.string() })),
  }),
  competitive: z.array(
    z.object({
      title: z.string(),
      note: z.string(),
      url: z.string().nullable(),
    }),
  ),
  recommendations: z.array(
    z.object({ priority, action: z.string(), rationale: z.string() }),
  ),
  humanTestingQuestions: z.array(z.string()),
  limitations: z.array(z.string()),
});

export const pulseReport = z.object({
  story: z.object({ headline: z.string(), dek: z.string() }),
  conclusion: z.string(),
  reaction: z
    .object({
      summary: z.string(),
      positive: z.number(),
      neutral: z.number(),
      negative: z.number(),
    })
    .nullable(),
  observations: z.array(z.string()),
  narratives: z.array(
    z.object({
      title: z.string(),
      summary: z.string(),
      share: z.number().nullable(),
      evidence: z.array(
        z.object({
          source: z.string(),
          url: sourceUrl.nullable(),
          excerpt: z.string(),
          at: z.string().nullable(),
        }),
      ),
    }),
  ),
  momentum: z.array(
    z.object({
      label: z.string(),
      value: z.number(),
      previous: z.number().nullable(),
    }),
  ),
  signals: z.array(
    z.object({
      label: z.string(),
      direction: z.enum(["up", "down", "flat"]),
      strength: z.enum(["low", "medium", "high"]),
    }),
  ),
  opportunities: z.array(z.string()),
  risks: z.array(z.string()),
  recommendations: z.array(z.string()),
});

/** JSON Schema for strict tools / response schemas: drops keywords the
 *  providers reject (numeric/length bounds); zod still validates. */
export function jsonSchema(schema) {
  const drop = new Set([
    "$schema",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "minLength",
    "maxLength",
    "minItems",
    "maxItems",
    "pattern",
    "format",
  ]);
  const clean = (node) => {
    if (Array.isArray(node)) return node.map(clean);
    if (!node || typeof node !== "object") return node;
    return Object.fromEntries(
      Object.entries(node)
        .filter(([k]) => !drop.has(k))
        .map(([k, v]) => [k, clean(v)]),
    );
  };
  return clean(z.toJSONSchema(schema));
}

export const channelInput = z.object({
  platform,
  handle: z.string().min(1).max(80),
  url: z.string().max(300),
});

export const input = {
  creator: z.object({ channels: z.array(channelInput).min(1).max(8) }),
  hitlab: z
    .object({
      image: z
        .string()
        .max(14 * 1024 * 1024)
        .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
        .optional(),
      // No link = a video idea that is not filmed yet.
      link: z.string().url().max(500).optional(),
      title: z.string().max(200).default(""),
      objective: z.string().max(3000).default(""),
      context: z.string().max(3000).default(""),
      channels: z.array(channelInput).max(8).default([]),
    })
    .refine(
      (v) => v.link || v.context || v.image,
      "Send a link or describe the idea.",
    ),
  pulse: z.object({
    query: z.string().min(2).max(300),
    channels: z.array(channelInput).max(8).default([]),
  }),
};
