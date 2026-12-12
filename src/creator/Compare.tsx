import { Button, DemoLabel, Empty, PageHeader } from "../components/ui";
import { go } from "../lib/session";
import { emptyIdea, useCreator } from "./store";
import { reasonFor } from "./mockIdea";
import { Score, versionName } from "./shared";
import type { IdeaReaction } from "./types";

const names = (list: IdeaReaction[]) =>
  list.length ? list.map((x) => x.who).join(", ") : "Nobody stands out";

export default function Compare() {
  const { versions, show, setForm } = useCreator();
  if (versions.length < 2)
    return (
      <div className="cr-page">
        <PageHeader
          title="Compare and choose"
          subtitle="Put 2 or 3 versions of an idea side by side."
        />
        <Empty
          title="Nothing to compare yet."
          description={
            versions.length
              ? "You tested version A. Now change the title, the thumbnail or the idea."
              : "Test an idea first, then add a second version."
          }
        >
          <Button
            variant="primary"
            onClick={() => {
              if (versions.length)
                setForm({
                  slot: 1,
                  idea: { ...emptyIdea, text: versions[0].idea.text },
                });
              go("artist/hitlab");
            }}
          >
            {versions.length ? "Add version B" : "Test an idea"}
          </Button>
        </Empty>
      </div>
    );

  const best = versions.reduce((a, b) => (b.score > a.score ? b : a));
  const thumbnails = versions.some((v) => v.idea.thumbnail);
  return (
    <div className="cr-page">
      <PageHeader
        title="Compare and choose"
        subtitle={`${versions.length} versions, checked against the same comments.`}
      >
        <DemoLabel>Simulated prediction</DemoLabel>
        <Button
          onClick={() => {
            setForm({ idea: emptyIdea });
            go("artist/hitlab");
          }}
        >
          Start a new idea
        </Button>
      </PageHeader>

      <section className="cr-card cr-pick">
        <h2>
          Go with version {versionName(versions.indexOf(best))}:{" "}
          {best.idea.title}
        </h2>
        <p>
          {reasonFor(
            best,
            versions.filter((v) => v !== best),
          )}
        </p>
        <p>
          <strong>One thing to improve:</strong> {best.improve}
        </p>
      </section>

      <div className="cr-compare">
        {versions.map((v, i) => (
          <section
            key={v.id}
            className={`cr-card ${v === best ? "best" : ""}`}
            aria-label={`Version ${versionName(i)}`}
          >
            <div className="row between">
              <span>
                Version {versionName(i)}
                {v === best && (
                  <strong className="positive"> · Our pick</strong>
                )}
              </span>
              <Score value={v.score} />
            </div>
            <div>
              {thumbnails && (
                <div className="cr-drop">
                  {v.idea.thumbnail ? (
                    <img src={v.idea.thumbnail} alt="" />
                  ) : (
                    "No thumbnail"
                  )}
                </div>
              )}
              <h2>{v.idea.title}</h2>
            </div>
            <div>
              <h3>Who will like it</h3>
              <p>{names(v.likes)}</p>
            </div>
            <div>
              <h3>Who may object</h3>
              <p>{names(v.objections)}</p>
            </div>
            <div>
              <h3>One thing to improve</h3>
              <p>{v.improve}</p>
            </div>
            <Button
              onClick={() => {
                show(i);
                go("artist/hitlab");
              }}
            >
              Open version {versionName(i)}
            </Button>
          </section>
        ))}
      </div>
    </div>
  );
}
