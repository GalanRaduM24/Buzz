import { useEffect, useMemo } from "react";
import {
  ArrowRight,
  Heart,
  MessageCircle,
  RefreshCw,
  ThumbsDown,
} from "lucide-react";
import { Button, DemoLabel, PageHeader } from "../components/ui";
import { go } from "../lib/session";
import { useCreator } from "./store";
import { overviewSteps } from "./api";
import { insightsFrom } from "./insights";
import type { InsightTheme } from "./insights";
import {
  LoadError,
  Loading,
  PlatformBadge,
  SentimentBar,
  Steps,
  ago,
  compact,
} from "./shared";

const voices = [
  { key: "love", title: "What they love", Icon: Heart },
  { key: "annoys", title: "What annoys them", Icon: ThumbsDown },
  { key: "asks", title: "What they ask for", Icon: MessageCircle },
] as const;

function Theme({ t }: { t: InsightTheme }) {
  return (
    <li>
      <h3>{t.label}</h3>
      <q>{t.comments[0].text}</q>
      <a className="text-link" href={`#artist/posts/${t.postId}`}>
        {t.share}% of comments on {t.postTitle}
      </a>
    </li>
  );
}

export default function Audience() {
  const {
    channels,
    overview,
    analyzing,
    overviewStep,
    overviewError,
    analyze,
    posts,
    postsStatus,
    loadPosts,
    setForm,
  } = useCreator();
  const insights = useMemo(() => insightsFrom(posts), [posts]);
  useEffect(() => {
    if (!overview && !analyzing && !overviewError && channels.length) analyze();
  }, [overview, analyzing, overviewError, channels.length, analyze]);

  if (!overview && overviewError)
    return (
      <div className="cr-page">
        <PageHeader
          title="Your audience"
          subtitle={channels.map((c) => `@${c.handle}`).join(", ")}
        />
        <LoadError
          title="We couldn’t read your audience."
          description="Your channels are saved. Check your connection and try again."
          onRetry={analyze}
        >
          <Button onClick={() => go("artist/channels")}>Edit channels</Button>
        </LoadError>
      </div>
    );

  if (!overview)
    return (
      <div className="cr-loading">
        <h1>Reading your comments…</h1>
        <p className="muted">
          {channels.length} channel{channels.length === 1 ? "" : "s"}:{" "}
          {channels.map((c) => `@${c.handle}`).join(", ")}
        </p>
        <Steps steps={overviewSteps} current={analyzing ? overviewStep : 0} />
      </div>
    );

  const o = overview;
  return (
    <div className="cr-page">
      <PageHeader title={o.name} subtitle={o.description}>
        <DemoLabel>Simulated data</DemoLabel>
        <Button
          onClick={() => {
            analyze();
            loadPosts();
          }}
          disabled={analyzing}
        >
          <RefreshCw size={14} /> {analyzing ? "Refreshing…" : "Refresh"}
        </Button>
      </PageHeader>

      {overviewError && (
        <div className="cr-notice" role="alert">
          <span>
            Refresh failed. You’re still seeing the results from{" "}
            {ago(o.generatedAt)}.
          </span>
          <Button onClick={analyze}>Try again</Button>
        </div>
      )}

      <div className="cr-channels">
        {channels.map((c) => (
          <a key={c.id} href={c.url} target="_blank" rel="noreferrer">
            <PlatformBadge platform={c.platform} /> {compact(c.followers)}
          </a>
        ))}
        {o.sources && (
          <details className="cr-sources">
            <summary>{o.sources.length} sources</summary>
            <ul>
              {o.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {posts.length ? (
        <>
          <section className="cr-card cr-mood">
            <div className="row between">
              <h2>
                {insights.sentiment.positive}% positive,{" "}
                {insights.sentiment.negative}% negative
              </h2>
              <a className="text-link" href="#artist/posts">
                {compact(insights.comments)} comments on {posts.length} posts{" "}
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            </div>
            <SentimentBar {...insights.sentiment} />
            <p className="cr-lead">{o.conclusion}</p>
          </section>

          <div className="cr-voices">
            {voices.map(({ key, title, Icon }) => (
              <section key={key} className={`cr-card cr-voice ${key}`}>
                <h2>
                  <Icon size={16} aria-hidden="true" /> {title}
                </h2>
                {insights[key].length ? (
                  <ul>
                    {insights[key].map((t) => (
                      <Theme key={t.postId} t={t} />
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Nothing stands out yet.</p>
                )}
              </section>
            ))}
          </div>
        </>
      ) : postsStatus === "error" ? (
        <LoadError
          title="We couldn’t load your comments."
          description="The rest of the page is up to date."
          onRetry={loadPosts}
        />
      ) : postsStatus === "ready" ? (
        <section className="cr-card">
          <h2>No comments yet</h2>
          <p className="muted">
            We found no posts on these channels. Add another channel to see what
            viewers love, dislike and ask for.
          </p>
        </section>
      ) : (
        <Loading label="Loading comments" />
      )}

      <div className="cr-grid-2">
        <section className="cr-card">
          <h2>Who they are</h2>
          <ul className="cr-segments">
            {[...o.mainAudience, ...o.emergingAudience].map((s) => (
              <li key={s.name}>
                <div>
                  <h3>{s.name}</h3>
                  <p className="muted small">
                    {s.detail}
                    {s.growth >= 10 && (
                      <span className="positive"> +{s.growth}% in 90 days</span>
                    )}
                  </p>
                </div>
                <div className="cr-share">
                  <span style={{ width: `${s.share}%` }} />
                </div>
                <strong>{s.share}%</strong>
              </li>
            ))}
          </ul>
        </section>
        <section className="cr-card">
          <h2>Ideas to test</h2>
          <ol className="cr-ideas">
            {o.ideas.map((t) => (
              <li key={t.title}>
                <div>
                  <h3>{t.title}</h3>
                  <p className="muted small">{t.detail}</p>
                </div>
                <Button
                  aria-label={`Test this: ${t.title}`}
                  onClick={() => {
                    setForm({ idea: t.idea });
                    go("artist/hitlab");
                  }}
                >
                  Test this
                </Button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
