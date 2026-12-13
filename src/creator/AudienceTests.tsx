import { useEffect, useState } from "react";
import { Button } from "../components/ui";
import { ErrorState } from "../components/states";
import { useMode } from "../live/mode";
import { describeError, hasToken, request } from "../live/http";
import type { LiveExperiment, LiveResults, LiveWallet } from "../live/contract";
import { Unavailable } from "./NightShell";
import { useCreator } from "./store";
export default function AudienceTests() {
  const mode = useMode((s) => s.mode);
  const key = useCreator((s) => s.key);
  const enabled = mode === "live" && hasToken();
  const [experiments, setExperiments] = useState<LiveExperiment[]>([]);
  const [wallet, setWallet] = useState<LiveWallet | null>(null);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(
    null,
  );
  const [results, setResults] = useState<LiveResults | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setExperiments([]);
    setWallet(null);
    setResults(null);
    if (!enabled) return;
    const controller = new AbortController();
    void Promise.all([
      request<LiveExperiment[]>("/experiments", { signal: controller.signal }),
      request<LiveWallet>("/wallet", { signal: controller.signal }),
    ])
      .then(([e, w]) => {
        setExperiments(e);
        setWallet(w);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(describeError(e));
      });
    return () => controller.abort();
  }, [enabled, key]);
  async function inspect(id: string) {
    setLoading(true);
    setError(null);
    try {
      const r = await request<LiveResults>(
        `/experiments/${encodeURIComponent(id)}/results`,
      );
      if (useCreator.getState().key === key) setResults(r);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="ns-audience-tests">
      <h2>Audience tests</h2>
      <p>
        Real people. Consented playback. Feedback you can review before a reward
        is issued.
      </p>
      {enabled ? (
        <>
          {wallet && wallet.role === "creator" && (
            <dl className="ns-wallet">
              <div>
                <dt>Available points</dt>
                <dd>{wallet.availablePoints}</dd>
              </div>
              <div>
                <dt>Reserved</dt>
                <dd>{wallet.reservedPoints}</dd>
              </div>
              <div>
                <dt>Awarded</dt>
                <dd>{wallet.awardedPoints}</dd>
              </div>
            </dl>
          )}
          {experiments.map((e) => (
            <article className="ns-campaign" key={e.id}>
              <h3>{e.title}</h3>
              <span className="ns-tag">{e.bounty.status}</span>
              <p>
                {e.bounty.pointsPerReview} points per review ·{" "}
                {e.bounty.remainingSlots} slots remaining
              </p>
              <Button disabled={loading} onClick={() => void inspect(e.id)}>
                View feedback & retention
              </Button>
            </article>
          ))}
          {!experiments.length && (
            <Unavailable
              title="No audience campaigns"
              reason="No experiments were returned for this account. Campaign creation and review controls are planned for the next frontend phase."
              planned
            />
          )}
          {results && (
            <div className="ns-campaign-result">
              <h3>Campaign results</h3>
              <p>
                {results.claimed} claimed · {results.submitted} submitted ·{" "}
                {results.approved} approved
              </p>
              <p>
                Consented playback sample: n = {results.retention.sampleSize}
              </p>
              {results.questions.map((q) => (
                <p key={q.questionId}>
                  {q.questionId}:{" "}
                  {q.averageRating == null
                    ? `${q.answerCount} answers`
                    : `${q.averageRating.toFixed(1)} average rating`}{" "}
                  · n = {q.answerCount}
                </p>
              ))}
              {results.retention.sampleSize > 0 ? (
                <div className="ns-retention">
                  {results.retention.points.map((p) => (
                    <div key={p.seconds}>
                      <span>{p.seconds}s</span>
                      <meter min="0" max="100" value={p.percent} />
                      <span>{p.percent}%</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">No consented playback yet.</p>
              )}
            </div>
          )}
        </>
      ) : (
        <Unavailable
          title="Live campaigns & rewards"
          reason="Sign in to a LIVE creator account to load existing campaigns, participant states and points. Demo follower feedback is labelled separately inside analysis details."
        />
      )}
      {error && (
        <ErrorState compact title={error.title} message={error.message} />
      )}
    </section>
  );
}
