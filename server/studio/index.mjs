// Studio data service: picks the LLM from AI_PROVIDER and caches results
// briefly so Overview and Posts share the same single call.
import { LiveError } from "../errors.mjs";
import { ClaudeStudio } from "./claude.mjs";
import { GeminiStudio } from "./gemini.mjs";
import { creatorTask, hitlabTask, pulseTask } from "./prompts.mjs";
import { creatorReport, hitlabReport, pulseReport } from "./schema.mjs";

const TTL = 30 * 60_000;

export class Studio {
  constructor(env = process.env) {
    const wanted = (env.AI_PROVIDER || "gemini").trim().toLowerCase();
    if (!["gemini", "claude"].includes(wanted)) {
      console.warn(`Unknown AI_PROVIDER "${wanted}"; using gemini.`);
    }
    this.provider =
      wanted === "claude" ? new ClaudeStudio(env) : new GeminiStudio(env);
    this.cache = new Map();
  }

  status() {
    return {
      provider: this.provider.name,
      configured: this.provider.configured,
      model: this.provider.model,
    };
  }

  async cached(key, run) {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.value;
    const value = run().catch((error) => {
      this.cache.delete(key);
      throw error;
    });
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }

  async generate(task, schema) {
    if (!this.provider.configured) {
      throw new LiveError(
        503,
        "LLM_UNCONFIGURED",
        `No LLM is configured. Set ${this.provider.name === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"} in .env and restart \`npm run live\`.`,
      );
    }
    const started = Date.now();
    const { data, model } = await this.provider.run(task, schema);
    return {
      ...data,
      meta: {
        provider: this.provider.name,
        model,
        generatedAt: new Date().toISOString(),
        seconds: Math.round((Date.now() - started) / 1000),
      },
    };
  }

  creator({ channels }, refresh = false) {
    const key = `creator:${channels
      .map((c) => `${c.platform}:${c.handle.toLowerCase()}`)
      .sort()
      .join("|")}`;
    if (refresh) this.cache.delete(key);
    return this.cached(key, () =>
      this.generate(creatorTask(channels), creatorReport),
    );
  }

  hitlab(input) {
    return this.generate(hitlabTask(input), hitlabReport);
  }

  pulse(input) {
    return this.generate(pulseTask(input), pulseReport);
  }
}
