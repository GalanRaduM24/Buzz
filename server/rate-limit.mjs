import { LiveError } from "./errors.mjs";

/** Per-account fixed windows; bounded memory, no timers, no provider retries. */
export class AiRateLimit {
  constructor({
    limit = 20,
    windowMs = 600_000,
    maxAccounts = 10_000,
    clock = Date.now,
  } = {}) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.maxAccounts = maxAccounts;
    this.clock = clock;
    this.windows = new Map();
  }
  consume(account) {
    const now = this.clock();
    for (const [id, entry] of this.windows)
      if (entry.until <= now) this.windows.delete(id);
    let entry = this.windows.get(account);
    if (!entry && this.windows.size < this.maxAccounts) {
      entry = { count: 0, until: now + this.windowMs };
      this.windows.set(account, entry);
    }
    if (!entry || entry.count >= this.limit)
      throw new LiveError(
        429,
        "AI_RATE_LIMITED",
        "AI request limit reached. Retry after the cooldown.",
        {
          retryAfterSeconds: entry
            ? Math.max(1, Math.ceil((entry.until - now) / 1000))
            : 60,
        },
      );
    entry.count++;
  }
}
