import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Headphones,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  Button,
  DemoLabel,
  IconButton,
  Modal,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";
import { GenreChips } from "../auth/Onboarding";
import { useResearch, go } from "./state";
import { useStore } from "../lib/store";
import { experimentFixture } from "./fixtures";
import type { Experiment, Variant } from "./types";
import { spring } from "../lib/motion";
export default function Builder({ id }: { id?: string }) {
  const { experiments, saveExperiment, draft, setDraft } = useResearch();
  const context = useStore((s) => s.context);
  const [form, setForm] = useState<Experiment>(
    () =>
      experiments.find((e) => e.id === id) ||
      draft || {
        ...experimentFixture,
        id: crypto.randomUUID(),
        title: context ? `${context.topic} / audience test` : "",
        objective: context
          ? `Test the audience hypothesis behind: ${context.title}`
          : "",
        status: "Draft",
        valid: 0,
        pending: 0,
        createdAt: new Date().toISOString().slice(0, 10),
      },
  );
  const [review, setReview] = useState(false);
  const [rights, setRights] = useState(false);
  const [preview, setPreview] = useState<Variant | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);
  const notify = useToast();
  useEffect(() => {
    setDraft(form);
  }, [form, setDraft]);
  function update(p: Partial<Experiment>) {
    setForm((s) => ({ ...s, ...p }));
  }
  function move(from: number, to: number) {
    const next = [...form.variants];
    const [v] = next.splice(from, 1);
    next.splice(to, 0, v);
    update({ variants: next });
  }
  function addFiles(files: FileList | null) {
    if (!files) return;
    const next: Variant[] = [];
    for (const f of Array.from(files)) {
      const type = f.type.startsWith("video/")
        ? "video"
        : f.type.startsWith("audio/")
          ? "audio"
          : f.type.startsWith("image/")
            ? "image"
            : null;
      if (!type) {
        notify("Use a video, audio, or image file.");
        continue;
      }
      const src = URL.createObjectURL(f);
      objectUrls.current.push(src);
      const v: Variant = {
        id: crypto.randomUUID(),
        name: f.name.replace(/\.[^.]+$/, ""),
        image: type === "image" ? src : "/media/artist.jpg",
        src,
        type,
        duration: 0,
        size: f.size,
        local: true,
      };
      next.push(v);
      if (type !== "image") {
        const media = document.createElement(type);
        media.preload = "metadata";
        media.src = src;
        media.onloadedmetadata = () => {
          setForm((s) => ({
            ...s,
            variants: s.variants.map((x) =>
              x.id === v.id
                ? {
                    ...x,
                    duration: Number.isFinite(media.duration)
                      ? media.duration
                      : 0,
                  }
                : x,
            ),
          }));
          media.removeAttribute("src");
          media.load();
        };
      }
    }
    update({ variants: [...form.variants, ...next] });
    notify("Media loaded in your browser. Nothing was uploaded.");
  }
  function save() {
    saveExperiment({
      ...form,
      title: form.title.trim() || "Untitled experiment",
      status: "Draft",
    });
    notify("Draft saved in this demo session.");
    go("artist/experiments");
  }
  async function launch() {
    if (!rights) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 450));
    saveExperiment({ ...form, status: "Collecting" });
    setBusy(false);
    notify(
      "Demo experiment opened. No live recruitment or rewards were started.",
    );
    go(`artist/results/${form.id}`);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.variants.length < 2) {
      setError("Add at least two creative variants.");
      return;
    }
    if (!form.genres.length) {
      setError("Choose at least one audience genre.");
      return;
    }
    setError("");
    setReview(true);
    window.scrollTo(0, 0);
  }
  return (
    <>
      <button
        className="back-link"
        onClick={() => {
          if (review) setReview(false);
          else go("artist/experiments");
        }}
      >
        <ArrowLeft size={13} />
        {review ? "Back to configuration" : "All experiments"}
      </button>
      <PageHeader
        eyebrow={`HITLAB / ${review ? "LAUNCH REVIEW" : "EXPERIMENT BUILDER"}`}
        title={review ? "One last look." : "A question worth testing."}
        subtitle={
          review
            ? "Check the details before inviting your audience."
            : "Bring your creative. Define your audience. Learn what connects."
        }
      >
        <DemoLabel>Session draft</DemoLabel>
        <Button onClick={save}>
          <Save size={14} />
          Save draft
        </Button>
      </PageHeader>
      <div className="builder-step">
        <span className={!review ? "active" : "complete"}>
          <i>{review ? <Check size={11} /> : "01"}</i>Define your research
        </span>
        <ChevronRight size={13} />
        <span className={review ? "active" : ""}>
          <i>02</i>Review & launch
        </span>
      </div>
      <AnimatePresence mode="wait">
        {review ? (
          <motion.div
            key="review"
            initial={{ x: 30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={spring}
            className="launch-review"
          >
            <section className="review-summary">
              <div className="eyebrow accent">YOUR PRIVATE EXPERIMENT</div>
              <h2>{form.title}</h2>
              <p>{form.objective}</p>
              <div className="review-variants">
                {form.variants.map((v, i) => (
                  <button onClick={() => setPreview(v)} key={v.id}>
                    <img src={v.image} alt="Creative variant" />
                    <span>
                      {String.fromCharCode(65 + i)} / {v.name}
                    </span>
                  </button>
                ))}
              </div>
              <dl className="research-details">
                <div>
                  <dt>Research question</dt>
                  <dd>{form.question}</dd>
                </div>
                <div>
                  <dt>Audience</dt>
                  <dd>
                    {form.genres.join(", ")} · {form.age} · {form.market} ·{" "}
                    {form.language}
                  </dd>
                </div>
                <div>
                  <dt>Target & duration</dt>
                  <dd>
                    {form.target} validated responses · {form.days} days
                  </dd>
                </div>
                <div>
                  <dt>Assignment</dt>
                  <dd>
                    {form.strategy} · one supplied assignment per participant
                  </dd>
                </div>
                <div>
                  <dt>Reward rule</dt>
                  <dd>
                    {form.points} points / {form.threshold} validated reviews ·{" "}
                    {form.budget.toLocaleString()} point demo budget
                  </dd>
                </div>
                <div>
                  <dt>Validation</dt>
                  <dd>
                    Required answers, relevance, playback evidence, uncertainty
                    & human review
                  </dd>
                </div>
              </dl>
            </section>
            <aside className="launch-consent">
              <ShieldCheck size={25} strokeWidth={1.4} />
              <h2>Private by design.</h2>
              <p>
                Participants see their assigned material. They won’t see variant
                rankings or other responses.
              </p>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rights}
                  onChange={(e) => setRights(e.target.checked)}
                />
                I have the rights to test these materials and agree to the
                stated research and reward rules.
              </label>
              <Button
                variant="primary"
                disabled={!rights || busy}
                onClick={launch}
              >
                {busy ? "Preparing demo…" : "Launch demo experiment"}
                <ArrowRight size={14} />
              </Button>
              <p className="small muted">
                Explicit demonstration action. No participants are contacted and
                no points are reserved.
              </p>
            </aside>
          </motion.div>
        ) : (
          <motion.form
            key="configure"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={spring}
            onSubmit={submit}
            className="builder-grid"
          >
            <div className="builder-main">
              <section>
                <div className="numbered-heading">
                  <span>01</span>
                  <h2>The question.</h2>
                </div>
                <label className="field-label">
                  Experiment title
                  <input
                    required
                    value={form.title}
                    onChange={(e) => update({ title: e.target.value })}
                    placeholder="e.g. After Hours / the first impression"
                  />
                </label>
                <label className="field-label">
                  Research objective
                  <textarea
                    required
                    rows={2}
                    value={form.objective}
                    onChange={(e) => update({ objective: e.target.value })}
                    placeholder="What would you like to understand?"
                  />
                </label>
              </section>
              <section>
                <div className="numbered-heading">
                  <span>02</span>
                  <h2>The creative.</h2>
                  <span className="small muted">Your existing content</span>
                </div>
                <div className="builder-variants">
                  {form.variants.map((v, i) => (
                    <motion.div
                      layout
                      key={v.id}
                      draggable
                      onDragStart={() => setDragIndex(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIndex !== null) move(dragIndex, i);
                      }}
                    >
                      <button
                        type="button"
                        className="builder-variant-preview"
                        onClick={() => setPreview(v)}
                      >
                        <img
                          src={v.image}
                          alt={`Variant ${String.fromCharCode(65 + i)}`}
                        />
                        <span>{String.fromCharCode(65 + i)}</span>
                        {v.type === "audio" && <Headphones size={24} />}
                      </button>
                      <input
                        aria-label={`Variant ${i + 1} name`}
                        value={v.name}
                        onChange={(e) =>
                          update({
                            variants: form.variants.map((x) =>
                              x.id === v.id
                                ? { ...x, name: e.target.value }
                                : x,
                            ),
                          })
                        }
                      />
                      <div className="row between">
                        <span>
                          {v.duration ? `${v.duration.toFixed(1)}s · ` : ""}
                          {v.type.toUpperCase()}
                          {v.size
                            ? ` · ${(v.size / 1048576).toFixed(1)} MB`
                            : " · DEMO"}
                        </span>
                        <div className="row">
                          <IconButton
                            type="button"
                            aria-label={`Move variant ${i + 1} earlier`}
                            disabled={i === 0}
                            onClick={() => move(i, i - 1)}
                          >
                            <ArrowLeft size={11} />
                          </IconButton>
                          <IconButton
                            type="button"
                            aria-label={`Remove variant ${i + 1}`}
                            onClick={() =>
                              update({
                                variants: form.variants.filter(
                                  (x) => x.id !== v.id,
                                ),
                              })
                            }
                          >
                            <Trash2 size={12} />
                          </IconButton>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div
                  className={`research-upload ${drag ? "drag-over" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    addFiles(e.dataTransfer.files);
                  }}
                >
                  <Upload size={19} />
                  <div>
                    <strong>Drop your existing creative here</strong>
                    <span>
                      Video, audio, images, or artwork · Local preview
                    </span>
                  </div>
                  <Button type="button" onClick={() => file.current?.click()}>
                    <Plus size={13} />
                    Add media
                  </Button>
                  <input
                    hidden
                    ref={file}
                    type="file"
                    multiple
                    accept="video/*,audio/*,image/*"
                    onChange={(e) => addFiles(e.target.files)}
                  />
                </div>
              </section>
              <section>
                <div className="numbered-heading">
                  <span>03</span>
                  <h2>The feedback.</h2>
                </div>
                <label className="field-label">
                  Primary research question
                  <input
                    required
                    value={form.question}
                    onChange={(e) => update({ question: e.target.value })}
                  />
                </label>
                <div className="two-fields">
                  <label className="field-label">
                    Response type
                    <Select
                      value={form.questionType || "Listening intent"}
                      onChange={(e) => update({ questionType: e.target.value })}
                    >
                      <option>Listening intent</option>
                      <option>Single choice</option>
                      <option>Rating scale</option>
                      <option>Open feedback</option>
                    </Select>
                  </label>
                  <label className="field-label">
                    Primary metric
                    <Select
                      value={form.metric}
                      onChange={(e) => update({ metric: e.target.value })}
                    >
                      <option>Listening intent</option>
                      <option>Sharing intent</option>
                      <option>Completion rate</option>
                      <option>Emotional response</option>
                    </Select>
                  </label>
                </div>
                <p className="small muted">
                  Follow-up questions ask what stood out, sharing intent, and
                  what participants would change.
                </p>
              </section>
            </div>
            <aside className="builder-sidebar">
              <div className="numbered-heading">
                <Users size={16} />
                <h2>Your audience.</h2>
              </div>
              <div className="two-fields">
                <label className="field-label">
                  Age range · adults
                  <Select
                    value={form.age}
                    onChange={(e) => update({ age: e.target.value })}
                  >
                    <option>18–30</option>
                    <option>18–24</option>
                    <option>25–34</option>
                    <option>35–44</option>
                    <option>45+</option>
                  </Select>
                </label>
                <label className="field-label">
                  Target responses
                  <input
                    required
                    type="number"
                    min="10"
                    max="10000"
                    value={form.target}
                    onChange={(e) => update({ target: Number(e.target.value) })}
                  />
                </label>
              </div>
              <div className="field-label">
                Music preferences
                <GenreChips
                  selected={form.genres}
                  onChange={(genres) => update({ genres })}
                />
              </div>
              <div className="two-fields">
                <label className="field-label">
                  Market
                  <Select
                    value={form.market}
                    onChange={(e) => update({ market: e.target.value })}
                  >
                    <option>Romania</option>
                    <option>United Kingdom</option>
                    <option>United States</option>
                    <option>Germany</option>
                    <option>All available markets</option>
                  </Select>
                </label>
                <label className="field-label">
                  Language
                  <Select
                    value={form.language}
                    onChange={(e) => update({ language: e.target.value })}
                  >
                    <option>English</option>
                    <option>Romanian</option>
                    <option>German</option>
                  </Select>
                </label>
              </div>
              <div className="availability-note">
                <Users size={12} />
                Audience availability requires backend data.
              </div>
              <div className="sidebar-divider" />
              <h2>A fair exchange.</h2>
              <div className="two-fields">
                <label className="field-label">
                  Validated reviews
                  <input
                    type="number"
                    required
                    min="1"
                    max="20"
                    value={form.threshold}
                    onChange={(e) =>
                      update({ threshold: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="field-label">
                  Points per milestone
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.points}
                    onChange={(e) => update({ points: Number(e.target.value) })}
                  />
                </label>
              </div>
              <label className="field-label">
                Points budget
                <input
                  required
                  type="number"
                  min="100"
                  value={form.budget}
                  onChange={(e) => update({ budget: Number(e.target.value) })}
                />
              </label>
              <div className="two-fields">
                <label className="field-label">
                  Duration · days
                  <input
                    required
                    type="number"
                    min="1"
                    max="90"
                    value={form.days}
                    onChange={(e) => update({ days: Number(e.target.value) })}
                  />
                </label>
                <label className="field-label">
                  Assignment
                  <Select
                    value={form.strategy}
                    onChange={(e) => update({ strategy: e.target.value })}
                  >
                    <option>Fixed random</option>
                    <option>Adaptive · supplied trace</option>
                  </Select>
                </label>
              </div>
              <p className="fair-reward-note">
                Same reward for honest positive, neutral, or negative feedback.
              </p>
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <Button type="submit" variant="primary">
                Review experiment
                <ArrowRight size={14} />
              </Button>
            </aside>
          </motion.form>
        )}
      </AnimatePresence>
      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={`Creative preview / ${preview?.name || ""}`}
        description={
          preview?.local
            ? "Local media. No upload or processing has occurred."
            : "Representative licensed footage. Demo variant."
        }
      >
        {preview &&
          (preview.type === "image" ? (
            <img
              className="uploaded-image-preview"
              src={preview.src}
              alt={preview.name}
            />
          ) : preview.type === "audio" ? (
            <audio controls src={preview.src} />
          ) : (
            <video
              className="uploaded-video-preview"
              controls
              playsInline
              src={preview.src}
            />
          ))}
        <div className="modal-actions">
          <Button onClick={() => setPreview(null)}>Done</Button>
        </div>
      </Modal>
    </>
  );
}
