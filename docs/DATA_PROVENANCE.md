# Data provenance

Canonical records: `data/global-records-artists.json` and `data/buzz-global-records-ai-briefs.json`. The snapshot metadata records build time **2026-12-13T01:02:31+00:00**, a roster source of [Global Records' public artist listing](https://globalrecords.com/our-artists/), and **37 profiles**. This is a historical public listing, not a current contractual roster verification or commercial relationship.

## Inventory verified from committed files

| Item | Observed inventory / meaning |
| --- | --- |
| Global Records profiles | 37 |
| Profiles with collected public YouTube metrics | 36; Razi is not linked |
| Historical latest-post records | 199, summed across `youtube.latest_posts` |
| Instagram handles | 36; no private Instagram metrics |
| TikTok handles | 24; no private TikTok metrics |
| Additional DEMO persona | Selly, separate illustrative fixtures; total selectable profiles 38 |
| Overview sections | Seven, defined in `src/creator/workspace.ts` |
| Antonia | 900,000 subscribers; 526,337,938 lifetime channel views; long-form sample median 517,000 (n=30); Shorts median 20,000 (n=48) |
| Zodier | 8,080 subscribers; long-form median 138,000 (n=30); Shorts median 968 (n=48) |
| INNA | 8,410,000 subscribers; illustrative Superstar tier |
| Razi | Unknown channel count and metrics; no inferred zero |

Sample medians summarize more posts than the 199 individually stored latest-post records. They are separate source fields; do not imply that every median can be recomputed from the stored latest-post subset. Source account timestamps vary within the snapshot collection window.

## Source categories

**Historical public snapshots:** the canonical DEMO dataset was collected from public YouTube pages, as its metadata states. Subscriber counts use YouTube's rounded public values; long/short sample view medians and best-post views are rounded. Latest-post view values are recorded as exact in the dataset metadata. These are not private analytics and not a new official API collection performed by the DEMO.

**Official LIVE YouTube data:** `server/data/youtube.mjs` uses YouTube Data API v3 with a server-side key. Pagination, batch retrieval, cache and snapshot persistence are implemented. The historical import does not overwrite fresher official API data. Missing statistics remain null. Channel lifetime views are not period-specific performance. Meaningful growth requires multiple dated observations; one historical snapshot cannot supply a measured growth series.

**Prewritten briefings:** the briefing file explicitly credits ChatGPT authoring outside the app. It matches the snapshot by stable artist ID. `demo-golden-antonia.json` adds team-authored Antonia strategy. These are dated interpretation and proposed experiments, not fresh AI requests, verified campaigns or predicted outcomes.

**Selly fixtures:** `src/creator/personas/selly.ts`, `src/creator/mock.ts` and related research fixtures preserve an illustrative persona and synthetic feedback. They must not be used as evidence of actual viewers, sentiment or commercial outcomes.

**Antonia Internet Pulse:** `data/demo-pulse-antonia.json` is a genuine saved scan at **2026-12-13T04:42:15.994Z**, market **ro-RO**, with **100** indexed news records and Wikipedia pageview evidence. The reported news set can include namesakes or off-topic coverage despite contextual disambiguation; review source links. GDELT returned **HTTP 429**, so `tone14d` and `tonePrev14d` remain null. DEMO reopens this result and does not refresh it. LIVE uses Google News RSS, Wikipedia and GDELT through `server/pulse/sources.mjs`.

**Saved Studio assessments:** `data/demo-studio-antonia.json` contains two exported outputs, provider model metadata, timestamps and corrected strategic scores of **55/100**. The source clips are approximately **11.378 seconds**, 1280×720 H.264/AAC demonstration composites with an overlay/title-card difference. They are **not footage of Antonia**, and soundtrack/performer identity must not be attributed to her. An original saved observation incorrectly names her; the visible composite disclaimer overrides that identity inference. The original source findings are preserved rather than rewritten as a verified performance analysis. Media setup preserves the exact original bytes; see [media manifest](DEMO_MEDIA.md).

## Interpretation limits

- Audience hypotheses are not measured demographic segments. Public data does not establish age, city, gender, private reach, watch time, retention, non-follower share or conversion.
- No audience overlap matrix or validated compatibility score exists. Roster suggestions use channel scale, format characteristics and known catalogue links within this roster.
- Documented Dududum evidence links Antonia and florianrus. The coordinated campaign is a proposal, not a confirmed collaboration or schedule.
- Shorts and long-form baselines remain separate. Views/subscribers can exceed 100% and is not unique-audience penetration.
- Cumulative views vary with post age. A historical baseline is descriptive and cannot establish causal creative uplift.
- Readiness scores, recommendations and creative comparisons are AI assessments. Future audience testing and subsequent observations are required to evaluate outcomes.
- No commercial relationship with Global Records, its artists, news publishers or model providers is implied.

Public artist pages, YouTube videos and news articles retain their owners' rights. Source links are not redistribution licenses. [Asset attribution](ASSET_ATTRIBUTION.md) documents the remaining rights limits.
