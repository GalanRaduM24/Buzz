import { useEffect } from "react";
import { ErrorState } from "../components/states";
import { useMode } from "../live/mode";
import { useStudio } from "./studio";
import { useCreator } from "./store";
import { Button } from "../components/ui";
import { enableSamplePreview } from "./adapters";
import { isSellyChannels } from "./personas/selly";
import { Steps } from "./shared";
import OverviewBody from "./OverviewBody";

export default function Overview({
  section = "summary",
}: {
  section?: string;
}) {
  const {
    channels,
    overview,
    analyzing,
    overviewStep,
    overviewProgress,
    overviewError,
    overviewWarnings,
    analyze,
  } = useCreator();
  const mode = useMode((s) => s.mode);
  const studio = useStudio((s) => s.status);
  useEffect(() => {
    if (!overview && !analyzing && !overviewError && channels.length)
      void analyze();
  }, [overview, analyzing, overviewError, channels.length, analyze]);

  if (!overview)
    return (
      <div className="hl-page">
        <header className="hl-head">
          <div>
            <h1>Overview</h1>
            <p className="muted">
              {channels.map((c) => `@${c.handle}`).join(" · ")}
            </p>
          </div>
        </header>
        {overviewError ? (
          <>
            <ErrorState
              title={overviewError.title}
              message={overviewError.message}
              onRetry={() => void analyze()}
              retryLabel="Retry analysis"
            />
            {mode === "demo" && isSellyChannels(channels) && (
              <div className="ns-sample-choice">
                <p>
                  The provider could not complete this request. You can
                  explicitly load the existing labelled Selly sample to review
                  the frontend.
                </p>
                <Button
                  onClick={() => {
                    enableSamplePreview();
                    useCreator.getState().setChannels(channels);
                  }}
                >
                  Load labelled sample preview
                </Button>
              </div>
            )}
          </>
        ) : overviewProgress && !overviewProgress.simulated ? (
          <div className="hl-progress" role="status" aria-live="polite">
            <strong>{overviewProgress.label}…</strong>
            <div className="hl-progress-bar">
              <i className="indeterminate" />
            </div>
          </div>
        ) : (
          <div className="cr-loading" role="status">
            <Steps
              steps={[
                "Searching the web for coverage",
                "Reading public profiles",
                "Sampling comments across channels",
                "Clustering audience and discussions",
                "Writing conclusion and advice",
              ]}
              current={analyzing ? overviewStep : 0}
            />
            {mode === "demo" &&
              (!studio?.configured ||
                sessionStorage.getItem("buzz-sample-preview") === "selly") && (
                <p className="small muted">Demo progress with sample data.</p>
              )}
            {mode === "demo" &&
              studio?.configured &&
              sessionStorage.getItem("buzz-sample-preview") !== "selly" && (
                <p className="small muted">
                  {studio.provider === "claude" ? "Claude" : "Gemini"} is
                  researching public sources. This takes 1–3 minutes.
                </p>
              )}
          </div>
        )}
      </div>
    );
  return (
    <OverviewBody
      o={overview}
      section={section}
      warnings={overviewWarnings}
      analyzing={analyzing}
      onRefresh={() => void analyze()}
      errorTitle={overviewError?.message}
    />
  );
}
