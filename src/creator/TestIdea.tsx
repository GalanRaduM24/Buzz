import {
  ArrowRight,
  Heart,
  ImagePlus,
  Pencil,
  Plus,
  ThumbsDown,
  X,
} from "lucide-react";
import { Button, DemoLabel, PageHeader } from "../components/ui";
import { go } from "../lib/session";
import { emptyIdea, maxVersions, useCreator } from "./store";
import type { IdeaForm } from "./store";
import { ideaSteps } from "./api";
import { exampleVersions } from "./mock";
import { Score, Steps, versionName } from "./shared";
import type { Idea, IdeaReaction, IdeaResult } from "./types";

function Form({ form }: { form: IdeaForm }) {
  const { versions, channels, testing, testStep, testError, setForm, runTest } =
    useCreator();
  const { idea, slot } = form;
  const change = (part: Partial<Idea>) =>
    setForm({ slot, idea: { ...idea, ...part } });
  const editing = slot !== undefined && slot < versions.length;
  return (
    <form
      className="cr-card cr-idea-form"
      onSubmit={(e) => {
        e.preventDefault();
        runTest();
      }}
    >
      <div className="row between">
        <h2>
          {slot === undefined ? "Your idea" : `Version ${versionName(slot)}`}
        </h2>
        {!editing && (
          <button
            type="button"
            className="text-link"
            disabled={testing}
            onClick={() => change(exampleVersions(channels)[slot ?? 0])}
          >
            Use an example
          </button>
        )}
      </div>
      <div className="cr-idea-fields">
        <div>
          <label className="field-label">
            The idea, in 2 or 3 sentences
            <textarea
              required
              rows={4}
              maxLength={600}
              value={idea.text}
              disabled={testing}
              placeholder="What happens in the video, and why would people watch?"
              onChange={(e) => change({ text: e.target.value })}
            />
          </label>
          <label className="field-label">
            Title
            <input
              required
              maxLength={100}
              value={idea.title}
              disabled={testing}
              placeholder="As viewers will see it"
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
        </div>
        <div className="cr-thumbnail">
          <label className="field-label">
            Thumbnail (optional)
            <span className="cr-drop">
              {idea.thumbnail ? (
                <img src={idea.thumbnail} alt="" />
              ) : (
                <>
                  <ImagePlus size={20} aria-hidden="true" /> Choose an image
                </>
              )}
            </span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={testing}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) change({ thumbnail: URL.createObjectURL(file) });
                e.target.value = "";
              }}
            />
          </label>
          {idea.thumbnail && !testing && (
            <button
              type="button"
              className="icon-button"
              aria-label="Remove thumbnail"
              onClick={() => change({ thumbnail: undefined })}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>
      {testError && (
        <p className="form-error" role="alert">
          We couldn’t test this idea. Your text is still here, so you can try
          again.
        </p>
      )}
      {testing ? (
        <Steps steps={ideaSteps} current={testStep} />
      ) : (
        <div className="row cr-idea-actions">
          <Button variant="primary" type="submit">
            {testError
              ? "Try again"
              : editing
                ? "Test again"
                : "Test this idea"}
          </Button>
          {versions.length > 0 && (
            <Button type="button" variant="ghost" onClick={() => setForm(null)}>
              Cancel
            </Button>
          )}
          {slot === undefined && versions.length > 0 && (
            <span className="small muted">
              This starts a new idea and clears the one you tested.
            </span>
          )}
        </div>
      )}
    </form>
  );
}

function Reactions({ list, empty }: { list: IdeaReaction[]; empty: string }) {
  if (!list.length) return <p className="muted">{empty}</p>;
  return (
    <ul>
      {list.map((x) => (
        <li key={x.who + x.why}>
          <h3>{x.who}</h3>
          <p>{x.why}</p>
          {x.comment && <q>{x.comment}</q>}
        </li>
      ))}
    </ul>
  );
}

function Result({ r, onEdit }: { r: IdeaResult; onEdit: () => void }) {
  return (
    <>
      <section className="cr-card cr-verdict">
        <div className="cr-idea">
          {r.idea.thumbnail && <img src={r.idea.thumbnail} alt="" />}
          <div>
            <h2>{r.idea.title}</h2>
            <p className="muted">{r.idea.text}</p>
          </div>
          <Button variant="ghost" onClick={onEdit}>
            <Pencil size={14} /> Edit idea
          </Button>
        </div>
        <div className="cr-answer">
          <Score value={r.score} />
          <div>
            <p className="cr-lead">{r.verdict}</p>
            <p>
              <strong>One thing to improve:</strong> {r.improve}
            </p>
          </div>
        </div>
      </section>

      <div className="cr-grid-2">
        <section className="cr-card cr-voice love">
          <h2>
            <Heart size={16} aria-hidden="true" /> Who will like it
          </h2>
          <Reactions
            list={r.likes}
            empty="No group in your comments has a clear reason to watch yet."
          />
        </section>
        <section className="cr-card cr-voice annoys">
          <h2>
            <ThumbsDown size={16} aria-hidden="true" /> Who may object
          </h2>
          <Reactions
            list={r.objections}
            empty="Nothing in your comments speaks against this idea."
          />
        </section>
      </div>

      <section className="cr-card">
        <h2>What people will think</h2>
        <ul className="cr-perception">
          {r.opinions.map((o) => (
            <li key={o.text} className={o.tone}>
              <strong>{o.share}%</strong>
              <p>{o.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function TestIdea() {
  const { versions, shown, form, show, setForm } = useCreator();
  const current = form ?? (versions.length ? null : { idea: emptyIdea });
  return (
    <div className="cr-page">
      <PageHeader
        title="Test an idea"
        subtitle="See who will like it and who may object, based on what your viewers already say."
      >
        <DemoLabel>Simulated prediction</DemoLabel>
      </PageHeader>

      {versions.length > 0 && (
        <div className="cr-versions">
          <div role="group" aria-label="Versions">
            {versions.map((v, i) => (
              <button
                key={v.id}
                aria-pressed={form ? form.slot === i : shown === i}
                onClick={() => show(i)}
              >
                Version {versionName(i)} <strong>{v.score}</strong>
              </button>
            ))}
            {versions.length < maxVersions && (
              <button
                aria-pressed={form?.slot === versions.length}
                onClick={() =>
                  setForm({
                    slot: versions.length,
                    idea: { ...emptyIdea, text: versions[0].idea.text },
                  })
                }
              >
                <Plus size={14} aria-hidden="true" /> Add version{" "}
                {versionName(versions.length)}
              </button>
            )}
          </div>
          {versions.length > 1 && (
            <Button variant="primary" onClick={() => go("artist/compare")}>
              Compare versions <ArrowRight size={14} />
            </Button>
          )}
        </div>
      )}

      {current ? (
        <Form form={current} />
      ) : (
        <Result
          r={versions[shown]}
          onEdit={() => setForm({ slot: shown, idea: versions[shown].idea })}
        />
      )}
    </div>
  );
}
