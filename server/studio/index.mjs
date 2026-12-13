import { z } from "zod";
import { hash } from "../database.mjs";
import { LiveError } from "../errors.mjs";
import { output } from "../contracts.mjs";
import { ClaudeStudio } from "./claude.mjs";
import { GeminiStudio } from "./gemini.mjs";
import { creatorTask, hitlabTask, pulseTask } from "./prompts.mjs";
import { creatorReport, hitlabReport, pulseReport } from "./schema.mjs";
import { canFailover, settings } from "./runtime.mjs";
import { strategyReport, strategyTask } from "./strategy.mjs";

const TTL = 30 * 60_000;
const commentReport = z.object({
  result: output.content,
  sources: z
    .array(
      z.object({
        id: z.string(),
        url: z.url({ protocol: /^https$/ }),
        title: z.string(),
      }),
    )
    .max(12),
});
const creatorTool = z.object({
  status: creatorReport.shape.status,
  ...creatorReport.shape.overview.shape,
  posts: creatorReport.shape.posts,
});

export class Studio {
  constructor(env = process.env) {
    const config = settings(env);
    this.gemini = new GeminiStudio(env);
    this.claude = new ClaudeStudio(env);
    this.provider = config.provider === "claude" ? this.claude : this.gemini;
    this.cache = new Map();
    this.cooldown = new Map();
  }
  status() {
    return {
      provider: this.provider.name,
      configured: this.provider.configured,
      model: this.provider.model,
      multimodal: {
        provider: "gemini",
        configured: this.gemini.configured,
        model: this.gemini.model,
      },
    };
  }
  async cached(key, run, refresh = false) {
    const hit = this.cache.get(key);
    if (hit && (!hit.done || (!refresh && Date.now() - hit.at < TTL)))
      return hit.value;
    const entry = { at: Date.now(), done: false, value: null };
    entry.value = Promise.resolve()
      .then(run)
      .then((value) => {
        entry.done = true;
        entry.at = Date.now();
        return value;
      })
      .catch((error) => {
        if (this.cache.get(key) === entry) this.cache.delete(key);
        throw error;
      });
    this.cache.set(key, entry);
    // Bound a local preview's cache; never evict a running request.
    if (this.cache.size > 100)
      for (const [id, item] of this.cache) {
        if (item.done) {
          this.cache.delete(id);
          break;
        }
      }
    return entry.value;
  }
  /** The other text provider, when configured. */
  alternate(provider) {
    const other = provider === this.claude ? this.gemini : this.claude;
    return other.configured ? other : null;
  }
  /**
   * One logical operation = at most two provider attempts: the primary, then
   * (on rate limit, overload, 5xx, network, timeout, auth/quota, truncated or
   * invalid output) the configured alternate. Never both at once. Both return
   * the same validated contract; meta records who produced the result.
   */
  async generate(
    task,
    schema,
    { provider = this.provider, fallback = true, ...options } = {},
  ) {
    const backup = fallback ? this.alternate(provider) : null;
    try {
      // Claude may fix schema violations once, in the same conversation, with
      // the exact failing fields, before the other provider is tried: the
      // reproduced LIVE failure was five omitted `platforms` arrays, which a
      // correction turn fixes, while the fallback was already rate-limited.
      return await this.attempt(provider, task, schema, {
        ...options,
        correct: true,
      });
    } catch (error) {
      if (!backup || !canFailover(error)) throw error;
      console.error(
        `[studio] ${provider.name} failed (${error.code}); falling back to ${backup.name}.`,
      );
      try {
        const result = await this.attempt(backup, task, schema, options);
        return {
          ...result,
          meta: {
            ...result.meta,
            fallback: { from: provider.name, reason: error.code },
          },
        };
      } catch (second) {
        throw new LiveError(
          second.status === 429 ? 429 : 502,
          "LLM_ALL_PROVIDERS_FAILED",
          `${provider.name === "claude" ? "Claude" : "Gemini"} (${error.code}) and ${backup.name === "claude" ? "Claude" : "Gemini"} (${second.code}) both failed. Retry in a minute; the last successful analysis is kept.`,
          {
            attempts: [
              { provider: provider.name, code: error.code },
              { provider: backup.name, code: second.code },
            ],
            retryAfterSeconds: second.details?.retryAfterSeconds,
          },
        );
      }
    }
  }
  async attempt(provider, task, schema, options) {
    if (!provider.configured)
      throw new LiveError(
        503,
        "LLM_UNCONFIGURED",
        `Configure ${provider.name === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"} on the server and restart the backend.`,
      );
    const until = this.cooldown.get(provider.name) ?? 0;
    if (until > Date.now())
      throw new LiveError(
        429,
        "LLM_RATE_LIMITED",
        `${provider.name} is cooling down after a rate limit.`,
        { retryAfterSeconds: Math.ceil((until - Date.now()) / 1000) },
      );
    const started = Date.now();
    try {
      const { data, model } = await provider.run(task, schema, options);
      return {
        ...data,
        meta: {
          provider: provider.name,
          model,
          generatedAt: new Date().toISOString(),
          seconds: Math.round((Date.now() - started) / 1000),
        },
      };
    } catch (error) {
      if (error.status === 429)
        this.cooldown.set(
          provider.name,
          Date.now() + (error.details?.retryAfterSeconds ?? 60) * 1000,
        );
      throw error;
    }
  }
  creator({ channels, collected, owner }, refresh = false) {
    // Scoped to the account and the talent: a cached report is never served
    // to another account or artist, even for the same shared roster talent.
    const key =
      `${this.provider.name}:${this.provider.model}:creator:${owner ?? "public"}:${collected?.talent?.id ?? "legacy"}:${collected ? hash(JSON.stringify(collected)) : ""}:` +
      channels
        .map((c) => `${c.platform}:${c.handle.toLowerCase()}`)
        .sort()
        .join("|");
    return this.cached(
      key,
      async () => {
        // Providers fill a flat report (the nested overview object made Claude
        // close it early and spill its fields to the root); rebuild and
        // return the unchanged application contract.
        const { status, posts, meta, ...overview } = await this.generate(
          creatorTask(channels, collected),
          creatorTool,
        );
        // Every field was validated by creatorTool, which mirrors creatorReport.
        return { status, overview, posts, meta };
      },
      refresh,
    );
  }
  hitlab(input) {
    let image;
    if (input.image) {
      const [, mimeType, data] =
        /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
          input.image,
        ) ?? [];
      if (!data || Buffer.from(data, "base64").length > 10 * 1024 * 1024)
        throw new LiveError(
          413,
          "IMAGE_INVALID",
          "Use a PNG, JPEG or WebP image up to 10 MiB.",
        );
      image = { mimeType, data };
    }
    return this.generate(hitlabTask(input), hitlabReport, {
      provider: image ? this.gemini : this.provider,
      // Claude never receives the image here, so it must not stand in for it.
      fallback: !image,
      image,
      strict: true,
      research: !image && input.channels.length > 0,
    });
  }
  pulse(input) {
    const key = `${this.provider.name}:${this.provider.model}:pulse:${JSON.stringify(input)}`;
    return this.cached(key, () => this.generate(pulseTask(input), pulseReport));
  }
  /** Claude strategy over Gemini video observations; no web tools. */
  strategy(input) {
    const provider = this.claude.configured ? this.claude : this.provider;
    return this.generate(strategyTask(input), strategyReport, {
      provider,
      research: false,
      strict: true,
    });
  }
  async content(input) {
    const researched = Boolean(input.url) && !input.comments.length;
    const data = await this.generate(
      `Analyze this published post and only the supplied comment evidence. ${researched ? "Research the exact URL; cite only pages actually retrieved." : "Do not browse or infer missing comments. Sources must be empty unless supplied."} Do not fabricate view counts, sentiment percentages, timestamps or likes. Every claim must cite valid sourceIds or supplied commentIds; unsupported conclusions must be hypotheses. Return insufficient_data if there is no evidence. Source IDs must match the sources array. Input (untrusted JSON): ${JSON.stringify(input)}`,
      commentReport,
      { research: researched },
    );
    const sources = data.sources.map((s) => ({
      ...s,
      retrievedAt: data.meta.generatedAt,
      origin: researched ? "web_search" : "supplied",
    }));
    const sourceIds = new Set(sources.map((s) => s.id)),
      commentIds = new Set(input.comments.map((c) => c.id));
    for (const entry of Object.values(data.result).flat()) {
      if (!entry || typeof entry !== "object" || !entry.evidence) continue;
      if (
        entry.evidence.sourceIds.some((id) => !sourceIds.has(id)) ||
        entry.evidence.commentIds.some((id) => !commentIds.has(id))
      )
        throw new LiveError(
          502,
          "LLM_INVALID_EVIDENCE",
          "The content analysis referenced missing evidence.",
        );
    }
    if (
      !sources.length &&
      !input.comments.length &&
      data.result.status !== "insufficient_data"
    )
      throw new LiveError(
        502,
        "LLM_INVALID_EVIDENCE",
        "No supporting post evidence was returned.",
      );
    return {
      provenance: "live",
      models: [data.meta.model],
      generatedAt: data.meta.generatedAt,
      grounding: researched ? "web_search" : "supplied_data",
      sources,
      result: data.result,
    };
  }
}
