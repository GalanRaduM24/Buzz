import {
  ArrowUpRight,
  ChartNoAxesCombined,
  Lightbulb,
  UsersRound,
} from "lucide-react";
import { ProvenanceTag } from "../components/states";
import { compact } from "./shared";
import type { Brief, RosterArtist } from "./globalRecords";
import {
  artistIdForChannels,
  briefingForArtist,
  rosterArtist,
} from "./globalRecords";
import type { PublicSnapshot } from "./publicData";
import type { Channel, CreatorOverview, Post } from "./types";
import {
  cadenceEvidence,
  catalogueConnectionsFor,
  classifyChannelSize,
  formatEvidence,
  newPartnershipSuggestions,
  scaleGuidance,
  subscribersForTalent,
} from "./growthIntelligence";
import type {
  ChannelSizeTier,
  CatalogueConnection,
  FormatEvidence,
  NewPartnershipKind,
} from "./growthIntelligence";
import "./growthIntelligence.css";

type Props = {
  overview: CreatorOverview;
  posts: Post[];
  channels: Channel[];
  data: PublicSnapshot | null;
  brief: Brief["sections"] | null;
  mode: "demo" | "live";
  range: "all" | "3m" | "1m" | "7d" | "365d";
  latest: number;
};

const formatLabel = (format: FormatEvidence["format"]) =>
  format === "shorts" ? "Shorts" : "Long-form";
const pct = (value: number | null, digits = 2) =>
  value === null ? "Unavailable" : `${value.toFixed(digits)}%`;
const tierClass = (tier: ChannelSizeTier) =>
  `gi-tier gi-tier-${tier.toLowerCase()}`;

function tierDescription(tier: ChannelSizeTier) {
  return tier === "Unknown"
    ? "Subscriber count unavailable"
    : "Illustrative YouTube channel-size tier · not a popularity ranking";
}

function evidenceForFormat(formats: FormatEvidence[]) {
  const rows = formats
    .filter((format) => format.medianViews !== null)
    .map(
      (format) =>
        `${formatLabel(format.format)} median ${compact(format.medianViews!)} views (n=${format.sampleSize})`,
    );
  return rows.length
    ? rows.join(" · ")
    : "No format-labelled YouTube posts with known views in this selection.";
}

function engagementEvidence(formats: FormatEvidence[]) {
  const rows = formats.map((format) => {
    const comments =
      format.commentRatePct === null
        ? "comments/views unavailable"
        : `${format.commentsApproximate ? "approx. " : ""}${pct(format.commentRatePct)} comments/views (n=${format.commentSampleSize})`;
    const likes =
      format.likeRatePct === null
        ? "likes/views unavailable"
        : `${pct(format.likeRatePct)} likes/views (n=${format.likeSampleSize})`;
    return `${formatLabel(format.format)}: ${likes}; ${comments}`;
  });
  return rows.join(" · ");
}

function cadenceText(
  cadence: ReturnType<typeof cadenceEvidence>,
  profile: RosterArtist | null,
  historical: boolean,
) {
  if (
    historical &&
    typeof profile?.youtube?.consistency?.days_since_last_post === "number"
  ) {
    const days = profile.youtube.consistency.days_since_last_post;
    return `Latest sampled post was ${days} day${days === 1 ? "" : "s"} before the roster snapshot.`;
  }
  if (cadence.sampleSize < 2 || cadence.medianGapDays === null)
    return `${cadence.sampleSize} dated post${cadence.sampleSize === 1 ? "" : "s"}; cadence needs more dated uploads.`;
  return `${cadence.sampleSize} dated posts; median gap ${cadence.medianGapDays.toFixed(1)} days.`;
}

function formatOpportunityEvidence(formats: FormatEvidence[]) {
  return formats
    .map((format) => {
      const views =
        format.medianViews === null
          ? "median views unavailable"
          : `${compact(format.medianViews)} median views (n=${format.sampleSize})`;
      const relative =
        format.viewsPerSubscriberPct === null
          ? "views/subscribers unavailable"
          : `${format.viewsPerSubscriberPct.toFixed(2)}% of subscribers`;
      return `${formatLabel(format.format)}: ${views}; ${relative}`;
    })
    .join(" · ");
}

