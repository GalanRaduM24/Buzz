import { LiveError } from "../errors.mjs";

export function credential(value) {
  const key = value?.trim();
  return key && !/^(?:your[_-]|replace[_-]|<|placeholder)/i.test(key)
    ? key
    : null;
}
export function settings(env = process.env) {
  const provider = (env.AI_PROVIDER || "claude").trim().toLowerCase();
  if (!["gemini", "claude"].includes(provider))
    throw new Error("AI_PROVIDER must be gemini or claude.");
  const timeoutMs = Number(env.AI_TIMEOUT_MS || 120000);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000)
    throw new Error("AI_TIMEOUT_MS must be between 1000 and 300000.");
  const effort = env.CLAUDE_EFFORT || "medium";
  if (!["low", "medium", "high", "xhigh", "max"].includes(effort))
    throw new Error("CLAUDE_EFFORT is invalid.");
  for (const name of [
    "GEMINI_MODEL",
    "GEMINI_FAST_MODEL",
    "GEMINI_VIDEO_MODEL",
    "CLAUDE_MODEL",
  ]) {
    if (env[name] && !/^[a-zA-Z0-9._-]+$/.test(env[name]))
      throw new Error(`${name} must be a model identifier.`);
  }
  // Output budget per provider call (thinking + tool turns + report).
  const maxOutputTokens = Number(env.AI_MAX_OUTPUT_TOKENS || 32000);
  if (
    !Number.isInteger(maxOutputTokens) ||
    maxOutputTokens < 4000 ||
    maxOutputTokens > 64000
  )
    throw new Error("AI_MAX_OUTPUT_TOKENS must be between 4000 and 64000.");
  return { provider, timeoutMs, effort, maxOutputTokens };
}
/** Failures worth one attempt on the other provider. */
export function canFailover(error) {
  const status = Number(error?.status);
  return (
    [429, 500, 502, 503, 504, 529].includes(status) ||
    [
      "LLM_ACCESS",
      "LLM_TIMEOUT",
      "LLM_FAILED",
      "LLM_INVALID_OUTPUT",
      "LLM_TRUNCATED",
      "LLM_MODEL_UNAVAILABLE",
      "LLM_RATE_LIMITED",
      "LLM_NETWORK",
    ].includes(error?.code)
  );
}
/**
 * Validates provider output against the unchanged schema. Large non-strict
 * tool schemas sometimes come back with a nested object or array encoded as a
 * JSON string; decode exactly those fields (where the schema expects an
 * object/array and got a string) and validate again. Nothing is coerced or
 * defaulted beyond that.
 */
export function validate(schema, input) {
  let parsed = schema.safeParse(input);
  for (let pass = 0; !parsed.success && pass < 3; pass++) {
    let decoded = false;
    for (const issue of parsed.error.issues) {
      if (
        issue.code !== "invalid_type" ||
        !["object", "array"].includes(issue.expected) ||
        !issue.path.length
      )
        continue;
      const parent = issue.path.slice(0, -1).reduce((v, k) => v?.[k], input);
      const key = issue.path.at(-1);
      if (typeof parent?.[key] !== "string") continue;
      try {
        const value = JSON.parse(parent[key]);
        if (
          value &&
          typeof value === "object" &&
          Array.isArray(value) === (issue.expected === "array")
        ) {
          parent[key] = value;
          decoded = true;
        }
      } catch {
        // Not JSON: leave it, validation reports it.
      }
    }
    if (!decoded) break;
    parsed = schema.safeParse(input);
  }
  return parsed;
}
/** Logs which fields failed validation (paths and types only, never content). */
export function logIssues(provider, issues, raw) {
  // Opt-in local capture of the rejected output for diagnosis (never on by default).
  if (process.env.STUDIO_CAPTURE_DIR && raw !== undefined)
    import("node:fs").then(({ mkdirSync, writeFileSync }) => {
      mkdirSync(process.env.STUDIO_CAPTURE_DIR, { recursive: true });
      writeFileSync(
        `${process.env.STUDIO_CAPTURE_DIR}/${provider}-${Date.now()}.json`,
        JSON.stringify(raw, null, 1),
      );
    });
  console.error(
    `[studio] ${provider} output failed validation: ${issues
      .slice(0, 12)
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ")}`,
  );
}
export function providerError(error, provider) {
  if (error instanceof LiveError) return error;
  const status = Number(error.status ?? error.code);
  const name = provider === "claude" ? "Claude" : "Gemini";
  if (status === 429) {
    // Retry-After header (Claude), else Gemini's RetryInfo "retryDelay": "37s".
    const retry =
      error.headers?.get?.("retry-after") ??
      error.headers?.["retry-after"] ??
      /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(String(error.message))?.[1];
    return new LiveError(
      429,
      "LLM_RATE_LIMITED",
      `${name} rate limited the request. Retry after the provider cooldown.`,
      {
        retryAfterSeconds:
          Number(retry) > 0 ? Math.min(Math.ceil(Number(retry)), 3600) : 60,
      },
    );
  }
  if (status === 401 || status === 403)
    return new LiveError(
      503,
      "LLM_ACCESS",
      `${name} rejected the API credentials or account permissions.`,
    );
  if (status === 404)
    return new LiveError(
      503,
      "LLM_MODEL_UNAVAILABLE",
      `The configured ${name} model is unavailable to this account.`,
    );
  if (
    ["AbortError", "TimeoutError", "APIConnectionTimeoutError"].includes(
      error.name,
    ) ||
    [408, 504].includes(status)
  )
    return new LiveError(
      504,
      "LLM_TIMEOUT",
      `${name} timed out. Retry manually if needed.`,
    );
  if (status === 529 || status >= 500)
    return new LiveError(
      status === 529 ? 529 : 502,
      "LLM_FAILED",
      `${name} is overloaded or failing (HTTP ${status}).`,
    );
  if (
    !status &&
    /fetch failed|ECONN|ENOTFOUND|EAI_AGAIN|socket|network|connection/i.test(
      `${error.name} ${error.message} ${error.cause?.code ?? ""}`,
    )
  )
    return new LiveError(503, "LLM_NETWORK", `${name} could not be reached.`);
  if (status === 400) {
    // Request-shape errors carry no secrets; log them so they can be fixed.
    console.error(
      `[studio] ${provider} rejected the request: ${String(error.message ?? "")
        .replace(/(sk-|AIza)[\w-]+/g, "[redacted]")
        .slice(0, 400)}`,
    );
    return new LiveError(
      502,
      "LLM_INVALID_REQUEST",
      `${name} rejected the analysis request. Check model and tool compatibility.`,
    );
  }
  return new LiveError(
    502,
    "LLM_FAILED",
    `${name} could not complete this request.`,
  );
}
/** Retry only a provider's explicit pre-generation overload, once, within the same deadline. */
export async function boundedCall(run, signal) {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      return await run();
    } catch (error) {
      if (attempt || ![503, 529].includes(Number(error.status))) throw error;
      await new Promise((resolve, reject) => {
        const done = () => {
          signal.removeEventListener("abort", cancel);
          resolve();
        };
        const timer = setTimeout(done, 500);
        const cancel = () => {
          clearTimeout(timer);
          reject(signal.reason);
        };
        signal.addEventListener("abort", cancel, { once: true });
      });
    }
  }
}
