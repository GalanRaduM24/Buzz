import { useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  FlaskConical,
  Link2,
  Lock,
  MessageCircle,
  Send,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button, PageHeader, useToast } from "../components/ui";
import { useCreator } from "./store";
import { creatorApi, sandboxSteps } from "./api";
import { topFollowersFor } from "./mock";
import {
  isSellyChannels,
  sellyPilotLink,
  sellyPilotTitle,
} from "./personas/selly";
import { PlatformBadge, Steps, ago, compact } from "./shared";
import type { SandboxResult } from "./types";

function Result({ r }: { r: SandboxResult }) {
  const { shared, feedback, share, addFeedback, channels } = useCreator();
  const topFollowers = topFollowersFor(channels);
  const [picked, setPicked] = useState<string[]>(
    topFollowers.slice(0, 4).map((f) => f.id),
  );
  const notify = useToast();
  const sent = shared[r.id];
  const received = feedback[r.id] || [];
  useEffect(() => {
    if (!sent || received.length >= sent.length) return;
    const pending = topFollowers.filter(
      (f) =>
        sent.includes(f.id) && !received.some((x) => x.followerId === f.id),
    );
    return creatorApi.requestFeedback(r.id, pending, (f) =>
      addFeedback(r.id, f),
    );
  }, [sent]);
  const avg = received.length
    ? received.reduce((s, f) => s + f.rating, 0) / received.length
    : 0;

  return (
    <div className="cr-result">
      {r.thumbnail && (
        <section className="cr-card cr-clip">
          <a href={r.link} target="_blank" rel="noreferrer">
            <img src={r.thumbnail} alt="" />
            <span className="cr-clip-badge">
              <Lock size={11} /> Unlisted
            </span>
          </a>
          <div>
            {r.kind && <div className="eyebrow">{r.kind.toUpperCase()}</div>}
            <h2 className="cr-clip-title">{r.title}</h2>
            {r.premise && <p className="muted">{r.premise}</p>}
          </div>
        </section>
      )}
      <section className="cr-card cr-verdict">
        <div className="cr-score" aria-label={`Score ${r.score} out of 100`}>
          <strong>{r.score}</strong>
          <span>/100</span>
        </div>
        <div>
          <div className="eyebrow">VERDICT · {r.title}</div>
          <p className="cr-lead">{r.verdict}</p>
          <span className="small muted">
            Predicted first-week views: {compact(r.predictedViews[0])}–
            {compact(r.predictedViews[1])}
          </span>
        </div>
      </section>

      {(r.perception || r.impact) && (
        <div className="cr-grid-2">
          {r.perception && (
            <section className="cr-card">
              <h2>
                <MessageCircle size={16} /> What people will think
              </h2>
              <ul className="cr-perception">
                {r.perception.map((p) => (
                  <li key={p.opinion} className={p.tone}>
                    <span className="cr-perc-share">{p.share}%</span>
                    <p>{p.opinion}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.impact && (
            <section className="cr-card">
              <h2>
                <TrendingUp size={16} /> Predicted impact
              </h2>
              <ul className="cr-impact">
                {r.impact.map((m) => (
                  <li key={m.label}>
                    <span className="small muted">{m.label}</span>
                    <strong>{m.value}</strong>
                    <p className="small muted">{m.detail}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="cr-grid-2">
        <section className="cr-card">
          <h2>
            <Target size={16} /> Who it’s for
          </h2>
          <ol className="cr-fit">
            {r.targetAudience.map((t) => (
              <li key={t.name}>
                <div className="row between">
                  <strong>{t.name}</strong>
                  <span>{t.fit}% fit</span>
                </div>
                <div className="cr-share">
                  <span style={{ width: `${t.fit}%` }} />
                </div>
                <p className="muted small">{t.why}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="cr-card">
          <h2>How your audience would react</h2>
          <ul className="cr-reactions">
            {r.reactions.map((x) => (
              <li key={x.segment}>
                <div className="row between">
                  <strong>{x.segment}</strong>
                  <span className={x.score >= 0 ? "cr-up" : "cr-down"}>
                    {x.score > 0 ? "+" : ""}
                    {x.score}
                  </span>
                </div>
                <div className="cr-diverge" aria-hidden="true">
                  <span
                    style={{
                      left: x.score >= 0 ? "50%" : `${50 + x.score / 2}%`,
                      width: `${Math.abs(x.score) / 2}%`,
                    }}
                    className={x.score >= 0 ? "pos" : "neg"}
                  />
                </div>
                <q className="muted small">{x.quote}</q>
                <span className="small cr-meta">
                  {x.stayProbability}% likely to stay following
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="cr-grid-2">
        <section className="cr-card">
          <h2>
            <ArrowUpRight size={16} className="cr-up" /> Audience you could gain
          </h2>
          <ul className="cr-shift">
            {r.gains.map((g) => (
              <li key={g.segment}>
                <strong>{g.segment}</strong>{" "}
                <span className="cr-up">{g.size}</span>
                <p className="muted small">{g.why}</p>
              </li>
            ))}
          </ul>
          <h2>
            <ArrowDownRight size={16} className="cr-down" /> Audience at risk
          </h2>
          <ul className="cr-shift">
            {r.risks.map((g) => (
              <li key={g.segment}>
                <strong>{g.segment}</strong>{" "}
                <span className="cr-down">{g.size}</span>
                <p className="muted small">{g.why}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="cr-card">
          <h2>Moments that matter</h2>
          <ul className="cr-moments">
            {r.moments.map((m) => (
              <li key={m.time} className={m.tone}>
                <code>{m.time}</code>
                {m.note}
              </li>
            ))}
          </ul>
          <h3 className="cr-subhead">Before you publish</h3>
          <ul className="cr-checklist">
            {r.suggestions.map((s) => (
              <li key={s}>
                <Check size={13} /> {s}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="cr-card">
        <div className="row between">
          <h2>
            <Send size={16} /> Ask your top followers
          </h2>
          {received.length > 0 && (
            <span className="cr-rating">
              <Star size={13} /> {avg.toFixed(1)} avg · {received.length}/
              {sent?.length} replied
            </span>
          )}
        </div>
        {!sent ? (
          <>
            <p className="muted small">
              Send the private link to your most engaged followers for a quick
              rating and comment. They see the clip before anyone else.
            </p>
            <ul className="cr-followers">
              {topFollowers.map((f) => (
                <li key={f.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={picked.includes(f.id)}
                      onChange={() =>
                        setPicked(
                          picked.includes(f.id)
                            ? picked.filter((x) => x !== f.id)
                            : [...picked, f.id],
                        )
                      }
                    />
                    <PlatformBadge platform={f.platform} />
                    <strong>{f.name}</strong>
                    <span className="muted small">
                      @{f.handle} · {f.segment} · {f.engagement} engagement
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <Button
              variant="primary"
              disabled={!picked.length}
              onClick={() => {
                share(r.id, picked);
                notify(`Private link sent to ${picked.length} followers.`);
              }}
            >
              <Send size={14} /> Send to {picked.length} followers
            </Button>
          </>
        ) : (
          <ul className="cr-feedback" aria-live="polite">
            {topFollowers
              .filter((f) => sent.includes(f.id))
              .map((f) => {
                const fb = received.find((x) => x.followerId === f.id);
                return (
                  <li key={f.id} className={fb ? "" : "pending"}>
                    <PlatformBadge platform={f.platform} />
                    <strong>{f.name}</strong>
                    {fb ? (
                      <>
                        <span
                          className="cr-stars"
                          aria-label={`${fb.rating} of 5`}
                        >
                          {"★".repeat(fb.rating)}
                          {"☆".repeat(5 - fb.rating)}
                        </span>
                        <p>{fb.text}</p>
                        <span className="small muted">
                          {fb.wouldShare ? "Would share" : "Would not share"}
                        </span>
                      </>
                    ) : (
                      <span className="muted small">Waiting for feedback…</span>
                    )}
                  </li>
                );
              })}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function HitLabSandbox() {
  const { sandbox, addSandbox, channels } = useCreator();
  const selly = isSellyChannels(channels);
  // Selly's form comes pre-filled with the “Fugiți de acasă” pilot; nothing
  // is analysed until the user runs the test.
  const [link, setLink] = useState(selly ? sellyPilotLink : "");
  const [title, setTitle] = useState(selly ? sellyPilotTitle : "");
  const [goal, setGoal] = useState("");
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(sandbox[0]?.id ?? null);
  const open = sandbox.find((r) => r.id === openId);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!/^https?:\/\/\S+\.\S+/.test(link.trim())) {
      setError(
        "Paste a full link, e.g. an unlisted YouTube or private Drive link.",
      );
      return;
    }
    setError("");
    setRunning(true);
    const r = await creatorApi.analyzeClip(
      { link: link.trim(), title: title.trim(), goal: goal.trim(), channels },
      setStep,
    );
    addSandbox(r);
    setOpenId(r.id);
    setRunning(false);
    setLink("");
    setTitle("");
    setGoal("");
  }

  return (
    <div className="cr-page">
      <PageHeader
        eyebrow="03 / HITLAB"
        title="Test it before the world sees it."
        subtitle="Drop an unlisted clip. Get a market read on who it reaches and how your audience reacts."
      ></PageHeader>

      <div className="cr-lab">
        <aside>
          <form className="cr-card cr-lab-form" onSubmit={run}>
            <h2>
              <FlaskConical size={16} /> New test
            </h2>
            <label className="field-label">
              Unlisted clip link
              <span className="cr-input-icon">
                <Link2 size={14} />
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder={
                    selly ? sellyPilotLink : "https://youtu.be/…  (unlisted)"
                  }
                  aria-invalid={!!error}
                  disabled={running}
                />
              </span>
            </label>
            <label className="field-label">
              <span>
                Working title <span className="muted">(optional)</span>
              </span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={selly ? sellyPilotTitle : "Working title"}
                disabled={running}
              />
            </label>
            <label className="field-label">
              <span>
                Who do you want to reach?{" "}
                <span className="muted">(optional)</span>
              </span>
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Personal finance"
                disabled={running}
              />
            </label>
            {error && (
              <p className="cr-error" role="alert">
                {error}
              </p>
            )}
            {running ? (
              <Steps steps={sandboxSteps} current={step} />
            ) : (
              <Button variant="primary" type="submit">
                Run market research
              </Button>
            )}
          </form>
          {sandbox.length > 0 && (
            <div className="cr-card">
              <div className="eyebrow">PREVIOUS TESTS</div>
              <ul className="cr-history">
                {sandbox.map((r) => (
                  <li key={r.id}>
                    <button
                      className={r.id === open?.id ? "active" : ""}
                      onClick={() => setOpenId(r.id)}
                    >
                      <strong>{r.title}</strong>
                      <span className="small muted">
                        {r.score}/100 · {ago(r.createdAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
        <div>
          {open ? (
            <Result key={open.id} r={open} />
          ) : (
            <div className="cr-card cr-lab-empty">
              <FlaskConical size={28} />
              <h2>No test yet</h2>
              <p className="muted">
                Upload the clip as unlisted or private, paste the link, and
                HitLab predicts who it’s for, how each part of your audience
                reacts, and whether it wins or loses followers. Then send it to
                your top fans for real feedback.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