function Opportunity({
  title,
  evidence,
  action,
  why,
  experiment,
  metric,
  priority,
}: {
  title: string;
  evidence: string;
  action: string;
  why: string;
  experiment: string;
  metric: string;
  priority: "high" | "medium" | "low";
}) {
  return (
    <article className="gi-opportunity">
      <header>
        <h3>{title}</h3>
        <span className={`gi-priority gi-priority-${priority}`}>
          {priority} priority
        </span>
      </header>
      <dl>
        <div>
          <dt>Observed evidence</dt>
          <dd>{evidence}</dd>
        </div>
        <div>
          <dt>Recommended action</dt>
          <dd>{action}</dd>
        </div>
        <div>
          <dt>Why it fits this talent</dt>
          <dd>{why}</dd>
        </div>
        <div>
          <dt>Creative experiment</dt>
          <dd>{experiment}</dd>
        </div>
        <div>
          <dt>Success metric</dt>
          <dd>{metric}</dd>
        </div>
      </dl>
    </article>
  );
}

function FormatTable({ formats }: { formats: FormatEvidence[] }) {
  return (
    <div className="gi-table-wrap">
      <table className="gi-format-table">
        <thead>
          <tr>
            <th>Format</th>
            <th>Views · sample</th>
            <th>Median views / subscribers</th>
            <th>Likes / views</th>
            <th>Comments / views</th>
          </tr>
        </thead>
        <tbody>
          {formats.map((format) => (
            <tr key={format.format}>
              <th scope="row">{formatLabel(format.format)}</th>
              <td>
                {format.medianViews === null
                  ? "Unavailable"
                  : `${compact(format.medianViews)} · n=${format.sampleSize}`}
              </td>
              <td>
                {format.viewsPerSubscriberPct === null
                  ? "Unavailable"
                  : `${format.viewsPerSubscriberPct.toFixed(2)}%`}
              </td>
              <td>
                {format.likeRatePct === null
                  ? "Unavailable"
                  : `${pct(format.likeRatePct)} · n=${format.likeSampleSize}`}
              </td>
              <td>
                {format.commentRatePct === null
                  ? "Unavailable"
                  : `${format.commentsApproximate ? "≈" : ""}${pct(format.commentRatePct)} · n=${format.commentSampleSize}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Standout({
  label,
  title,
  views,
  timesMedian,
}: {
  label: string;
  title?: string;
  views?: number | null;
  timesMedian?: number | null;
}) {
  if (!title) return null;
  return (
    <div className="gi-standout">
      <span>{label}</span>
      <strong>{title}</strong>
      <small>
        {views == null ? "View count unavailable" : `${compact(views)} views`}
        {timesMedian == null
          ? ""
          : ` · ${timesMedian.toFixed(1)}× its format median`}
      </small>
    </div>
  );
}

function participantTier(
  id: string,
  artist: RosterArtist,
  selectedId: string | null,
  selectedSubscribers: number | null,
  mode: "demo" | "live",
) {
  const subscribers =
    id === selectedId
      ? selectedSubscribers
      : (artist.youtube?.subscribers ?? null);
  const tier = classifyChannelSize(subscribers);
  const source =
    id === selectedId
      ? mode === "live"
        ? "current LIVE snapshot"
        : "historical demo snapshot"
      : "historical roster snapshot";
  return { tier, subscribers, source };
}

function participantLabel(
  id: string,
  artist: RosterArtist,
  selectedId: string | null,
  selectedSubscribers: number | null,
  mode: "demo" | "live",
) {
  const { tier, subscribers } = participantTier(
    id,
    artist,
    selectedId,
    selectedSubscribers,
    mode,
  );
  const count =
    subscribers === null ? "count unavailable" : `${compact(subscribers)} subs`;
  return { tier, count };
}

function CollaborationCard({
  kind,
  left,
  right,
  evidence,
  campaign,
  selectedId,
  selectedSubscribers,
  mode,
  antoniaCampaign = false,
}: {
  kind: string;
  left: RosterArtist;
  right: RosterArtist;
  evidence: CatalogueConnection["evidence"] | null;
  campaign: string;
  selectedId: string | null;
  selectedSubscribers: number | null;
  mode: "demo" | "live";
  antoniaCampaign?: boolean;
}) {
  const leftTier = participantLabel(
    left.id,
    left,
    selectedId,
    selectedSubscribers,
    mode,
  );
  const rightTier = participantLabel(
    right.id,
    right,
    selectedId,
    selectedSubscribers,
    mode,
  );
  return (
    <article className="gi-collab-card">
      <div className="gi-collab-topline">
        <span className="gi-collab-kind">{kind}</span>
        <span className="gi-proposed">Proposed campaign · not scheduled</span>
      </div>
      <h3>
        {left.name} <span>×</span> {right.name}
      </h3>
      <div className="gi-participant-scales">
        {[
          { artist: left, info: leftTier },
          { artist: right, info: rightTier },
        ].map(({ artist, info }) => (
          <div key={artist.id}>
            <strong>{artist.name}</strong>
            <span className={tierClass(info.tier)}>{info.tier}</span>
            <small>{info.count}</small>
          </div>
        ))}
      </div>
      <div className="gi-collab-evidence">
        <span className="gi-eyebrow">Historical collaboration evidence</span>
        {evidence ? (
          <p>
            {evidence.title}
            {evidence.views === null
              ? ""
              : ` · ${compact(evidence.views)} views in the historical snapshot`}
            {evidence.url && (
              <>
                {" "}
                <a href={evidence.url} target="_blank" rel="noreferrer">
                  Open source <ArrowUpRight size={12} />
                </a>
              </>
            )}
          </p>
        ) : (
          <p>
            No matching catalogue title found in the supplied roster sample.
          </p>
        )}
      </div>
      <div className="gi-collab-copy">
        <div>
          <span className="gi-eyebrow">Joint campaign</span>
          <p>{campaign}</p>
        </div>
        <div>
          <span className="gi-eyebrow">Benefit to {left.name}</span>
          <p>
            {antoniaCampaign && left.id === "antonia"
              ? "Make the song identity unmistakable and route attention into release discovery."
              : `Give ${left.name} a distinct artist-led route into the shared creative; assess it against ${left.name}’s own channel baseline.`}
          </p>
        </div>
        <div>
          <span className="gi-eyebrow">Benefit to {right.name}</span>
          <p>
            {antoniaCampaign && right.id === "florianrus"
              ? "Give florianrus a complementary artist-led entry into the existing catalogue track."
              : `Give ${right.name} a separate creative angle on the shared catalogue; assess it against ${right.name}’s own channel baseline.`}
          </p>
        </div>
        <div>
          <span className="gi-eyebrow">Recommended formats</span>
          <p>
            Artist-led Shorts and performance excerpts, compared separately by
            format and matched publication age.
          </p>
        </div>
        <div>
          <span className="gi-eyebrow">Feasibility constraints</span>
          <p>
            Confirm catalogue rights, artist approval and availability. The
            supplied data does not establish schedule, budget, market access or
            audience overlap.
          </p>
        </div>
        <div>
          <span className="gi-eyebrow">Metrics to monitor</span>
          <p>
            Per artist and format: views at a matched age, likes/views and
            comments/views separately; label approximate comment counts.
          </p>
        </div>
      </div>
      <small className="gi-source-note">
        {evidence
          ? `${evidence.sourceLabel}${evidence.collectedAt ? ` · collected ${new Date(evidence.collectedAt).toLocaleDateString()}` : ""}.`
          : "Suggestion is a planning hypothesis, not a confirmed collaboration."}
      </small>
    </article>
  );
}

function campaignForConnection(connection: CatalogueConnection) {
  if (
    connection.ids.includes("antonia") &&
    connection.ids.includes("florianrus")
  )
    return "Reintroduce the existing Dududum collaboration through complementary artist-led clips, performance excerpts and coordinated release discovery.";
  return `Proposed catalogue activation for “${connection.title}”: publish complementary artist-led clips and performance excerpts, each pointing to the same official release.`;
}

function campaignForNewPair(left: RosterArtist, right: RosterArtist) {
  return `Prototype a shared creative prompt with one artist-led Shorts variant for ${left.name} and one for ${right.name}. Keep the idea comparable, link each version to its own approved catalogue, and judge each against its own format baseline.`;
}

function GrowthOpportunities({
  overview,
  tier,
  formats,
  cadence,
  brief,
  profile,
  historical,
}: {
  overview: CreatorOverview;
  tier: ChannelSizeTier;
  formats: FormatEvidence[];
  cadence: ReturnType<typeof cadenceEvidence>;
  brief: Brief["sections"] | null;
  profile: RosterArtist | null;
  historical: boolean;
}) {
  const objective =
    profile?.id === "antonia"
      ? "Turn attention into release discovery."
      : (brief?.["growth-strategy"].objective ?? scaleGuidance(tier));
  const firstActionTitle = brief?.["growth-strategy"].actions[0]?.title;
  const action = firstActionTitle
    ? `${firstActionTitle} against ${overview.name}’s own baseline, comparing matched formats at a consistent post age.`
    : "Plan a matched-format test against the selected talent’s available baseline and compare at a consistent post age.";
  const experiment =
    brief?.content.recommendation ??
    "Use the same documented premise in two openings within one format, with the same destination link.";
  const firstPriority =
    brief?.["growth-strategy"].actions[0]?.priority ?? "medium";
  const actionPriority =
    firstPriority === "high" || firstPriority === "low"
      ? firstPriority
      : "medium";
  const formatMetric = brief?.["growth-strategy"].successMetrics;
  const metric =
    formatMetric ??
    "Compare views at a matched age, likes/views and comments/views separately; retain sample size and format labels.";
  const engagement = engagementEvidence(formats);
  const gap = cadence.medianGapDays;
  const cadenceAction =
    brief?.["growth-strategy"].actions[1]?.detail ??
    "Use a repeatable content lane and review each new post against the selected talent’s own dated baseline.";
  const cadenceExperiment =
    "Publish a short sequence around one documented creative premise; compare same-format posts at matched ages.";
  const cadenceMetric =
    "Dated publishing intervals and matched-format views, likes/views and comments/views; no growth target is assumed.";
  return (
    <section className="gi-panel gi-opportunities-panel">
      <div className="gi-panel-heading">
        <div>
          <span className="gi-eyebrow">Growth intelligence</span>
          <h2>
            <ChartNoAxesCombined size={17} /> Growth Opportunities
          </h2>
        </div>
        {historical && <ProvenanceTag p="prewritten" />}
      </div>
      <p className="gi-panel-intro">
        Descriptive signals from the selected talent’s YouTube sample. Format
        medians are not cross-format rankings; cumulative views have different
        exposure ages.
      </p>
      <div className="gi-opportunity-list">
        <Opportunity
          title="Test creative within comparable formats"
          evidence={formatOpportunityEvidence(formats)}
          action={action}
          why={`${overview.name} is in the ${tier} channel-size tier. ${scaleGuidance(tier)}`}
          experiment={experiment}
          metric={metric}
          priority={actionPriority}
        />
        <Opportunity
          title="Read likes and comments as separate signals"
          evidence={engagement}
          action="Keep likes/views and comments/views separate; mark approximate comments and avoid a universal engagement threshold."
          why={
            formats.some((format) => format.commentsApproximate)
              ? "This roster sample contains approximate public comment counts, so the conversation rate is directional rather than exact."
              : "Separate rates show two observable responses without implying audience demographics, conversion or intent."
          }
          experiment="Test a clear track-identification cue against a response prompt in otherwise comparable posts; keep format and publication age aligned."
          metric="Compare likes/views and comments/views independently at matched post ages; note which comment counts are approximate."
          priority={
            formats.some(
              (format) =>
                format.likeRatePct !== null || format.commentRatePct !== null,
            )
              ? "medium"
              : "low"
          }
        />
        <Opportunity
          title="Build a repeatable publishing lane"
          evidence={cadenceText(cadence, profile, historical)}
          action={cadenceAction}
          why={`${overview.name}’s available sample supports a test against its own publishing history, not a presumed schedule or resource level.`}
          experiment={cadenceExperiment}
          metric={cadenceMetric}
          priority={gap === null ? "low" : "medium"}
        />
      </div>
    </section>
  );
}

function CollaborationOpportunities({
  artistId,
  selectedSubscribers,
  mode,
}: {
  artistId: string | null;
  selectedSubscribers: number | null;
  mode: "demo" | "live";
}) {
  const current = rosterArtist(artistId);
  if (!current) {
    return (
      <section className="gi-panel">
        <div className="gi-panel-heading">
          <div>
            <span className="gi-eyebrow">Roster intelligence</span>
            <h2>
              <UsersRound size={17} /> Collaboration Opportunities
            </h2>
          </div>
        </div>
        <p className="gi-empty">
          This talent is not uniquely matched to the supplied Global Records
          roster. No roster partnership suggestions are shown.
        </p>
      </section>
    );
  }
  const catalogue = catalogueConnectionsFor(artistId);
  const suggestions = newPartnershipSuggestions(artistId);
  return (
    <section className="gi-panel">
      <div className="gi-panel-heading">
        <div>
          <span className="gi-eyebrow">Global Records roster</span>
          <h2>
            <UsersRound size={17} /> Collaboration Opportunities
          </h2>
        </div>
        <span className="gi-tag">Catalogue + hypotheses</span>
      </div>
      <p className="gi-panel-intro">
        Existing catalogue links are verified against supplied roster titles.
        New pairings are deterministic planning hypotheses based on channel
        scale and sampled formats—not audience overlap or compatibility scores.
      </p>
      {catalogue.length > 0 && (
        <div className="gi-collab-list">
          {catalogue.map((connection) => {
            const [leftId, rightId] = connection.ids;
            const left = rosterArtist(leftId);
            const right = rosterArtist(rightId);
            if (!left || !right) return null;
            return (
              <CollaborationCard
                key={`${connection.ids.join("-")}-${connection.title}`}
                kind="Existing catalogue collaboration"
                left={left}
                right={right}
                evidence={connection.evidence}
                campaign={campaignForConnection(connection)}
                selectedId={artistId}
                selectedSubscribers={selectedSubscribers}
                mode={mode}
                antoniaCampaign={
                  connection.ids.includes("antonia") &&
                  connection.ids.includes("florianrus")
                }
              />
            );
          })}
        </div>
      )}
      {suggestions.length > 0 ? (
        <div className="gi-collab-list gi-new-pairings">
          {suggestions.map(({ kind, partner }) => (
            <CollaborationCard
              key={`${kind}-${partner.id}`}
              kind={kind}
              left={current}
              right={partner}
              evidence={null}
              campaign={campaignForNewPair(current, partner)}
              selectedId={artistId}
              selectedSubscribers={selectedSubscribers}
              mode={mode}
            />
          ))}
        </div>
      ) : (
        <p className="gi-empty">
          Scale or format evidence is unavailable, so no scale-based new
          partnership is suggested.
        </p>
      )}
      <p className="gi-source-note">
        Tiers are illustrative channel-size bands. Proposed campaigns are not
        scheduled; verify rights, availability and market support before acting.
      </p>
    </section>
  );
}

export default function GrowthStrategy({
  overview,
  posts,
  channels,
  data,
  brief,
  mode,
  range,
  latest,
}: Props) {
  const artistId = artistIdForChannels(channels);
  const profile = rosterArtist(artistId);
  const demoBrief =
    mode === "demo"
      ? (brief ?? briefingForArtist(artistId)?.sections ?? null)
      : null;
  const fallbackSubscribers = profile?.youtube?.subscribers ?? Number.NaN;
  const subscribers = subscribersForTalent(
    channels,
    data,
    fallbackSubscribers,
    mode === "live" || data !== null,
  );
  const tier = classifyChannelSize(subscribers);
  const selectedPosts = posts.filter(
    (post) =>
      post.platform === "youtube" &&
      (range === "all" ||
        (post.publishedAt > 0 &&
          post.publishedAt <= latest &&
          post.publishedAt >=
            latest -
              (range === "7d"
                ? 7
                : range === "1m"
                  ? 30
                  : range === "3m"
                    ? 90
                    : 365) *
                86_400_000)),
  );
  const historical =
    mode === "demo" && profile?.youtube?.status === "collected";
  const formats = formatEvidence(
    selectedPosts,
    subscribers,
    profile,
    historical,
  );
  const cadence = cadenceEvidence(selectedPosts);
  const objective =
    profile?.id === "antonia"
      ? "Turn attention into release discovery."
      : (demoBrief?.["growth-strategy"].objective ?? scaleGuidance(tier));
  const topSelected = (format: "shorts" | "longform") =>
    selectedPosts
      .filter((post) => {
        const value = post.format?.toLowerCase().replace(/[\s_-]/g, "");
        return format === "shorts"
          ? value === "short" || value === "shorts"
          : value === "video" || value === "longform" || value === "longvideo";
      })
      .filter((post) => Number.isFinite(post.views) && post.views >= 0)
      .sort((a, b) => b.views - a.views)[0];
  const longBest = historical
    ? profile?.youtube?.long_videos?.best_post
    : topSelected("longform");
  const shortBest = historical
    ? profile?.youtube?.shorts?.best_post
    : topSelected("shorts");
  const channelSource =
    mode === "live"
      ? "Latest LIVE channel snapshot"
      : historical
        ? "Historical roster snapshot"
        : "Roster channel snapshot unavailable";
  return (
    <div className="gi-root">
      <section className="gi-scale-panel">
        <div className="gi-scale-main">
          <div>
            <span className="gi-eyebrow">Scale-aware strategy</span>
            <h2>{overview.name}</h2>
            <p>{scaleGuidance(tier)}</p>
          </div>
          <div className="gi-scale-badge">
            <span className={tierClass(tier)}>{tier}</span>
            <strong>
              {subscribers === null ? "Unavailable" : compact(subscribers)}
            </strong>
            <small>YouTube subscribers</small>
          </div>
        </div>
        <div className="gi-objective">
          <span>Strategic objective</span>
          <strong>{objective}</strong>
          {demoBrief?.["growth-strategy"].status && (
            <small>
              Prewritten briefing status: {demoBrief["growth-strategy"].status}
            </small>
          )}
        </div>
        <div className="gi-scale-foot">
          <span>{tierDescription(tier)}</span>
          <span>{channelSource}</span>
        </div>
      </section>

      <section className="gi-panel gi-baseline-panel">
        <div className="gi-panel-heading">
          <div>
            <span className="gi-eyebrow">Performance evidence</span>
            <h2>Format and engagement baseline</h2>
          </div>
          {historical ? (
            <ProvenanceTag p="prewritten" />
          ) : (
            <span className="gi-tag">Selected talent · YouTube</span>
          )}
        </div>
        <FormatTable formats={formats} />
        <div className="gi-baseline-meta">
          <span>
            {historical
              ? `${profile?.youtube?.engagement_latest_posts?.posts_sampled ?? formats.reduce((n, item) => n + Math.max(item.likeSampleSize, item.commentSampleSize), 0)} engagement posts sampled`
              : `${selectedPosts.length} selected YouTube posts · ${range === "all" ? "all available history" : "selected date range"}`}
          </span>
          <span>
            {formats.some((format) => format.commentsApproximate)
              ? "≈ Comments use approximate public counts where exact counts were unavailable."
              : "Comment rates use exact available counts; unavailable values are not treated as zero."}
          </span>
        </div>
        <div className="gi-standouts">
          <Standout
            label={
              historical
                ? "Long-form historical standout"
                : "Top selected long-form post"
            }
            title={longBest?.title}
            views={longBest?.views}
            timesMedian={
              historical
                ? profile?.youtube?.long_videos?.best_post?.times_median
                : null
            }
          />
          <Standout
            label={
              historical ? "Shorts historical standout" : "Top selected Short"
            }
            title={shortBest?.title}
            views={shortBest?.views}
            timesMedian={
              historical
                ? profile?.youtube?.shorts?.best_post?.times_median
                : null
            }
          />
        </div>
        <div className="gi-consistency">
          <Lightbulb size={15} />
          <p>
            <strong>Publishing consistency:</strong>{" "}
            {cadenceText(cadence, profile, historical)}
            {historical &&
              profile?.youtube?.consistency?.long_videos_last_90_days != null &&
              ` ${profile.youtube.consistency.long_videos_last_90_days} sampled long-form uploads in the last 90 days.`}
          </p>
        </div>
        <p className="gi-method-note">
          {historical
            ? "Historical roster sample sizes are shown separately for Shorts and long-form. Engagement rates are calculated from the selected post sample."
            : "LIVE figures use this talent’s available YouTube posts and current channel snapshot only. Small or incomplete samples are descriptive, not predictive."}
        </p>
      </section>

      <GrowthOpportunities
        overview={overview}
        tier={tier}
        formats={formats}
        cadence={cadence}
        brief={demoBrief}
        profile={profile}
        historical={historical}
      />
      <CollaborationOpportunities
        artistId={artistId}
        selectedSubscribers={subscribers}
        mode={mode}
      />
    </div>
  );
}
