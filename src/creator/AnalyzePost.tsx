import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "../components/ui";
import { ErrorState } from "../components/states";
import { describeError } from "../live/http";
import { useCreator } from "./store";
import { analyzeLivePost } from "./adapters";
import type { Progress } from "./adapters";

/** LIVE: the service analyses a post on request from its comments. */
export default function AnalyzePost() {
  const addPost = useCreator((s) => s.addPost);
  const key = useCreator((s) => s.key);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(
    null,
  );
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  async function run(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    abort.current = new AbortController();
    try {
      const post = await analyzeLivePost(
        {
          title: title.trim(),
          url: url.trim() || undefined,
          comments: comments
            .split(/\n+/)
            .map((c) => c.trim())
            .filter(Boolean)
            .slice(0, 150),
        },
        setProgress,
        abort.current.signal,
      );
      if (useCreator.getState().key !== key) return;
      addPost(post);
      setTitle("");
      setUrl("");
      setComments("");
    } catch (err) {
      if ((err as { kind?: string }).kind !== "aborted")
        setError(describeError(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }
  return (
    <form className="hl-analyze-post" onSubmit={run}>
      <div className="hl-analyze-grid">
        <label className="field-label">
          Post title
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={busy}
          />
        </label>
        <label className="field-label">
          <span>
            Link <span className="muted">(optional, https)</span>
          </span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={busy}
            placeholder="https://…"
          />
        </label>
      </div>
      <label className="field-label">
        Comments, one per line
        <textarea
          rows={4}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          disabled={busy}
          placeholder="Paste the comments you want analysed"
        />
      </label>
      {error && (
        <ErrorState
          compact
          title={error.title}
          message={error.message}
          onRetry={
            error.retryable
              ? () =>
                  void run(new Event("submit") as unknown as React.FormEvent)
              : undefined
          }
        />
      )}
      <div className="row">
        <Button
          variant="primary"
          type="submit"
          disabled={busy || !title.trim()}
        >
          <Sparkles size={14} />{" "}
          {busy ? `${progress?.label ?? "Analysing"}…` : "Analyse post"}
        </Button>
        {busy && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => abort.current?.abort()}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
