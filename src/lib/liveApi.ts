import type { paths } from "./liveApiSchema";

type LivePath = keyof paths;
type Method<P extends LivePath> = {
  [K in "get" | "post" | "put"]: NonNullable<paths[P][K]> extends never ? never : K;
}["get" | "post" | "put"];
type RequestBody<T> = T extends { requestBody: { content: { "application/json": infer B } } } ? B : never;
type ResponseData<T> = T extends { responses: infer R } ? {
  [K in keyof R]: K extends 200 | 201 | 202
    ? R[K] extends { content: { "application/json": { data: infer D } } } ? D : never
    : never;
}[keyof R] : never;
type RequestOptions<P extends LivePath, M extends Method<P>> = {
  id?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
} & (RequestBody<paths[P][M]> extends never
  ? { json?: never }
  : { json: RequestBody<paths[P][M]> });

interface WireError {
  code: string;
  message: string;
  details?: unknown;
}

export class LiveApiError extends Error {
  constructor(public readonly status: number, public readonly error: WireError) {
    super(error.message);
    this.name = "LiveApiError";
  }
}

/**
 * Explicit live adapter. The caller supplies live session tokens independently of demo auth.
 * baseUrl is the server origin, or an empty string for same-origin routing.
 */
export function createLiveApi(baseUrl: string, accessToken?: string) {
  const origin = baseUrl.replace(/\/$/, "");

  async function send<T>(path: string, options: RequestInit): Promise<T> {
    const headers = new Headers(options.headers);
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    const response = await fetch(`${origin}/api/live${path}`, { ...options, headers, credentials: "omit" });
    const envelope = await response.json().catch(() => undefined);
    if (!response.ok || envelope?.mode !== "live" || !("data" in envelope)) {
      throw new LiveApiError(response.status, envelope?.error ?? {
        code: "LIVE_RESPONSE_INVALID",
        message: "The live API returned an unexpected response.",
      });
    }
    return envelope.data as T;
  }

  return {
    request<P extends LivePath, M extends Method<P>>(
      path: P,
      method: M,
      ...args: RequestBody<paths[P][M]> extends never
        ? [options?: RequestOptions<P, M>]
        : [options: RequestOptions<P, M>]
    ): Promise<ResponseData<paths[P][M]>> {
      const options = args[0];
      if (path.includes("{id}") && !options?.id) throw new TypeError("This live API route requires a resource ID.");
      const resource = options?.id ? path.replace("{id}", encodeURIComponent(options.id)) : path;
      const headers = new Headers(options?.headers);
      if (options?.json !== undefined) headers.set("Content-Type", "application/json");
      return send(resource, { method: method.toUpperCase(), headers,
        body: options?.json === undefined ? undefined : JSON.stringify(options.json), signal: options?.signal });
    },

    uploadVideo(file: Blob, name: string, authorized: boolean, signal?: AbortSignal) {
      return send<ResponseData<paths["/assets"]["post"]>>("/assets", {
        method: "POST", body: file, signal,
        headers: { "Content-Type": file.type, "X-Asset-Name": encodeURIComponent(name), "X-Content-Authorized": String(authorized) },
      });
    },

    resolveMediaUrl(path: string) {
      if (!path.startsWith("/api/live/media/")) throw new TypeError("Expected a signed live media path.");
      return `${origin}${path}`;
    },
  };
}
