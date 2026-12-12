import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Plus, Sparkles, X } from "lucide-react";
import { Button } from "../components/ui";
import { go, useSession } from "../lib/session";
import { useCreator } from "./store";
import {
  creatorName,
  demoChannels,
  followersFor,
  parseChannel,
  platformMeta,
  platforms,
} from "./mock";
import type { ChannelError } from "./mock";
import { PlatformBadge, compact } from "./shared";
import type { Channel, Platform } from "./types";

const errorText: Record<ChannelError, string> = {
  "unknown-site": `We can’t read that site. Use ${new Intl.ListFormat("en", { type: "disjunction" }).format(platforms.map((p) => p.label))}. If it’s a handle, start it with @.`,
  "not-a-profile":
    "That link isn’t a profile. Open the creator’s profile page and paste its link, or type @name.",
  "invalid-handle": "Paste a profile link or type a handle like @name.",
};

export default function ChannelSetup() {
  const saved = useCreator((s) => s.channels);
  const setChannels = useCreator((s) => s.setChannels);
  const [channels, setLocal] = useState<Channel[]>(saved);
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const editing = saved.length > 0;

  function add(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseChannel(value, platform);
    if ("error" in parsed) {
      setError(errorText[parsed.error]);
      return;
    }
    if (
      channels.some(
        (c) =>
          c.platform === parsed.platform &&
          c.handle.toLowerCase() === parsed.handle.toLowerCase(),
      )
    ) {
      setError("This channel is already in the list.");
      return;
    }
    setLocal([
      ...channels,
      {
        ...parsed,
        id: crypto.randomUUID(),
        followers: followersFor(parsed.platform, parsed.handle),
      },
    ]);
    setPlatform(parsed.platform);
    setValue("");
    setError("");
  }

  function finish() {
    setChannels(channels);
    useSession.getState().suggestName(creatorName(channels));
    go("artist/overview");
  }

  return (
    <div className="onboarding-page cr-setup">
      <header>
        <a className="hitlab-wordmark" href="#">
          hitlab<span>.</span>
        </a>
        <span className="role-pill">CREATOR STUDIO</span>
        {editing && (
          <button className="text-link" onClick={() => history.back()}>
            <ArrowLeft size={14} /> Back
          </button>
        )}
      </header>
      <main>
        <div className="eyebrow">
          {editing ? "YOUR CHANNELS" : "STEP 1 OF 1 · CONNECT"}
        </div>
        <h1>Where do you post?</h1>
        <p className="muted">
          Add every channel you create on. We read the public profiles and posts
          to build your overview, follow new posts as they come in, and test
          clips against your real audience.
        </p>

        <div className="cr-platform-picker" role="group" aria-label="Platform">
          {platforms.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={platform === p.id}
              className={platform === p.id ? "active" : ""}
              onClick={() => setPlatform(p.id)}
            >
              <PlatformBadge platform={p.id} withLabel />
            </button>
          ))}
        </div>

        <form className="cr-add-channel" onSubmit={add}>
          <label className="field-label">
            Profile link or handle
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={`https://${platforms.find((p) => p.id === platform)!.host}/@yourname  or  @yourname`}
              aria-invalid={!!error}
              aria-describedby={error ? "channel-error" : undefined}
            />
          </label>
          <Button type="submit" variant="secondary">
            <Plus size={14} /> Add channel
          </Button>
        </form>
        {error && (
          <p className="cr-error" id="channel-error" role="alert">
            {error}
          </p>
        )}

        <ul className="cr-channel-list" aria-label="Added channels">
          <AnimatePresence initial={false}>
            {channels.map((c) => (
              <motion.li
                key={c.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
              >
                <PlatformBadge platform={c.platform} />
                <div>
                  <strong>@{c.handle}</strong>
                  <span className="muted small">{c.url}</span>
                </div>
                <span className="muted small">
                  {compact(c.followers)} followers
                </span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove @${c.handle} on ${platformMeta(c.platform).label}`}
                  onClick={() =>
                    setLocal((list) => list.filter((x) => x.id !== c.id))
                  }
                >
                  <X size={15} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
          {!channels.length && (
            <li className="cr-channel-empty muted">
              No channels yet.{" "}
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  setLocal(
                    demoChannels.map((c) => ({
                      ...c,
                      id: crypto.randomUUID(),
                    })),
                  )
                }
              >
                <Sparkles size={13} /> Use demo channels (Selly)
              </button>
            </li>
          )}
        </ul>

        <div className="cr-setup-actions">
          <span className="small muted">Public profile data only</span>
          <Button
            variant="primary"
            disabled={!channels.length}
            onClick={finish}
          >
            {editing ? "Save and re-analyse" : "Analyse my channels"}{" "}
            <ArrowRight size={14} />
          </Button>
        </div>
      </main>
    </div>
  );
}
