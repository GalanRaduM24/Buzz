// HTTP client for the HitLab live API (/api/live). Successful responses are
// `{ mode: "live", data }`; errors are `{ mode: "live", error }`. Gemini and
// every other credential stay on the server; the browser only holds the
// opaque bearer token issued to this user.
import type { LiveErrorBody, LiveJob } from "./contract";
import { useMode } from "./mode";

// Endpoints that spend paid inference. DEMO must never reach them, whatever
// code path asks: this guard sits under every adapter and component.
const PAID =
  /^\/(studio\/(creator|hitlab|pulse)|creators\/analyze|content\/analyze|hitlab\/analyze|pulse\/scan|reviews\/[^/]+\/assess)(\?|$)/;

export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || "/api/live"
).replace(/\/$/, "");

export type ApiErrorKind =
  | "network"
  | "http"
  | "auth"
  | "provider"
  | "validation"
  | "not-found"
  | "timeout"
  | "aborted"
  | "contract";

export class ApiError extends Error {
  kind: ApiErrorKind;
  status?: number;
  code?: string;
  retryable: boolean;
  retryAfterSeconds?: number;
  constructor(
    kind: ApiErrorKind,
    message: string,
    opts: {
      status?: number;
      code?: string;
      retryable?: boolean;
      retryAfterSeconds?: number;
    } = {},
  ) {
    super(message);
    this.kind = kind;
    this.status = opts.status;
    this.code = opts.code;
    this.retryAfterSeconds = opts.retryAfterSeconds;
    this.retryable =
      opts.retryable ??
      (kind === "network" || kind === "timeout" || kind === "provider");
  }
}

const TOKEN_KEY = "hitlab-live-token";
let token: string | null = null;
try {
  token = sessionStorage.getItem(TOKEN_KEY);
} catch {
  token = null;
}
let session = 0;
/** Changes whenever the signed-in account changes; scopes browser caches. */
export const sessionEpoch = () => session;
export function setToken(t: string | null) {
  if (t !== token) session++;
  token = t;
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
export const hasToken = () => Boolean(token);

function kindFor(status: number, code = ""): ApiErrorKind {
  if (
    code.startsWith("GEMINI_") ||
    code === "GROUNDING_UNAVAILABLE" ||
    code === "VIDEO_PROCESSING_TIMEOUT"
  )
    return code.endsWith("TIMEOUT") ? "timeout" : "provider";
  if (status === 401 || status === 403) return "auth";
  if (status === 404) return "not-found";
  if (status === 504) return "timeout";
  if (status === 429 || status === 502 || status === 503) return "provider";
  if (status >= 400 && status < 500) return "validation";
  return "http";
}

export async function request<T>(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    raw?: Blob;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  if (useMode.getState().mode !== "live" && PAID.test(path))
    throw new ApiError(
      "validation",
      "DEMO uses sample data only. Switch to LIVE to run AI analysis.",
      { retryable: false },
    );
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...init.headers,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  // Paid AI may take two bounded provider attempts (primary, then fallback).
  const deadline = AbortSignal.timeout(PAID.test(path) ? 270000 : 150000);
  const signal = init.signal
    ? AbortSignal.any([init.signal, deadline])
    : deadline;
  try {
    res = await fetch(API_BASE + path, {
      method:
        init.method || (init.body !== undefined || init.raw ? "POST" : "GET"),
      headers,
      credentials: "omit",
      signal,
      body:
        init.raw ??
        (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    });
  } catch (e) {
    if (deadline.aborted && !init.signal?.aborted)
      throw new ApiError(
        "timeout",
        "The analysis request exceeded its deadline. Retry manually if needed.",
      );
    if ((e as Error).name === "AbortError")
      throw new ApiError("aborted", "Request cancelled.", { retryable: false });
    throw new ApiError(
      "network",
      "The live service could not be reached. Check that the backend is running.",
    );
  }
  let envelope: unknown;
  try {
    envelope = await res.json();
  } catch {
    envelope = undefined;
  }
  const env = envelope as
    | ({ mode?: string; data?: unknown } & Partial<LiveErrorBody>)
    | undefined;
  if (!res.ok) {
    const err = env?.error;
    if (!err && res.status >= 500)
      throw new ApiError("network", "The live service is not responding.", {
        status: res.status,
      });
    throw new ApiError(
      kindFor(res.status, err?.code),
      err?.message || `Request failed (${res.status}).`,
      {
        status: res.status,
        code: err?.code,
        retryable: res.status === 429 || undefined,
        retryAfterSeconds: Number(res.headers.get("Retry-After")) || undefined,
      },
    );
  }
  if (!env || env.mode !== "live" || !("data" in env))
    throw new ApiError(
      "contract",
      "The live service returned an unexpected response.",
      {
        status: res.status,
        retryable: false,
      },
    );
  return env.data as T;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted)
      return reject(
        new ApiError("aborted", "Request cancelled.", { retryable: false }),
      );
    const id = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(id);
      reject(
        new ApiError("aborted", "Request cancelled.", { retryable: false }),
      );
    });
  });

/** Polls GET /jobs/:id until it succeeds or fails. */
export async function pollJob<R>(
  first: LiveJob<R>,
  opts: {
    signal?: AbortSignal;
    onUpdate?: (job: LiveJob<R>) => void;
    timeoutMs?: number;
  } = {},
): Promise<NonNullable<LiveJob<R>["output"]>> {
  const started = Date.now();
  let delay = 1500;
  let job = first;
  for (;;) {
    opts.onUpdate?.(job);
    if (job.status === "succeeded") {
      if (!job.output)
        throw new ApiError(
          "contract",
          "The analysis finished without a result.",
          { retryable: false },
        );
      return job.output;
    }
    if (job.status === "failed")
      throw new ApiError(
        kindFor(502, job.error?.code),
        job.error?.message || "The analysis failed.",
        { code: job.error?.code },
      );
    if (Date.now() - started > (opts.timeoutMs ?? 8 * 60_000))
      throw new ApiError(
        "timeout",
        "The analysis is taking longer than expected. Try again shortly.",
      );
    await sleep(delay, opts.signal);
    delay = Math.min(5000, delay * 1.3);
    job = await request<LiveJob<R>>(`/jobs/${encodeURIComponent(job.id)}`, {
      signal: opts.signal,
    });
  }
}

export function describeError(e: unknown): {
  title: string;
  message: string;
  retryable: boolean;
} {
  if (e instanceof ApiError) {
    const titles: Record<ApiErrorKind, string> = {
      network: "Live service unavailable",
      http: "Request failed",
      auth: "Sign in to LIVE",
      provider: "Analysis provider error",
      validation: "Check your input",
      "not-found": "Not found",
      timeout: "Still working",
      aborted: "Cancelled",
      contract: "Unexpected response",
    };
    return {
      title: titles[e.kind],
      message:
        e.message +
        (e.retryAfterSeconds
          ? ` Retry in ${e.retryAfterSeconds} seconds.`
          : "") +
        (e.code && e.kind !== "network" ? ` (${e.code})` : ""),
      retryable: e.retryable,
    };
  }
  return {
    title: "Something went wrong",
    message: e instanceof Error ? e.message : String(e),
    retryable: true,
  };
}
