import { request } from "../live/http";
import type { PulseLocale, PulseScan, TalentContext } from "./types";

export function scanPulse(
  talent: TalentContext,
  opts: { market?: PulseLocale; refresh?: boolean; signal?: AbortSignal } = {},
) {
  return request<PulseScan>("/pulse/scan", {
    body: { talent, market: opts.market, refresh: opts.refresh ?? false },
    signal: opts.signal,
  });
}
