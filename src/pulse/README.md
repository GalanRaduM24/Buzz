# Internet Pulse — integration contract

**UI:** `<InternetPulse talent={TalentContext} />` (`src/pulse/InternetPulse.tsx`).
The module never looks a talent up on its own. `src/pulse/talent.ts` maps the
current session talent (from channels and the overview) into `TalentContext`. When persisted talent
profiles land (for example the Global Records roster), change that mapping, or pass
a `TalentContext` built from the profile. Nothing else needs to change.

**API:** `POST /api/live/pulse/scan`
`{ talent: TalentContext, market?: {language, country}, refresh?: boolean }` → `PulseScan`
(`src/pulse/types.ts`, validated by `server/pulse/index.mjs`). `GET /api/live/pulse/status`.
Requires a LIVE `creator` bearer token (status: any signed-in account). Results are cached for 20 minutes per account, talent context and market. `refresh: true` bypasses the cache. DEMO mode never calls these endpoints.

Useful profile fields: a stable `id`, `aliases` (legal or stage names), `description` and
`keywords` (used to tell the talent apart from people with the same name), `locale` (home news market) and a
verified `wikipedia` title (otherwise the article is matched by name and flagged),
`excludeTerms` (namesakes). `talentFromCreator(o, channels, profile)` merges verified
roster fields over the derived ones; locale is never inferred from AI text.

**Observed sources:** Google News RSS (per market), Wikimedia daily pageviews,
GDELT DOC tone timeline (best-effort, rate-limited to 1 request every 5 s).
**AI reading:** one call with no web tools (Claude when `ANTHROPIC_API_KEY` is set,
otherwise `AI_PROVIDER`). It classifies headline relevance and stance and writes signals.
Every signal must cite relevant record ids. Signals that cite none are dropped on the server.
Without an AI key, the scan still returns the observed data.

**Not integrated:** internet-pulse.org (public site only, no API or credentials);
social platforms (Reddit returns 403 without OAuth; TikTok, Instagram and X need authorized APIs);
YouTube (owned by the data-foundation work, which can add its own evidence later).
