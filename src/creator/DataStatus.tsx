import { Button } from "../components/ui";
import { useCreator } from "./store";
import { useMode } from "../live/mode";

export default function DataStatus({
  insights = false,
}: {
  insights?: boolean;
}) {
  const { data, analyzing, syncData, researchInsights } = useCreator();
  const mode = useMode((s) => s.mode);
  if (mode !== "live" && data)
    return (
      <div className="ns-data-status" role="status">
        <div>
          <strong>Historical public data · Prewritten AI briefing</strong>
          <p>
            {data.posts.length} snapshot posts · Collected{" "}
            {data.sync?.lastSuccessAt
              ? new Date(data.sync.lastSuccessAt).toLocaleString()
              : "date unavailable"}{" "}
            · Global Records roster
          </p>
          <small>
            Observed values come from the historical public snapshot with their
            collection dates. Briefings were written before the demo and are not
            generated or refreshed here. No API or AI requests.
          </small>
        </div>
      </div>
    );
  if (mode !== "live" || !data) return null;
  const sync = data.sync;
  const historical =
    data.accounts.some((a) => a.metrics?.sourceKind === "historical") ||
    data.posts.some((p) => p.sourceKind === "historical");
  const more = sync && Object.values(sync.cursors).some(Boolean);
  return (
    <div className="ns-data-status" role="status">
      <div>
        <strong>
          {sync?.status === "error"
            ? "Sync failed · saved data retained"
            : sync?.complete
              ? "Public YouTube collection complete for this period"
              : "Partial public collection"}
        </strong>
        <p>
          {data.posts.length} collected items · Last successful sync:{" "}
          {sync?.lastSuccessAt
            ? new Date(sync.lastSuccessAt).toLocaleString()
            : "not yet available"}
          {historical ? " · Includes historical roster snapshots" : ""}
        </p>
        <small>
          YouTube Data API v3 · Cached values retain collection dates. Shorts
          are labelled only when verified by a collected Shorts URL.
          Instagram/TikTok identifiers do not grant analytics access.
        </small>
        {sync?.unavailable ? (
          <p>
            {sync.unavailable} playlist entries were unavailable from the public
            video API.
          </p>
        ) : null}
        {sync?.errors.map((e) => (
          <p key={e}>{e}</p>
        ))}
        {data.roster.status === "missing" && (
          <p>
            Artist roster unavailable: place global-records-artists.json in
            data/ or set ARTIST_ROSTER_PATH.
          </p>
        )}
      </div>
      <div className="row">
        {more && (
          <Button
            disabled={analyzing}
            onClick={() => void syncData(false, true)}
          >
            Load more history
          </Button>
        )}
        {insights && (
          <Button disabled={analyzing} onClick={() => void researchInsights()}>
            {analyzing
              ? "Working…"
              : data.insights
                ? "Refresh AI insights"
                : "Generate AI insights"}
          </Button>
        )}
      </div>
    </div>
  );
}
